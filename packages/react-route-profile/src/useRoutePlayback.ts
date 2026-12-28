import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ElevationPoint } from "./components/RouteMap/ElevationChart/types";
import { getNearestSampleIndex } from "./components/RouteMap/ElevationChart/utils";
import type { Translations } from "./i18n/types";
import type { RouteConfig } from "./types";
import type { PreparedRoute } from "./prepareRoute";
import { deltaLongitude, type RoutePosition } from "./profilePath";
import { CAMERA_STEP_MS } from "./useRouteCamera";

// At 1× every kilometer of the profile takes two seconds.
const PLAYBACK_METERS_PER_SECOND = 500;
const FLIGHT_MS = 750;
const HEADING_SMOOTHING_MS = 250;
// RouteConfig uses Google zoom levels. Mapbox converts these to its 512 px tile scale.
export const PLAYBACK_MIN_ZOOM = 15;

export type PlaybackFrame = {
  point: ElevationPoint;
  position: RoutePosition;
  distance: number;
  jump: boolean;
  duration: number;
  minZoom?: number;
  heading?: number;
};

export function useRoutePlayback(
  routeId: string, prepared: PreparedRoute, selectedDistance: number | undefined,
  onMove: (frame: PlaybackFrame, settled: boolean) => void, startAtBeginning: boolean, reduceMotion: () => boolean,
) {
  const { points, markers, maxDistance: end, path } = prepared;
  const start = points[0]?.distance ?? 0;
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const cursor = useRef(start);
  const flightUntil = useRef(0);
  // Only the map and the moving cursor need display-rate updates.
  const listeners = useRef(new Set<(frame: PlaybackFrame) => void>());
  const subscribe = useCallback((listener: (frame: PlaybackFrame) => void) => {
    listeners.current.add(listener);
    return () => { listeners.current.delete(listener); };
  }, []);
  const pending = useRef<PlaybackFrame>(undefined);
  const getDistance = useCallback(() => pending.current?.distance ?? selectedDistance, [selectedDistance]);
  const onMoveRef = useRef(onMove);
  useLayoutEffect(() => { onMoveRef.current = onMove; });
  const pause = useCallback(() => {
    if (pending.current) onMoveRef.current(pending.current, true);
    pending.current = undefined;
    setPlaying(false);
  }, []);
  // Reset before a child map's opening effect can start the new route.
  useLayoutEffect(() => {
    pending.current = undefined;
    setPlaying(false);
  }, [routeId, start, end]);

  const stops = useMemo(() => [...new Set([start, ...markers.map(marker => marker.distance), end])],
    [start, markers, end]);
  const current = selectedDistance ?? start;
  function step(direction: 1 | -1) {
    // The visible controls can be a few frames behind the map.
    const distance = pending.current?.distance ?? current;
    const target = direction === 1 ? stops.find(stop => stop > distance) : stops.slice().reverse().find(stop => stop < distance);
    if (target !== undefined) seek(target);
  }

  const lastHeading = useRef<number>(undefined);
  const lastUpdate = useRef(0);

  function seek(distance: number, elapsed = 0, startPlaying = false) {
    const index = getNearestSampleIndex(points, distance);
    if (index === null || end <= start) return;
    cursor.current = distance;
    const jump = elapsed === 0;
    const point = points[index];
    const coordinate = { latitude: point.lat, longitude: point.lng };
    const position = jump && point.distance === distance
      ? path?.nearest(coordinate, distance / end)
      : path?.atFraction(distance / end);
    let heading = path?.headingAhead(position?.distance);
    if (!jump && heading != null && lastHeading.current != null) {
      // Smooth sharp bends along the short arc, even when crossing north.
      const turn = deltaLongitude(lastHeading.current, heading);
      heading = (lastHeading.current + turn * (1 - Math.exp(-elapsed / HEADING_SMOOTHING_MS)) + 360) % 360;
    }
    lastHeading.current = heading;
    const duration = jump && !reduceMotion() ? FLIGHT_MS : 0;
    const minZoom = jump && (startPlaying || playing) ? PLAYBACK_MIN_ZOOM : undefined;
    const frame = { point, position: position ?? { distance, coordinate }, distance, jump, duration, heading, minZoom };
    const now = performance.now();
    const firstStep = !jump && !pending.current;
    if (jump) {
      pending.current = undefined;
      flightUntil.current = now + duration;
    } else {
      pending.current = frame;
      for (const listener of listeners.current) listener(frame);
    }
    if (jump || firstStep || distance >= end || now - lastUpdate.current >= CAMERA_STEP_MS) {
      lastUpdate.current = now;
      onMove(frame, jump || distance >= end);
    }
    if (distance >= end) {
      pending.current = undefined;
      setPlaying(false);
    }
  }

  const seekRef = useRef(seek);
  useLayoutEffect(() => { seekRef.current = seek; });
  const reduced = playing && reduceMotion();
  useEffect(() => {
    if (!playing) return;
    let lastTick = performance.now();
    function tick() {
      const now = performance.now();
      const elapsed = now - Math.max(lastTick, flightUntil.current);
      if (elapsed <= 0) return;
      lastTick = now;
      const advance = PLAYBACK_METERS_PER_SECOND * speed * elapsed / 1000;
      seekRef.current(Math.min(end, cursor.current + advance), elapsed);
    }
    if (reduced) {
      const timer = setInterval(tick, CAMERA_STEP_MS);
      return () => clearInterval(timer);
    }
    let id = requestAnimationFrame(animate);
    function animate() {
      tick();
      if (cursor.current < end) id = requestAnimationFrame(animate);
    }
    return () => cancelAnimationFrame(id);
  }, [playing, speed, start, end, routeId, reduced]);

  const playFrom = useCallback((distance: number) => {
    if (end <= start || distance >= end) return;
    seekRef.current(distance, 0, true);
    setPlaying(true);
  }, [start, end]);

  function toggle() {
    if (playing) return pause();
    playFrom(startAtBeginning || current >= end ? start : current);
  }

  return {
    available: end > start,
    playing, speed, pause, playFrom, toggle, subscribe, getDistance,
    cycleSpeed: () => setSpeed(value => value >= 2 ? 1 : value + 0.5),
    previous: current > start ? () => step(-1) : undefined,
    next: current < end ? () => step(1) : undefined,
  };
}

