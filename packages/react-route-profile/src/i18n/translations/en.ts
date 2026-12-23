import { SurfaceType } from "../../types";
import type { Translations } from "../types";

export const en: Translations = {
  loader: {
    loadingMap: "Loading map...",
  },
  routeMap: {
    mapboxTokenMissing: "Mapbox requires a public access token (pk.).",
    mapboxFailure: "Could not load Mapbox. Check the token and network connection.",
    apiKeyMissing: "Oops! Cannot display the map: Google Maps API key missing",
    googleMapsFailure: "Unable to load Google Maps API. Check your API key or network.",
    enterFullscreen: "Open route map fullscreen",
    exitFullscreen: "Exit route map fullscreen",
    closeMap: "Close route map",
    cancel: "Cancel",
    autoHeading: "Automatic route heading",
    rotateLeft: "Rotate left",
    resetNorth: "Reset north up",
    rotateRight: "Rotate right",
    chooseMapType: "Map style",
    customMapType: "Custom",
    chooseRoute: "Choose route",
    closeRoutePicker: "Close route picker",
    userLocation: "Your location",
    centerOnLocation: "Center on my location",
    profileTitle: "Route profile",
    collapseProfile: "Collapse route profile",
    restoreProfile: "Restore route profile",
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
