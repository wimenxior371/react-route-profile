import { useEffect, useRef, type RefObject } from "react";
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM_HORIZONTAL,
  DEFAULT_ZOOM_VERTICAL,
} from "../../constants";
import { googleSurfaceRuns, routeLineColor } from "../../routeSurfaces";
import type { PreparedRoute } from "../../prepareRoute";
import { useTheme } from "../../theme-provider";
import type { RouteConfig } from "../../types";
import { useWaypointStyle } from "./useWaypointStyle";
import { findNearestPointByCoordinates } from "./ElevationChart/utils";
import styles from "./GoogleMapCanvas.module.css";
import { HoverStateChangeSource, useHover, type HoverState } from "./HoverContext";
import { googleMapTypes, type GoogleMapType } from "../../mapTypes";

interface GoogleMapCanvasProps {
  textured?: boolean;
  maxDistance?: number;
  mapType?: GoogleMapType;
  standardGoogleControl?: boolean;
  onGoogleTypeChange?: (type: GoogleMapType) => void;
  route: RouteConfig;
  lines: PreparedRoute["lines"];
  height: number | string;
  isHorizontal: boolean;
  builtInControls?: boolean;
  fullscreenControl?: boolean;
  mapRef?: RefObject<google.maps.Map | null>;
  onHighlightPosition?: (marker: google.maps.Marker | null, selection?: HoverState & google.maps.LatLngLiteral) => void;
  onMapPointerDown?: () => void;
}

