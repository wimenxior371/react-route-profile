import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo } from "react-native";
import type MapView from "react-native-maps";
import type { LatLng, Marker } from "react-native-maps";
import type { createProfilePath, RoutePosition } from "../profilePath";
import { profileZoom, useRouteCamera } from "../useRouteCamera";

export type MapHandle = Pick<MapView, "setCamera" | "getCamera" | "animateCamera"> & {
  profileZoomSnapshot?: () => number | undefined;
};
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

  // Only the first drag update needs a camera read. Keep the latest target
  // while Google Maps responds, and combine zoom and center in one command.
  const preview = useRef<{ view: MapHandle; pending?: RoutePosition; zoom?: number }>(undefined);
  const { moveTo: scrub, cancelPending: cancelScrub } = useRouteCamera(map, path, reduceMotion, (view, coordinate, center) => {
    const session = preview.current;
    const zoom = session?.zoom;
    if (center) view.setCamera({ center, ...(zoom != null && { zoom }) });
    if (session) session.zoom = undefined;
    marker.current?.setCoordinates(coordinate);
  }, setMarkerCoordinate);

  const flight = useRef(0);
  const cancelPending = useCallback(() => {
    flight.current++;
    preview.current = undefined;
    cancelScrub();
  }, [cancelScrub]);

  const showMarker = useCallback((coordinate: LatLng) => {
    cancelPending();
    setMarkerCoordinate(coordinate);
  }, [cancelPending]);

  // Mapbox already tracks the camera locally. Use it synchronously so a
  // single flight can set heading, zoom and center before the next render.
  async function atProfileZoom(view: MapHandle, apply: (zoom: number, current?: number) => void) {
    const id = ++flight.current;
    const current = view.profileZoomSnapshot
      ? view.profileZoomSnapshot()
      : (await view.getCamera().catch(() => undefined))?.zoom;
    if (map.current === view && flight.current === id) apply(profileZoom(current), current);
  }

  function moveTo(target: RoutePosition) {
    const view = map.current;
    if (!view) return;
    const session = preview.current;
    if (session?.view === view) {
      if (session.pending) session.pending = target;
      else scrub(target);
      return;
    }
    preview.current = { view, pending: target };
    void atProfileZoom(view, (zoom, current) => {
      const session = preview.current;
      if (!session?.pending) return;
      const point = session.pending;
      session.pending = undefined;
      if (zoom !== current) session.zoom = zoom;
      scrub(point);
    });
  }

  function flyTo(target: RoutePosition, heading?: number, duration?: number) {
    showMarker(target.coordinate);
    const view = map.current;
    if (!view) return;
    void atProfileZoom(view, zoom => {
      const camera = { center: target.coordinate, zoom, ...(heading != null && { heading }) };
      if (reduceMotion.current) view.setCamera(camera);
      else view.animateCamera(camera, { duration });
    });
  }

  return { markerCoordinate, moveTo, flyTo, showMarker, cancelPending, reduceMotion };
}
