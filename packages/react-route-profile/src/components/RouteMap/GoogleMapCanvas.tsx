import { Status, Wrapper } from "@googlemaps/react-wrapper";
import type { ComponentType } from "react";
import { useI18n } from "../../i18n";
import Loader from "../Loader";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM_HORIZONTAL,
  DEFAULT_ZOOM_VERTICAL,
} from "../../constants";
import { deltaLongitude, type RouteCoordinate } from "../../profilePath";
import { profileZoom } from "../../useRouteCamera";
import { waitForPivot, type PlaybackFrame } from "../../useRoutePlayback";
import { googleSurfaceRuns, routeLineColor } from "../../routeSurfaces";
import type { PreparedRoute } from "../../prepareRoute";
import { useTheme } from "../../theme-provider";
import type { RouteConfig } from "../../types";
import { useWaypointStyle } from "./useWaypointStyle";
import { findNearestPointByCoordinates } from "./ElevationChart/utils";
import styles from "./GoogleMapCanvas.module.css";
import { HoverStateChangeSource, useHover, useProfileCenter, type HoverState } from "./HoverContext";
import { googleMapTypes, type GoogleMapType } from "../../mapTypes";

export interface GoogleMapCanvasProps {
  textured?: boolean;
  mapType?: GoogleMapType;
  standardGoogleControl?: boolean;
  onGoogleTypeChange?: (type: GoogleMapType) => void;
  route: RouteConfig;
  prepared: PreparedRoute;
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
  prepared,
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
  const { hover, setHover, playback } = useHover();
  const tracking = playback.playing && hover.frame?.jump === false;
  const playbackOwnsCamera = useRef(false);
  playbackOwnsCamera.current = !!hover.frame;
  const ref = useRef<HTMLDivElement | null>(null);
  const highlightMarkerRef = useRef<google.maps.Marker | null>(null);
  const cancelFlight = useRef<() => void>(undefined);
  const localMapRef = useRef<google.maps.Map | null>(null);
  const mapRef = hostMapRef ?? localMapRef;
  const moveListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const { lines, maxDistance } = prepared;
  const [points] = lines;
  const showStandardControl = standardGoogleControl && (builtInControls ?? true);
  const waypointStyle = useWaypointStyle();
  const [ready, setReady] = useState(false);
  const center = useProfileCenter(route, prepared, ready) ?? route.center ?? DEFAULT_CENTER;
  const defaultZoom =
    (isHorizontal && (route.zoomHorizontal || DEFAULT_ZOOM_HORIZONTAL)) ||
    route.zoomVertical ||
    DEFAULT_ZOOM_VERTICAL;
  const zoom = route.autoPlay ? profileZoom(defaultZoom) : defaultZoom;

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
    const listener = window.google.maps.event.addListenerOnce(mapRef.current, "idle", () => setReady(true));
    return () => listener.remove();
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
      // A late layout pass must not override the playback camera.
      if (!playbackOwnsCamera.current) {
        map.setCenter(center);
        map.setZoom(zoom);
      }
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
        if (playback.playing || !latLng || !points) return;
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
  }, [points, setHover, playback.playing]);

  useEffect(() => {
    if (!ref.current || !window.google?.maps) return;
    const mapInstance = mapRef.current;
    if (!mapInstance) return;
    if (tracking) {
      // The map centers the playback point itself. Detach the geographic marker once.
      highlightMarkerRef.current?.setMap(null);
      highlightMarkerRef.current = null;
      return;
    }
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
    if (onHighlightPosition && !hover.frame) {
      onHighlightPosition(highlightMarkerRef.current, { ...hover, lat: hover.lat, lng: hover.lng });
    } else {
      if (hover.frame) onHighlightPosition?.(null);
      highlightMarkerRef.current.setPosition({ lat: hover.lat, lng: hover.lng });
    }
    highlightMarkerRef.current.setMap(mapInstance);
  }, [hover, theme, onHighlightPosition, tracking]);

  const { subscribe } = playback;
  useEffect(() => subscribe(({ position, heading }) => {
    const map = mapRef.current;
    if (!map) return;
    followProfile(map, position.coordinate, heading);
  }), [mapRef, subscribe]);

  useEffect(() => {
    if (!mapRef.current || !hover.frame?.jump) return;
    const cancel = flyOver(mapRef.current, hover.frame);
    cancelFlight.current = cancel;
    return cancel;
  }, [hover.frame, mapRef]);

  const { opening, resume } = playback;
  useEffect(() => {
    if (!opening) return;
    return waitForPivot(opening, resume, async () => {
      const map = mapRef.current;
      const center = map?.getCenter();
      if (!center) return;
      return { center: { latitude: center.lat(), longitude: center.lng() }, zoom: map?.getZoom() ?? 0 };
    });
  }, [opening, resume, mapRef]);

  return (
    <div
      ref={ref}
      className={styles.rrpMapCanvas}
      onPointerDownCapture={() => { playback.pause(); cancelFlight.current?.(); onMapPointerDown?.(); }}
      data-tracking={tracking || undefined}
      style={{
        height,
        "--rrp-pivot-size": theme.map.hoverMarkerScale * 2 + "px",
        "--rrp-pivot-color": theme.dots.mapActive,
      } as CSSProperties}
    />
  );
};

