import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo } from "react-native";
import type MapView from "react-native-maps";
import type { LatLng, Marker } from "react-native-maps";
import type { createProfilePath, RoutePosition } from "../profilePath";
import { useRouteCamera } from "../useRouteCamera";

export type MapHandle = Pick<MapView, "setCamera" | "getCamera" | "animateCamera">;
export type MarkerHandle = Pick<ComponentRef<typeof Marker>, "setCoordinates">;

export function useProfileCamera(
  map: RefObject<MapHandle | null>,
  marker: RefObject<MarkerHandle | null>,
  path: ReturnType<typeof createProfilePath>,
) {
  const reduceMotion = useRef(true);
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

  const { moveTo, cancelPending: cancelScrub } = useRouteCamera(map, path, reduceMotion, (view, coordinate, center) => {
    if (center) view.setCamera({ center });
    marker.current?.setCoordinates(coordinate);
  }, setMarkerCoordinate);

  // A newer selection or map gesture can supersede an asynchronous camera read.
  const flight = useRef(0);
  const cancelPending = useCallback(() => {
    flight.current++;
    cancelScrub();
  }, [cancelScrub]);

  const showMarker = useCallback((coordinate: LatLng) => {
    cancelPending();
    setMarkerCoordinate(coordinate);
  }, [cancelPending]);

  async function flyTo(target: RoutePosition, heading?: number, duration?: number, minZoom?: number) {
    if (reduceMotion.current && minZoom == null) {
      moveTo(target);
      return;
    }
    // Stop any in-progress scrub and place the pivot at the destination immediately.
    showMarker(target.coordinate);
    const view = map.current;
    if (!view) return;
    const camera = { center: target.coordinate, ...(heading != null && { heading }) };
    if (minZoom != null) {
      const id = flight.current;
      const current = await view.getCamera().catch(() => undefined);
      if (map.current !== view || flight.current !== id) return;
      const zoom = Math.max(minZoom, current?.zoom ?? minZoom);
      if (reduceMotion.current) view.setCamera({ ...camera, zoom });
      else view.animateCamera({ ...camera, zoom }, { duration });
    } else {
      view.animateCamera(camera, { duration });
    }
  }

  return { markerCoordinate, moveTo, flyTo, showMarker, cancelPending, reduceMotion };
}