export const GoogleMapCanvas = ({
  route,
  textured = false,
  maxDistance = 0,
  lines,
  height,
  isHorizontal,
  mapType,
  standardGoogleControl = true,
  onGoogleTypeChange,
  builtInControls,
  fullscreenControl,
  mapRef: hostMapRef,
  onHighlightPosition,
  onMapPointerDown,
}: GoogleMapCanvasProps) => {
  const theme = useTheme();
  const { hover, setHover } = useHover();
  const ref = useRef<HTMLDivElement | null>(null);
  const highlightMarkerRef = useRef<google.maps.Marker | null>(null);
  const localMapRef = useRef<google.maps.Map | null>(null);
  const mapRef = hostMapRef ?? localMapRef;
  const moveListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const [points] = lines;
  const showStandardControl = standardGoogleControl && (builtInControls ?? true);
  const waypointStyle = useWaypointStyle();
  const center = route.center || DEFAULT_CENTER;
  const zoom =
    (isHorizontal && (route.zoomHorizontal || DEFAULT_ZOOM_HORIZONTAL)) ||
    route.zoomVertical ||
    DEFAULT_ZOOM_VERTICAL;

  // biome-ignore lint/correctness/useExhaustiveDependencies: we do not want to reinitiate the map on center, zoom update
  useEffect(() => {
    if (!ref.current || !window.google?.maps) {
      return;
    }

    mapRef.current = new window.google.maps.Map(ref.current, {
      center,
      zoom,
      mapTypeId: mapType ?? window.google.maps.MapTypeId.SATELLITE,
      mapTypeControl: showStandardControl,
      mapTypeControlOptions: {
        style: window.google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
        position: window.google.maps.ControlPosition.TOP_LEFT,
      },
      fullscreenControl: fullscreenControl ?? builtInControls ?? true,
      streetViewControl: false,
    });
  }, []);

  useEffect(() => {
    return () => {
      moveListenerRef.current?.remove();
      moveListenerRef.current = null;
      highlightMarkerRef.current?.setMap(null);
      highlightMarkerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps) {
      return;
    }

    map.setOptions({
      center,
      zoom,
    });
  }, [center, zoom]);

  useEffect(() => {
    mapRef.current?.setOptions({
      mapTypeControl: showStandardControl,
      fullscreenControl: fullscreenControl ?? builtInControls ?? true,
      ...(mapType && { mapTypeId: mapType }),
    });
  }, [mapType, showStandardControl, builtInControls, fullscreenControl, mapRef]);

  // Keep controlled selectors in sync with the Google Map / Satellite toolbar.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !showStandardControl || !onGoogleTypeChange) return;
    const listener = map.addListener("maptypeid_changed", () => {
      const id = map.getMapTypeId();
      const style = googleMapTypes.find((option) => option.id === id);
      if (style && style.id !== mapType) onGoogleTypeChange(style.id);
    });
    return () => listener.remove();
  }, [mapRef, showStandardControl, mapType, onGoogleTypeChange]);

  useEffect(() => {
    if (!ref.current || !window.google?.maps) {
      return;
    }

    const map = mapRef.current;
    if (!map) {
      return;
    }

    const syncMapViewport = () => {
      window.google.maps.event.trigger(map, "resize");
      map.setCenter(center);
      map.setZoom(zoom);
    };

    const resizeObserver = new ResizeObserver(() => {
      requestAnimationFrame(syncMapViewport);
    });

    resizeObserver.observe(ref.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, [center, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps) {
      return;
    }

    map.data.setStyle((feature: google.maps.Data.Feature) => {
      const name = feature.getProperty("name") as string;
      const isFirst = feature.getProperty("first") as boolean;
      const isLast = feature.getProperty("last") as boolean;
      const pin = waypointStyle(isFirst, isLast);

      return {
        strokeColor: routeLineColor(textured, theme.colors.primaryMuted),
        strokeWeight: theme.map.strokeWeight,
        icon: {
          url: pin.url,
          scaledSize: new window.google.maps.Size(pin.size, pin.size),
          optimized: false,
          zIndex: pin.zIndex,
          collisionBehavior:
            window.google?.maps?.CollisionBehavior?.REQUIRED_AND_HIDES_OPTIONAL,
        },
        label: { ...pin.label, text: name },
      };
    });
  }, [waypointStyle, theme, textured]);

  useEffect(() => {
    const map = mapRef.current;
    if (!textured || !map) return;
    const overlays: google.maps.Polyline[] = [];
    const runs = googleSurfaceRuns({ lines, maxDistance }, route.surface, theme.map.strokeWeight);
    for (const { coordinates, width, fill, mark, dash } of runs) {
      const path = coordinates.map(([lng, lat]) => ({ lat, lng }));
      const base = { map, path, clickable: false };
      overlays.push(new window.google.maps.Polyline({
        ...base, zIndex: 1, strokeColor: fill, strokeWeight: width,
      }));
      if (!mark) continue;
      overlays.push(new window.google.maps.Polyline({
        ...base, zIndex: 2, strokeColor: mark, strokeWeight: 1, strokeOpacity: dash ? 0 : 1,
        icons: dash && [{
          icon: { path: "M 0,0 L 0," + dash[0], scale: 1, strokeColor: mark, strokeWeight: 2, strokeOpacity: 1 },
          offset: "0", repeat: (dash[0] + dash[1]) + "px",
        }],
      }));
    }
    return () => { overlays.forEach(line => line.setMap(null)); };
  }, [textured, lines, maxDistance, route.surface, theme.map.strokeWeight]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    map.data.forEach((feature: google.maps.Data.Feature) => {
      map.data.remove(feature);
    });

    map.data.addGeoJson(route.geoJson);
  }, [route.geoJson]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    moveListenerRef.current?.remove();
    moveListenerRef.current = map.addListener(
      "mousemove",
      (e: google.maps.MapMouseEvent) => {
        const latLng = e.latLng;
        if (!latLng || !points) return;
        const nearest = findNearestPointByCoordinates(points, {
          lat: latLng.lat(),
          lng: latLng.lng(),
        });
        if (nearest) {
          setHover({
            lat: nearest.lat,
            lng: nearest.lng,
            source: HoverStateChangeSource.Map,
          });
        }
      }
    );

    return () => {
      moveListenerRef.current?.remove();
      moveListenerRef.current = null;
    };
  }, [points, setHover]);

  useEffect(() => {
    if (!ref.current || !window.google?.maps) return;
    const mapInstance = mapRef.current;
    if (!mapInstance) return;
    if (hover.lat == null || hover.lng == null) {
      if (highlightMarkerRef.current) {
        highlightMarkerRef.current.setMap(null);
        highlightMarkerRef.current = null;
      }
      onHighlightPosition?.(null);
      return;
    }
    const icon = {
      path: window.google.maps.SymbolPath.CIRCLE,
      scale: theme.map.hoverMarkerScale,
      fillColor: theme.dots.mapActive,
      fillOpacity: 1,
      strokeWeight: 0,
    };
    if (!highlightMarkerRef.current) {
      highlightMarkerRef.current = new window.google.maps.Marker({
        map: mapInstance,
        icon,
      });
    } else {
      highlightMarkerRef.current.setIcon(icon);
    }
    if (onHighlightPosition) {
      onHighlightPosition(highlightMarkerRef.current, { ...hover, lat: hover.lat, lng: hover.lng });
    } else {
      highlightMarkerRef.current.setPosition({ lat: hover.lat, lng: hover.lng });
    }
    highlightMarkerRef.current.setMap(mapInstance);
  }, [hover, theme, onHighlightPosition]);

  return (
    <div
      ref={ref}
      className={styles.rrpMapCanvas}
      onPointerDownCapture={onMapPointerDown}
      style={{
        height,
      }}
    />
  );
};
