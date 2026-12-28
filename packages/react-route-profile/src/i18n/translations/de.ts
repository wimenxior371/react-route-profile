import { SurfaceType } from "../../types";
import type { Translations } from "../types";

export const de: Translations = {
  loader: {
    loadingMap: "Karte wird geladen...",
  },
  routeMap: {
    mapboxTokenMissing: "Mapbox benötigt ein öffentliches Zugriffstoken (pk.).",
    mapboxFailure: "Mapbox konnte nicht geladen werden. Prüfe das Token und die Netzwerkverbindung.",
    apiKeyMissing: "Die Karte kann nicht angezeigt werden: Der Google Maps API-Schlüssel fehlt",
    googleMapsFailure:
      "Die Google Maps API konnte nicht geladen werden. Prüfen Sie Ihren API-Schlüssel oder die Netzwerkverbindung.",
    enterFullscreen: "Streckenkarte im Vollbild öffnen",
    exitFullscreen: "Vollbild der Streckenkarte schließen",
    closeMap: "Streckenkarte schließen",
    cancel: "Abbrechen",
    autoHeading: "Automatisch in Routenrichtung drehen",
    rotateLeft: "Nach links drehen",
    resetNorth: "Nach Norden ausrichten",
    rotateRight: "Nach rechts drehen",
    chooseMapType: "Kartenstil",
    customMapType: "Benutzerdefiniert",
    chooseRoute: "Route auswählen",
    closeRoutePicker: "Routenauswahl schließen",
    userLocation: "Dein Standort",
    centerOnLocation: "Auf meinen Standort zentrieren",
    previousPoint: "Vorheriger Routenpunkt",
    playRoute: "Route abspielen",
    pauseRoute: "Wiedergabe pausieren",
    nextPoint: "Nächster Routenpunkt",
    playbackSpeed: "Wiedergabegeschwindigkeit",
    profileTitle: "Routenprofil",
    collapseProfile: "Routenprofil einklappen",
    restoreProfile: "Routenprofil wiederherstellen",
    expandRouteProfile: "Routenprofil erweitern",
    minimizeRouteProfile: "Routenprofil minimieren",
    scrollToExplore: "Zum Erkunden scrollen",
    scrollableRouteProfile: "Scrollbares Routenprofil",
  },
  tooltip: {
    elevation: "Höhenmeter",
  },
  surface: {
    [SurfaceType.Asphalt]: "Asphalt",
    [SurfaceType.Compacted]: "Verdichteter Belag",
    [SurfaceType.Concrete]: "Beton",
    [SurfaceType.Natural]: "Naturbelag",
    [SurfaceType.Penetrated]: "Penetrierter Belag",
  },
};
