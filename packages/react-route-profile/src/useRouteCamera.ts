import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { createProfilePath, RouteCoordinate, RoutePosition } from "./profilePath";

const CAMERA_STEP_MS = 120;
const CAMERA_LATERAL_TOLERANCE_METERS = 50;

export function useRouteCamera<Map>(
  map: RefObject<Map | null>,
  path: ReturnType<typeof createProfilePath>,
  reduceMotion: RefObject<boolean>,
  applyPosition: (map: Map, marker: RouteCoordinate, center: RouteCoordinate) => void,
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
      current.current = { map: view, position, center };
      applyPosition(view, position.coordinate, center);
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
