import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo } from "react-native";
import type MapView from "react-native-maps";
import type { LatLng, Marker } from "react-native-maps";
import type { createProfilePath } from "../profilePath";
import { useRouteCamera } from "../useRouteCamera";

export function useProfileCamera(
  map: RefObject<MapView | null>,
  marker: RefObject<ComponentRef<typeof Marker> | null>,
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
    view.setCamera({ center });
    marker.current?.setCoordinates(coordinate);
  }, setMarkerCoordinate);

  const showMarker = useCallback((coordinate: LatLng) => {
    cancelPending();
    setMarkerCoordinate(coordinate);
  }, [cancelPending]);

  return { markerCoordinate, moveTo, showMarker, cancelPending };
}
