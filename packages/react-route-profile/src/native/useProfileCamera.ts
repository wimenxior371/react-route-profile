import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo } from "react-native";
import type MapView from "react-native-maps";
import type { LatLng, Marker } from "react-native-maps";
import type { createProfilePath, RoutePosition } from "./profilePath";

const CAMERA_STEP_MS = 120;
const CAMERA_LATERAL_TOLERANCE_METERS = 50;

export function useProfileCamera(
  map: RefObject<MapView | null>,
  marker: RefObject<ComponentRef<typeof Marker> | null>,
  path: ReturnType<typeof createProfilePath>,
) {
  const reduceMotion = useRef(true);
  const frame = useRef<number>(undefined);
  const current = useRef<{ map: MapView; position: RoutePosition; center: LatLng }>(null);
  const [markerCoordinate, setMarkerCoordinate] = useState<LatLng>();

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      reduceMotion.current = enabled;
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) reduceMotion.current = enabled;
    }).catch(() => {
      // Start with direct updates if the system preference is unavailable.
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    current.current = null;
  }, [path]);

  const cancelPending = useCallback(() => {
    if (frame.current !== undefined) {
      cancelAnimationFrame(frame.current);
      frame.current = undefined;
      setMarkerCoordinate(current.current?.position.coordinate);
    }
    current.current = null;
  }, []);

  const showMarker = useCallback((coordinate: LatLng) => {
    cancelPending();
    setMarkerCoordinate(coordinate);
  }, [cancelPending]);

  function moveTo(target: RoutePosition) {
    const view = map.current;
    if (!view) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;

    const from = current.current?.map === view ? current.current.position : undefined;

    function apply(view: MapView, position: RoutePosition) {
      const previousCenter = current.current?.map === view ? current.current.center : undefined;
      const center = path && previousCenter && !reduceMotion.current
        ? path.cameraCenter(position, previousCenter, CAMERA_LATERAL_TOLERANCE_METERS)
        : position.coordinate;
      current.current = { map: view, position, center };
      view.setCamera({ center });
      marker.current?.setCoordinates(position.coordinate);
    }

    if (!path || !from || reduceMotion.current || from.distance === target.distance) {
      apply(view, target);
      setMarkerCoordinate(target.coordinate);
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
        setMarkerCoordinate(target.coordinate);
        return;
      }
      apply(currentMap, routePath.at(startDistance + (target.distance - startDistance) * fraction));
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }

  return { markerCoordinate, moveTo, showMarker, cancelPending };
}
