import type { SurfaceType } from "../types";

export type RouteMapLang = "de" | "en" | "sk";

export type Translations = {
  loader: {
    loadingMap: string;
  };
  routeMap: {
    mapboxTokenMissing: string;
    mapboxFailure: string;
    apiKeyMissing: string;
    googleMapsFailure: string;
    enterFullscreen: string;
    exitFullscreen: string;
    closeMap: string;
    cancel: string;
    chooseMapType: string;
    autoHeading: string;
    rotateLeft: string;
    resetNorth: string;
    rotateRight: string;
    customMapType: string;
    chooseRoute: string;
    closeRoutePicker: string;
    userLocation: string;
    centerOnLocation: string;
    previousPoint: string;
    playRoute: string;
    pauseRoute: string;
    nextPoint: string;
    playbackSpeed: string;
    profileTitle: string;
    collapseProfile: string;
    restoreProfile: string;
    expandRouteProfile: string;
    minimizeRouteProfile: string;
    scrollToExplore: string;
    scrollableRouteProfile: string;
  };
  tooltip: {
    elevation: string;
  };
  surface: Record<SurfaceType, string>;
};
