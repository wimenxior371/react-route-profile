import { Status, Wrapper } from "@googlemaps/react-wrapper";
import { type CSSProperties, useMemo, useRef } from "react";
import { useMapType } from "../../mapTypes";
import { MapTypeControl } from "./MapTypeControl";
import { useOrientation } from "../../hooks/useOrientation";
import { I18nProvider, useI18n } from "../../i18n";
import { theme as defaultTheme } from "../../theme";
import { ThemeProvider } from "../../theme-provider";
import Loader from "../Loader";
import { prepareRoute } from "../../prepareRoute";
import { MapboxCanvas } from "./MapboxCanvas";
import { GoogleMapCanvas } from "./GoogleMapCanvas";
import { useChartFullscreen } from "./hooks/useChartFullscreen";
import { useRouteMapFullscreen } from "./hooks/useRouteMapFullscreen";
import { useResponsiveRouteMapTheme } from "./hooks/useResponsiveRouteMapTheme";
import { useViewport } from "./hooks/useViewport";
import { HoverProvider } from "./HoverContext";
import { RouteMapChartLayer } from "./RouteMapChartLayer";
import styles from "./RouteMap.module.css";
import type { Provider, RouteMapProps } from "./types";

export type { RouteMapProps } from "./types";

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

export function RouteMap<P extends Provider = "google">({ lang, ...props }: RouteMapProps<P>) {
  return (
    <I18nProvider lang={lang}>
      <RouteMapContent {...props} />
    </I18nProvider>
  );
}

const RouteMapContent = ({
  apiKey = "",
  provider = "google",
  routeLineStyle,
  mapType,
  excludedMapTypes,
  showMapTypeControl,
  onMapTypeChange,
  route,
  height = "100dvh",
  className,
  style,
  theme = defaultTheme,
}: Omit<RouteMapProps, "lang">) => {
  const types = useMapType(provider, { mapType, routeLineStyle, excludedMapTypes, showMapTypeControl, onMapTypeChange });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isMapFullscreen = useRouteMapFullscreen(rootRef);
  const { isHorizontal } = useOrientation(isMapFullscreen);
  const { routeMap } = useI18n();
  const { isChartExpanded, toggleChartExpanded } = useChartFullscreen();
  const viewport = useViewport(isMapFullscreen);
  const responsiveTheme = useResponsiveRouteMapTheme({
    isHorizontal,
    theme,
    width: viewport.width,
    height: viewport.height,
  });
  const geoJson = route.geoJson;
  const prepared = useMemo(() => prepareRoute(geoJson), [geoJson]);
  const isSmallVerticalScreen = !isHorizontal && viewport.width <= 767;
  const isScrollableChartExpanded =
    isChartExpanded &&
    isSmallVerticalScreen &&
    prepared.maxDistance >= 30000 &&
    prepared.waypoints.length > 10;

  if (provider === "google" && !apiKey) {
    return (
      <ThemeProvider theme={responsiveTheme}>
        <RenderLoader message={routeMap.apiKeyMissing} height={height} />
      </ThemeProvider>
    );
  }

  const containerStyle: CSSProperties = {
    height: isMapFullscreen && provider !== "google" ? "100dvh" : height,
    width: "100%",
    ...style,
  };

  return (
    <ThemeProvider theme={responsiveTheme}>
      <HoverProvider routeId={route.id} prepared={prepared}>
        <div
          ref={rootRef} data-provider={provider === "google" ? "google" : "mapbox"}
          className={`${styles.rrpRoot} ${className ?? ""}`.trim()}
          style={containerStyle}
        >
          {provider !== "google" ? (
            <MapboxCanvas textured={types.textured} provider={provider} styleURL={types.styleURL} terrain={types.terrain} hideControls={isChartExpanded} route={route} prepared={prepared} height={isMapFullscreen ? "100%" : height}
              isHorizontal={isHorizontal} />
          ) : (
            <Wrapper
              apiKey={apiKey}
              render={(status) => (
                <RenderLoader
                  message={status === Status.FAILURE ? routeMap.googleMapsFailure : undefined}
                  height={height}
                />
              )}
            >
              <GoogleMapCanvas textured={types.textured} mapType={types.googleType} standardGoogleControl={types.standardGoogleControl}
              onGoogleTypeChange={types.onGoogleTypeChange} route={route} prepared={prepared} height={height} isHorizontal={isHorizontal} />
            </Wrapper>
          )}
          {types.control && !isChartExpanded && <MapTypeControl {...types.control} />}
          <RouteMapChartLayer
            route={route}
            prepared={prepared}
            isChartExpanded={isChartExpanded}
            isScrollableChartExpanded={isScrollableChartExpanded}
            onToggleChartExpanded={toggleChartExpanded}
          />
        </div>
      </HoverProvider>
    </ThemeProvider>
  );
};
