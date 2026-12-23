import { SurfaceType } from "../../types";
import type { Translations } from "../types";

export const sk: Translations = {
  loader: {
    loadingMap: "Načítavam mapu...",
  },
  routeMap: {
    mapboxTokenMissing: "Mapbox vyžaduje verejný prístupový token (pk.).",
    mapboxFailure: "Mapbox sa nepodarilo načítať. Skontrolujte token a pripojenie.",
    apiKeyMissing: "Ups! Mapu nie je možné zobraziť: chýba Google Maps API kľúč",
    googleMapsFailure: "Google Maps API sa nepodarilo načítať. Skontrolujte API kľúč alebo sieť.",
    enterFullscreen: "Otvoriť mapu trasy na celej obrazovke",
    exitFullscreen: "Zavrieť zobrazenie mapy na celej obrazovke",
    closeMap: "Zavrieť mapu trasy",
    cancel: "Zrušiť",
    autoHeading: "Automatické otáčanie podľa trasy",
    rotateLeft: "Otočiť doľava",
    resetNorth: "Nastaviť sever nahor",
    rotateRight: "Otočiť doprava",
    chooseMapType: "Štýl mapy",
    customMapType: "Vlastný",
    chooseRoute: "Vybrať trasu",
    closeRoutePicker: "Zavrieť výber trasy",
    userLocation: "Vaša poloha",
    centerOnLocation: "Vycentrovať na moju polohu",
    profileTitle: "Profil trasy",
    collapseProfile: "Skryť graf profilu",
    restoreProfile: "Zobraziť graf profilu",
    expandRouteProfile: "Rozbaliť profil trasy",
    minimizeRouteProfile: "Zbaliť profil trasy",
    scrollToExplore: "Posunutím zobrazíte viac",
    scrollableRouteProfile: "Posuvný profil trasy",
  },
  tooltip: {
    elevation: "Prevýšenie",
  },
  surface: {
    [SurfaceType.Asphalt]: "Asfalt",
    [SurfaceType.Compacted]: "Spevnený povrch",
    [SurfaceType.Concrete]: "Betón",
    [SurfaceType.Natural]: "Prírodný povrch",
    [SurfaceType.Penetrated]: "Penetračný povrch",
  },
};
