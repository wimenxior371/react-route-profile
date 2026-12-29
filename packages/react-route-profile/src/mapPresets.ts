export const outdoorsStyle = "outdoors-v12";

export enum MapboxMapType {
  SatelliteStreets = "satellite-streets",
  Outdoors = "outdoors",
  /** Uses Mapbox Terrain DEM elevation tiles. */
  SatelliteStreets3D = "3d-satellite-streets",
  /** Uses Mapbox Terrain DEM elevation tiles. */
  Outdoors3D = "3d-outdoors",
  Standard = "standard",
  StandardSatellite = "standard-satellite",
  Streets = "streets",
  Satellite = "satellite",
  Light = "light",
  Dark = "dark",
  Navigation = "navigation",
  NavigationSatellite = "navigation-satellite",
  NavigationDay = "navigation-day",
  NavigationNight = "navigation-night",
  /** Web GL only. Draw the route without requesting basemap tiles. */
  RouteOnly = "route-only",
}

export enum RouteLineStyle {
  Solid = "solid",
  Textured = "textured",
}

export enum GoogleMapType {
  Satellite = "satellite",
  Roadmap = "roadmap",
  Hybrid = "hybrid",
  Terrain = "terrain",
  /** Native only. Draw the route without a basemap. */
  None = "none",
}

const satelliteStreets = {
  id: MapboxMapType.SatelliteStreets, label: "Satellite Streets", style: "satellite-streets-v12",
} as const;

export const nativeMapboxMapTypes = [
  { id: MapboxMapType.Outdoors3D, label: "3D Outdoors", style: outdoorsStyle, terrain: true },
  { id: MapboxMapType.SatelliteStreets3D, label: "3D Satellite Streets", style: satelliteStreets.style, terrain: true },
  satelliteStreets,
  { id: MapboxMapType.Outdoors, label: "Outdoors", style: outdoorsStyle },
  { id: MapboxMapType.Standard, label: "Standard", style: "standard" },
  { id: MapboxMapType.StandardSatellite, label: "Standard Satellite", style: "standard-satellite" },
  { id: MapboxMapType.Streets, label: "Streets", style: "streets-v12" },
  { id: MapboxMapType.Satellite, label: "Satellite", style: "satellite-v9" },
  { id: MapboxMapType.Light, label: "Light", style: "light-v11" },
  { id: MapboxMapType.Dark, label: "Dark", style: "dark-v11" },
  { id: MapboxMapType.Navigation, label: "Navigation", style: "navigation" },
  { id: MapboxMapType.NavigationSatellite, label: "Navigation Satellite", style: "navigation-satellite" },
  { id: MapboxMapType.NavigationDay, label: "Navigation Day", style: "navigation-day-v1" },
  { id: MapboxMapType.NavigationNight, label: "Navigation Night", style: "navigation-night-v1" },
] as const;

export const mapboxMapTypes = [
  ...nativeMapboxMapTypes,
  { id: MapboxMapType.RouteOnly, label: "None (route only)", style: null },
] as const;

export function mapboxStyleURL(style: string) {
  return `mapbox://styles/mapbox/${style}`;
}

export const googleMapTypes = [
  { id: GoogleMapType.Satellite, label: "Satellite" },
  { id: GoogleMapType.Roadmap, label: "Roadmap" },
  { id: GoogleMapType.Hybrid, label: "Hybrid" },
  { id: GoogleMapType.Terrain, label: "Terrain" },
] as const;

export const nativeGoogleMapTypes = [...googleMapTypes, { id: GoogleMapType.None, label: "None (route only)" }] as const;

export type MapType = MapboxMapType | GoogleMapType;

export type WebGoogleType = Exclude<GoogleMapType, GoogleMapType.None>;
export type WebMapType = MapboxMapType | WebGoogleType;