export type RoutePlayback = ReturnType<typeof useRoutePlayback>;

// A request is consumed once. Style reloads and repeated ready events must
// never restart a paused preview or override a later user selection.
export function useAutoPlay(
  { id, autoPlay = false }: RouteConfig, distance: number | undefined, ready: boolean,
  { playFrom, pause }: RoutePlayback,
) {
  const pending = useRef(false);
  const enabled = useRef(false);
  useEffect(() => {
    if (enabled.current && (!autoPlay || distance === undefined)) pause();
    enabled.current = autoPlay;
    pending.current = autoPlay && distance !== undefined;
  }, [id, autoPlay, distance, pause]);

  useEffect(() => {
    if (!ready || !pending.current || distance === undefined) return;
    pending.current = false;
    playFrom(distance);
  }, [id, autoPlay, distance, ready, playFrom]);
}

export function useProfileCursor(playback: RoutePlayback, points: readonly ElevationPoint[], point: ElevationPoint) {
  const distance = useSyncExternalStore(playback.subscribe, playback.getDistance, playback.getDistance) ?? point.distance;
  const index = getNearestSampleIndex(points, distance);
  if (index === null) return point;
  if (points[index].distance === distance) return points[index];
  const left = points[index].distance > distance ? Math.max(0, index - 1) : index;
  const a = points[left];
  const b = points[left + 1] ?? a;
  const fraction = Math.max(0, Math.min(1, (distance - a.distance) / (b.distance - a.distance || 1)));
  return { distance, elevation: a.elevation + (b.elevation - a.elevation) * fraction };
}

const playbackIcons = {
  previous: "M10 5l2 2-5 5 5 5-2 2-7-7zM19 5l2 2-5 5 5 5-2 2-7-7z",
  play: "M7 4v16l13-8z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
  next: "M5 5l7 7-7 7-2-2 5-5-5-5zM14 5l7 7-7 7-2-2 5-5-5-5z",
};

export function playbackButtons(playback: RoutePlayback, messages: Translations["routeMap"]) {
  const { previous, toggle, next, cycleSpeed, playing } = playback;
  return [
    { label: messages.previousPoint, action: previous, icon: playbackIcons.previous },
    { label: playing ? messages.pauseRoute : messages.playRoute, action: toggle,
      icon: playing ? playbackIcons.pause : playbackIcons.play, primary: true },
    { label: messages.playbackSpeed, action: cycleSpeed },
    { label: messages.nextPoint, action: next, icon: playbackIcons.next },
  ];
}
