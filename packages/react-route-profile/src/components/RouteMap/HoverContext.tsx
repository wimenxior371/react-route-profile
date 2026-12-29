import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAutoPlay, useRoutePlayback, type PlaybackFrame, type RoutePlayback } from "../../useRoutePlayback";
import type { PreparedRoute } from "../../prepareRoute";
import type { RouteConfig } from "../../types";
import { findNearestPoint, getOpeningSample } from "./ElevationChart/utils";

export enum HoverStateChangeSource {
  Chart = "chart",
  Map = "map",
  Playback = "playback",
}
export interface HoverState {
  lat?: number;
  lng?: number;
  distance?: number;
  source?: HoverStateChangeSource;
  frame?: PlaybackFrame;
}

interface HoverContextValue {
  hover: HoverState;
  playback: RoutePlayback;
  setHover: (state: HoverState) => void;
  clearHover: () => void;
}

const HoverContext = createContext<HoverContextValue | undefined>(undefined);

export const HoverProvider = ({ children, routeId, prepared }: {
  children: ReactNode; routeId: string; prepared: PreparedRoute;
}) => {
  const [hover, setHoverState] = useState<HoverState>({});

  const selectedDistance = hover.frame?.distance ?? hover.distance ??
    (hover.lat != null && hover.lng != null ? findNearestPoint(prepared.points, [hover.lat, hover.lng])?.distance : undefined);
  const playback = useRoutePlayback(routeId, prepared, selectedDistance, frame => {
    const { latitude: lat, longitude: lng } = frame.position.coordinate;
    setHoverState({ lat, lng, distance: frame.point.distance, source: HoverStateChangeSource.Playback, frame });
  }, hover.distance === undefined, () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true);
  const { pause } = playback;
  const setHover = useCallback((state: HoverState) => {
    pause();
    setHoverState(state);
  }, [pause]);
  const clearHover = useCallback(() => setHover({}), [setHover]);

  useEffect(() => {
    if (!playback.playing && !playback.opening) return;
    const hide = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [playback.playing, playback.opening, pause]);

  const value = { hover, setHover, clearHover, playback };

  return (
    <HoverContext.Provider value={value}>{children}</HoverContext.Provider>
  );
};

export const useHover = () => {
  const ctx = useContext(HoverContext);
  if (!ctx) {
    throw new Error("useHover must be used within HoverProvider");
  }
  return ctx;
};

export function useProfileCenter(route: RouteConfig, prepared: PreparedRoute, ready = true) {
  const { setHover, clearHover, playback } = useHover();
  const previousRoute = useRef(route.id);
  const sample = useMemo(() => getOpeningSample(prepared.points, route, prepared.waypoints),
    [prepared, route.profileDistance, route.profileWaypoint, route.autoPlay]);
  const { lat, lng, distance } = sample ?? {};
  useEffect(() => {
    if (distance !== undefined) {
      setHover({ lat, lng, distance, source: HoverStateChangeSource.Map });
    } else if (previousRoute.current !== route.id) {
      clearHover();
    }
    previousRoute.current = route.id;
  }, [route.id, distance, lat, lng, setHover, clearHover]);

  useAutoPlay(route, sample, ready, playback);

  return useMemo(() => lat === undefined || lng === undefined ? undefined : { lat, lng },
    [route.id, distance, lat, lng]);
}
