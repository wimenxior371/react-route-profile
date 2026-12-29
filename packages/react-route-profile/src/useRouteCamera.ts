import { useCallback, useEffect, useRef, type RefObject } from "react";
import { distanceBetweenCoordinates, type createProfilePath, type RouteCoordinate, type RoutePosition } from "./profilePath";

export const CAMERA_STEP_MS = 120;

// Profile gestures and playback use Google zoom levels. Keep a closer user zoom.
export const PROFILE_MIN_ZOOM = 15;
export function profileZoom(current = 0) {
  return Math.max(PROFILE_MIN_ZOOM, current);
}
const CAMERA_LATERAL_TOLERANCE_METERS = 50;
const PREVIEW_TOLERANCE = 0.03;
const MIN_PAN_METERS = CAMERA_LATERAL_TOLERANCE_METERS * PREVIEW_TOLERANCE;
const MIN_TURN_DEGREES = 180 * PREVIEW_TOLERANCE;

// Compare with the last applied bearing so a gradual bend still turns the camera.
export function previewHeading(previous: number | undefined, target: number) {
  if (previous === undefined) return target;
  const delta = (target - previous + 540) % 360 - 180;
  const change = Math.abs(delta);
  if (change <= MIN_TURN_DEGREES) return previous;
  if (change >= 2 * MIN_TURN_DEGREES) return target;
  // Ease out of the dead band without snapping by the whole threshold.
  const step = 2 * (change - MIN_TURN_DEGREES);
  return (previous + Math.sign(delta) * step + 360) % 360;
}

export function useAutomaticHeading(routeId: string, target: number | undefined, apply: (heading: number) => void) {
  const last = useRef<{ routeId: string; heading: number } | undefined>(undefined);
  // A native flight can apply the heading itself. A second camera command would cancel it.
  const rememberHeading = useCallback((heading: number) => {
    last.current = { routeId, heading };
  }, [routeId]);
  useEffect(() => {
    if (target === undefined) {
      last.current = undefined;
      return;
    }
    const previous = last.current?.routeId === routeId ? last.current.heading : undefined;
    const heading = previewHeading(previous, target);
    if (heading === previous) return;
    apply(heading);
    rememberHeading(heading);
  }, [routeId, target, apply, rememberHeading]);
  return rememberHeading;
}

export function useRouteCamera<Map>(
  map: RefObject<Map | null>,
  path: ReturnType<typeof createProfilePath>,
  reduceMotion: RefObject<boolean>,
  applyPosition: (map: Map, marker: RouteCoordinate, center?: RouteCoordinate) => void,
  onSettled?: (coordinate: RouteCoordinate | undefined) => void,
) {
  const frame = useRef<number>(undefined);
  const current = useRef<{ map: Map; position: RoutePosition; center: RouteCoordinate }>(null);

  useEffect(() => () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    current.current = null;
  }, [path]);

  const cancelPending = useCallback(() => {
    if (frame.current !== undefined) {
      cancelAnimationFrame(frame.current);
      frame.current = undefined;
      onSettled?.(current.current?.position.coordinate);
    }
    current.current = null;
  }, [onSettled]);

  const moveTo = useCallback((target: RoutePosition) => {
    const view = map.current;
    if (!view) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;

    const from = current.current?.map === view ? current.current.position : undefined;

    function apply(view: Map, position: RoutePosition) {
      const previousCenter = current.current?.map === view ? current.current.center : undefined;
      const center = path && previousCenter && !reduceMotion.current
        ? path.cameraCenter(position, previousCenter, CAMERA_LATERAL_TOLERANCE_METERS)
        : position.coordinate;
      // Keep tracking the exact marker even when a tiny movement needs no camera update.
      const hold = previousCenter && distanceBetweenCoordinates(previousCenter, center) <= MIN_PAN_METERS;
      current.current = { map: view, position, center: hold ? previousCenter : center };
      applyPosition(view, position.coordinate, hold ? undefined : center);
    }

    if (!path || !from || reduceMotion.current || from.distance === target.distance) {
      apply(view, target);
      onSettled?.(target.coordinate);
      return;
    }

    const routePath = path;
    const startDistance = from.distance;
    const start = performance.now();
    function tick(now: number) {
      const currentMap = map.current;
      if (!currentMap || currentMap !== view) {
        frame.current = undefined;
        return;
      }
      const fraction = reduceMotion.current ? 1 : Math.min(1, Math.max(0, (now - start) / CAMERA_STEP_MS));
      if (fraction === 1) {
        apply(currentMap, target);
        frame.current = undefined;
        onSettled?.(target.coordinate);
        return;
      }
      apply(currentMap, routePath.at(startDistance + (target.distance - startDistance) * fraction));
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }, [map, path, reduceMotion, applyPosition, onSettled]);

  return { moveTo, cancelPending };
}
