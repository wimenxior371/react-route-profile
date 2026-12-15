import { SurfaceType } from "../../types";
import type { Translations } from "../types";

export const en: Translations = {
  loader: {
    loadingMap: "Loading map...",
  },
  routeMap: {
    apiKeyMissing: "Oops! Cannot display the map: Google Maps API key missing",
    googleMapsFailure: "Unable to load Google Maps API. Check your API key or network.",
    enterFullscreen: "Open route map fullscreen",
    exitFullscreen: "Exit route map fullscreen",
    closeMap: "Close route map",
    chooseRoute: "Choose route",
    closeRoutePicker: "Close route picker",
    userLocation: "Your location",
    centerOnLocation: "Center on my location",
    expandRouteProfile: "Expand route profile",
    minimizeRouteProfile: "Minimize route profile",
    scrollToExplore: "Scroll to explore",
    scrollableRouteProfile: "Scrollable route profile",
  },
  tooltip: {
    elevation: "Elevation",
  },
  surface: {
    [SurfaceType.Asphalt]: "Asphalt",
    [SurfaceType.Compacted]: "Compacted",
    [SurfaceType.Concrete]: "Concrete",
    [SurfaceType.Natural]: "Natural",
    [SurfaceType.Penetrated]: "Penetrated",
  },
};
