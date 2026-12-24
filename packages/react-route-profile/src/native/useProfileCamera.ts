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

  const { moveTo, cancelPending } = useRouteCamera(map, path, reduceMotion, (view, coordinate, center) => {
    if (center) view.setCamera({ center });
    marker.current?.setCoordinates(coordinate);
  }, setMarkerCoordinate);

  const showMarker = useCallback((coordinate: LatLng) => {
    cancelPending();
    setMarkerCoordinate(coordinate);
  }, [cancelPending]);

  function flyTo(target: RoutePosition, heading?: number) {
    if (reduceMotion.current) {
      moveTo(target);
      return;
    }
    // Stop any in-progress scrub and place the pivot at the destination immediately.
    showMarker(target.coordinate);
    const center = target.coordinate;
    map.current?.animateCamera(heading == null ? { center } : { center, heading }, { duration: 750 });
  }

  return { markerCoordinate, moveTo, flyTo, showMarker, cancelPending };
}
