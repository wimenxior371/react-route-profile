import { Status, Wrapper } from "@googlemaps/react-wrapper";
import { type CSSProperties, useCallback, useEffect, type ComponentProps, type RefObject, useMemo, useRef, useState } from "react";
import { useMapType } from "../mapTypes";
import { MapTypeControl } from "../components/RouteMap/MapTypeControl";
import { useOrientation } from "../hooks/useOrientation";
import { I18nProvider, useI18n } from "../i18n";
import { prepareRoute } from "../prepareRoute";
import { createProfilePath, type RouteCoordinate } from "../profilePath";
import { theme as defaultTheme } from "../theme";
import { ThemeProvider, useTheme } from "../theme-provider";
import type { RouteConfig } from "../types";
import { useRouteCamera } from "../useRouteCamera";
import Loader from "../components/Loader";
import { findNearestPoint } from "../components/RouteMap/ElevationChart/utils";
import { MapboxCanvas } from "../components/RouteMap/MapboxCanvas";
import type { Provider } from "../components/RouteMap/types";
import { GoogleMapCanvas } from "../components/RouteMap/GoogleMapCanvas";
import { useChartFullscreen } from "../components/RouteMap/hooks/useChartFullscreen";
import { useExpoWebFullscreen } from "./useExpoWebFullscreen";
import { useResponsiveRouteMapTheme } from "../components/RouteMap/hooks/useResponsiveRouteMapTheme";
import { useViewport } from "../components/RouteMap/hooks/useViewport";
import { HoverProvider, HoverStateChangeSource, useHover } from "../components/RouteMap/HoverContext";
import { RouteMapChartLayer } from "./RouteMapChartLayer";
import { RouteMapControls } from "./RouteMapControls";
import styles from "./RouteMap.module.css";
import type { RouteMapProps } from "./types";

export type { RouteMapProps, RoutePickerProps } from "./types";

const RenderLoader = ({
  message,
  height,
}: {
  message?: string;
  height?: number | string;
}) => (
  <div style={{ height }}>
    <Loader message={message} height={height} />
  </div>
);

export const RouteMap = <P extends Provider = "google">(props: RouteMapProps<P>) => {
  const [routeId, setRouteId] = useState<string>();
  const route = props.route ?? props.routes?.find(({ id }) => id === routeId) ?? props.routes?.[0];
  if (!route) return null;

  const theme = props.colorScheme === "light" ? {
    ...props.theme,
    chart: { axisStroke: "#525252", gridStroke: "#d4d4d4", cursorStroke: "#525252", ...props.theme?.chart },
    tooltip: { background: "#f0f0f0", textColor: "#171717", ...props.theme?.tooltip },
  } : props.theme;

  return (
    <I18nProvider lang={props.lang ?? "en"}>
      <HoverProvider>
        <RouteMapContent {...props} theme={theme} activeRoute={route} setRouteId={setRouteId} />
      </HoverProvider>
    </I18nProvider>
  );
};

