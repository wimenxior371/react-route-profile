import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { RouteCoordinate } from "../profilePath";
import { useTheme } from "../theme-provider";
import { useRouteCamera } from "../useRouteCamera";
import { followProfile, GoogleMapCanvas, type GoogleMapCanvasProps, withGoogleMaps } from "../components/RouteMap/GoogleMapCanvas";
import { HoverStateChangeSource } from "../components/RouteMap/HoverContext";

function ExpoWebMapCanvas({ userLocation, ...canvas }: GoogleMapCanvasProps & {
  mapRef: RefObject<google.maps.Map | null>;
  userLocation?: RouteCoordinate | null;
}) {
  const { colors } = useTheme();
  const { mapRef, prepared: { path, maxDistance } } = canvas;
  const movingMarker = useRef<google.maps.Marker | null>(null);
  const reduceMotion = useRef(true);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!preference) return;
    const update = () => { reduceMotion.current = preference.matches; };
    update();
    preference.addEventListener("change", update);
    return () => { preference.removeEventListener("change", update); };
  }, []);

  const applyPosition = useCallback((map: google.maps.Map, marker: RouteCoordinate, center?: RouteCoordinate) => {
    if (center) followProfile(map, center);
    movingMarker.current?.setPosition({ lat: marker.latitude, lng: marker.longitude });
  }, []);

  const { moveTo, cancelPending } = useRouteCamera(mapRef, path, reduceMotion, applyPosition);
  const updateHighlight = useCallback<NonNullable<GoogleMapCanvasProps["onHighlightPosition"]>>(
    (marker, selection) => {
      movingMarker.current = marker;
      if (marker && selection?.source === HoverStateChangeSource.Chart) {
        const coordinate = { latitude: selection.lat, longitude: selection.lng };
        const distance = selection.distance ?? 0;
        moveTo(path?.nearest(coordinate, distance / (maxDistance || 1)) ?? { coordinate, distance });
      } else {
        cancelPending();
        if (marker && selection) marker.setPosition({ lat: selection.lat, lng: selection.lng });
      }
    },
    [cancelPending, maxDistance, moveTo, path],
  );

  useEffect(() => {
    if (!userLocation || !mapRef?.current) return;
    const marker = new window.google.maps.Marker({
      map: mapRef.current,
      position: { lat: userLocation.latitude, lng: userLocation.longitude },
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: colors.primary,
        fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2,
      },
    });
    return () => { marker.setMap(null); };
  }, [colors.primary, mapRef, userLocation]);

  return <GoogleMapCanvas {...canvas} onHighlightPosition={updateHighlight} onMapPointerDown={cancelPending} />;
}

export const ExpoWebGoogleMap = withGoogleMaps(ExpoWebMapCanvas);
