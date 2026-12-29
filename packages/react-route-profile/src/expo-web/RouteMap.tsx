import { lazy, Suspense, type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { useMapType } from "../mapTypes";
import { MapTypeControl } from "../components/RouteMap/MapTypeControl";
import { useOrientation } from "../hooks/useOrientation";
import { I18nProvider, useI18n } from "../i18n";
import { prepareRoute, type PreparedRoute } from "../prepareRoute";
import type { RouteCoordinate } from "../profilePath";
import { theme as defaultTheme } from "../theme";
import { ThemeProvider } from "../theme-provider";
import type { RouteConfig } from "../types";
import Loader from "../components/Loader";
import { findNearestPoint } from "../components/RouteMap/ElevationChart/utils";
import { MapboxCanvas } from "../components/RouteMap/LazyMapboxCanvas";
import type { Provider } from "../components/RouteMap/types";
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

const ExpoWebGoogleMap = lazy(async () => ({ default: (await import("./ExpoWebMapCanvas")).ExpoWebGoogleMap }));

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
  const geoJson = route?.geoJson;
  const prepared = useMemo(() => geoJson && prepareRoute(geoJson), [geoJson]);
  if (!route || !prepared) return null;

  const theme = props.colorScheme === "light" ? {
    ...props.theme,
    chart: { axisStroke: "#525252", gridStroke: "#d4d4d4", cursorStroke: "#525252", ...props.theme?.chart },
    tooltip: { background: "#f0f0f0", textColor: "#171717", ...props.theme?.tooltip },
  } : props.theme;

  return (
    <I18nProvider lang={props.lang ?? "en"}>
      <HoverProvider routeId={route.id} prepared={prepared}>
        <RouteMapContent {...props} theme={theme} activeRoute={route} prepared={prepared} setRouteId={setRouteId} />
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
  prepared,
  routes,
  renderRoutePicker,
  renderMapTypePicker,
  renderMapTypeControl,
  setRouteId,
  userLocation,
  height = "100dvh",
  profileBottomInset = 0,
  onProfileFullscreenChange,
  className,
  style,
  theme = defaultTheme,
  colorScheme = "dark",
}: RouteMapProps & { activeRoute: RouteConfig; prepared: PreparedRoute; setRouteId: (value: string) => void }) => {
  const types = useMapType(provider, {
    mapType, routeLineStyle, excludedMapTypes, onMapTypeChange,
    showMapTypeControl: renderMapTypeControl ? false : showMapTypeControl ?? (renderMapTypePicker ? true : undefined),
  });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const centerRef = useRef<((location: RouteCoordinate) => void) | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { isFullscreen, fallback, toggleFullscreen } = useExpoWebFullscreen(rootRef);
  const { isHorizontal } = useOrientation();
  const { routeMap } = useI18n();
  const { clearHover, setHover, playback } = useHover();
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
  const mapHeight = isFullscreen ? "100dvh" : height;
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
    playback.pause();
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
          <MapboxCanvas routeOnly={types.routeOnly} colorScheme={colorScheme} textured={types.textured} provider={provider} styleURL={types.styleURL} terrain={types.terrain} hideControls={isChartExpanded} route={route} prepared={prepared} height={mapHeight}
            isHorizontal={isHorizontal} userLocation={userLocation} centerRef={centerRef} />
        ) : (
          <Suspense fallback={<Loader height={mapHeight} />}>
            <ExpoWebGoogleMap apiKey={apiKey} textured={types.textured} mapType={types.googleType} standardGoogleControl={types.standardGoogleControl}
              onGoogleTypeChange={types.onGoogleTypeChange} route={route} prepared={prepared} height={mapHeight} isHorizontal={isHorizontal}
              mapRef={mapRef} userLocation={userLocation} builtInControls={isHorizontal} fullscreenControl={false} />
          </Suspense>
        )}
        {!isChartExpanded && (
          <RouteMapControls routeName={route.name}
            mapTypeControl={renderMapTypeControl ? renderMapTypeControl(playback.pause) : types.control && (
              <MapTypeControl {...types.control} inline onOpen={playback.pause} renderPicker={renderMapTypePicker} />
            )}
            picker={routes && routes.length > 1 ? {
              routes, selectedRouteId: route.id, onSelectRoute: selectRoute,
              onDismiss: () => setPickerOpen(false), render: renderRoutePicker,
            } : undefined}
            pickerOpen={pickerOpen} onOpenPicker={() => { playback.pause(); setPickerOpen(true); }}
            onCenter={userLocation ? centerOnLocation : undefined}
            fullscreen={isFullscreen} onToggleFullscreen={() => void toggleFullscreen()} />
        )}
        <RouteMapChartLayer key={route.id} route={route} prepared={prepared} portrait={portrait}
          isChartExpanded={isChartExpanded} onToggleChartExpanded={toggleChartExpanded} />
      </div>
    </ThemeProvider>
  );
};