export function followProfile(map: google.maps.Map, point: RouteCoordinate, heading?: number) {
  const current = map.getZoom();
  const zoom = profileZoom(current);
  const rotate = heading != null && map.getRenderingType?.() === "VECTOR";
  map.moveCamera({ center: { lat: point.latitude, lng: point.longitude },
    ...(rotate && { heading }), ...(zoom !== current && { zoom }) });
}

// Google panTo can snap across long distances. Drive the center and bearing together
// so a flight to a distant waypoint takes the same time as the playback clock allows.
function flyOver(map: google.maps.Map, frame: PlaybackFrame) {
  const { latitude: lat, longitude: lng } = frame.position.coordinate;
  const origin = map.getCenter?.();
  const rotate = map.getRenderingType?.() === "VECTOR" && frame.heading != null;
  const fromZoom = map.getZoom();
  const zoom = profileZoom(fromZoom);
  if (!origin || !frame.duration) {
    map.moveCamera({ center: { lat, lng }, ...(rotate && { heading: frame.heading }), zoom });
    return;
  }

  const heading = map.getHeading() ?? 0;
  const turn = deltaLongitude(heading, frame.heading ?? heading);
  const fromLat = origin.lat();
  const fromLng = origin.lng();
  const dx = deltaLongitude(fromLng, lng);
  const start = performance.now();
  let id = requestAnimationFrame(advance);
  function advance(now: number) {
    const t = Math.min(1, Math.max(0, (now - start) / frame.duration));
    const progress = t * t * (3 - 2 * t);
    map.moveCamera({
      center: { lat: fromLat + (lat - fromLat) * progress, lng: fromLng + dx * progress },
      ...(rotate && { heading: heading + turn * progress }),
      ...(fromZoom != null && { zoom: fromZoom + (zoom - fromZoom) * progress }),
    });
    if (t < 1) id = requestAnimationFrame(advance);
  }
  return () => cancelAnimationFrame(id);
}

// Mount the canvas and its location effects only after the Google SDK is ready.
export function withGoogleMaps<P extends GoogleMapCanvasProps>(Canvas: ComponentType<P>) {
  return function GoogleMap(props: P & { apiKey: string }) {
    const { routeMap } = useI18n();
    return (
      <Wrapper apiKey={props.apiKey} render={(status) => (
        <Loader message={status === Status.FAILURE ? routeMap.googleMapsFailure : undefined} height={props.height} />
      )}>
        <Canvas {...props} />
      </Wrapper>
    );
  };
}

export const GoogleMap = withGoogleMaps(GoogleMapCanvas);