const RouteMapContent = ({
  apiKey = "",
  provider = "google",
  routeLineStyle,
  mapType,
  excludedMapTypes,
  showMapTypeControl,
  onMapTypeChange,
  activeRoute: route,
  routes,
  renderRoutePicker,
  setRouteId,
  userLocation,
  height = "100dvh",
  profileBottomInset = 0,
  onProfileFullscreenChange,
  className,
  style,
  theme = defaultTheme,
  colorScheme = "dark",
}: RouteMapProps & { activeRoute: RouteConfig; setRouteId: (value: string) => void }) => {
  const types = useMapType(provider, { mapType, routeLineStyle, excludedMapTypes, showMapTypeControl, onMapTypeChange });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const centerRef = useRef<((location: RouteCoordinate) => void) | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { isFullscreen, fallback, toggleFullscreen } = useExpoWebFullscreen(rootRef);
  const { isHorizontal } = useOrientation();
  const { routeMap } = useI18n();
  const { clearHover, setHover } = useHover();
  const { isChartExpanded, toggleChartExpanded } = useChartFullscreen();
  useEffect(() => {
    if (!isChartExpanded || !onProfileFullscreenChange) return;
    onProfileFullscreenChange(true);
    return () => { onProfileFullscreenChange(false); };
  }, [isChartExpanded, onProfileFullscreenChange]);

  const viewport = useViewport();
  const responsiveTheme = useResponsiveRouteMapTheme({
    isHorizontal,
    theme,
    width: viewport.width,
    height: viewport.height,
  });
  const geoJson = route.geoJson;
  const prepared = useMemo(() => prepareRoute(geoJson), [geoJson]);
  const mapHeight = fallback ? "100dvh" : height;
  const portrait = !isHorizontal;

  function selectRoute(id: string) {
    if (!routes?.some((candidate) => candidate.id === id)) return;
    setPickerOpen(false);
    if (id !== route.id) {
      clearHover();
      setRouteId(id);
    }
  }

  function centerOnLocation() {
    if (!userLocation) return;
    const { latitude: lat, longitude: lng } = userLocation;
    if (provider === "google") mapRef.current?.setCenter({ lat, lng });
    else centerRef.current?.(userLocation);
    const point = findNearestPoint(prepared.points, [lat, lng]);
    if (point) {
      setHover({ lat: point.lat, lng: point.lng, distance: point.distance, source: HoverStateChangeSource.Map });
    }
  }

  if (provider === "google" && !apiKey) {
    return (
      <ThemeProvider theme={responsiveTheme}>
        <RenderLoader message={routeMap.apiKeyMissing} height={height} />
      </ThemeProvider>
    );
  }

  const containerStyle: CSSProperties & { "--rrp-profile-bottom-inset": string } = {
    height: mapHeight,
    width: "100%",
    "--rrp-profile-bottom-inset": isFullscreen ? "0px" : profileBottomInset + "px",
    ...style,
  };

  return (
    <ThemeProvider theme={responsiveTheme}>
      <div ref={rootRef} data-provider={provider === "google" ? "google" : "mapbox"} data-color-scheme={colorScheme} className={[styles.rrpRoot, fallback && styles.rrpRootFullscreen, className].filter(Boolean).join(" ")}
        style={containerStyle}>
        {provider !== "google" ? (
          <MapboxCanvas textured={types.textured} provider={provider} styleURL={types.styleURL} terrain={types.terrain} hideControls={isChartExpanded} route={route} prepared={prepared} height={mapHeight}
            isHorizontal={isHorizontal} userLocation={userLocation} centerRef={centerRef} />
        ) : (
          <Wrapper apiKey={apiKey} render={(status) => (
            <RenderLoader message={status === Status.FAILURE ? routeMap.googleMapsFailure : undefined} height={mapHeight} />
          )}>
            <ExpoWebMapCanvas textured={types.textured} mapType={types.googleType} standardGoogleControl={types.standardGoogleControl}
              onGoogleTypeChange={types.onGoogleTypeChange} route={route} lines={prepared.lines} height={mapHeight} isHorizontal={isHorizontal}
              mapRef={mapRef} userLocation={userLocation} maxDistance={prepared.maxDistance} builtInControls={isHorizontal} fullscreenControl={false} />
          </Wrapper>
        )}
        {!isChartExpanded && (
          <RouteMapControls mapTypeControl={types.control && <MapTypeControl {...types.control} inline />} routeName={route.name}
            picker={portrait && routes && routes.length > 1 ? {
              routes, selectedRouteId: route.id, onSelectRoute: selectRoute,
              onDismiss: () => setPickerOpen(false), render: renderRoutePicker,
            } : undefined}
            pickerOpen={pickerOpen} onOpenPicker={() => setPickerOpen(true)}
            onCenter={portrait && userLocation ? centerOnLocation : undefined}
            fullscreen={isFullscreen} onToggleFullscreen={() => void toggleFullscreen()} />
        )}
        <RouteMapChartLayer key={route.id} route={route} prepared={prepared} portrait={portrait}
          isChartExpanded={isChartExpanded} onToggleChartExpanded={toggleChartExpanded} />
      </div>
    </ThemeProvider>
  );
};

function ExpoWebMapCanvas({ userLocation, maxDistance, ...canvas }: ComponentProps<typeof GoogleMapCanvas> & {
  mapRef: RefObject<google.maps.Map | null>;
  userLocation?: RouteCoordinate | null;
  maxDistance: number;
}) {
  const { colors } = useTheme();
  const { mapRef, lines } = canvas;
  const movingMarker = useRef<google.maps.Marker | null>(null);
  const reduceMotion = useRef(true);
  const path = useMemo(() => createProfilePath(lines.map((line) =>
    line.map(([longitude, latitude]) => ({ latitude, longitude })))), [lines]);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!preference) return;
    const update = () => { reduceMotion.current = preference.matches; };
    update();
    preference.addEventListener("change", update);
    return () => { preference.removeEventListener("change", update); };
  }, []);

  const applyPosition = useCallback((map: google.maps.Map, marker: RouteCoordinate, center?: RouteCoordinate) => {
    if (center) map.setCenter({ lat: center.latitude, lng: center.longitude });
    movingMarker.current?.setPosition({ lat: marker.latitude, lng: marker.longitude });
  }, []);

  const { moveTo, cancelPending } = useRouteCamera(mapRef, path, reduceMotion, applyPosition);
  const updateHighlight = useCallback<NonNullable<ComponentProps<typeof GoogleMapCanvas>["onHighlightPosition"]>>(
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

  return <GoogleMapCanvas {...canvas} maxDistance={maxDistance} onHighlightPosition={updateHighlight} onMapPointerDown={cancelPending} />;
}
