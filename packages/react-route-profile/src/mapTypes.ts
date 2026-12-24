import { useState } from "react";
import { outdoorsStyle } from "./mapbox";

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

export const mapboxMapTypes = [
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

type WebGoogleType = Exclude<GoogleMapType, GoogleMapType.None>;
export type WebMapType = MapboxMapType | WebGoogleType;

export interface MapTypeProps<Provider, Google extends GoogleMapType = WebGoogleType, Legacy extends string = never> {
  provider?: Provider;
  /** Defaults to Solid on Google Maps and Textured on Mapbox. Only affects the map line. */
  routeLineStyle?: RouteLineStyle;
  /** Omit to let the optional picker remember a separate selection per provider. */
  mapType?: Provider extends "google" ? Google | `${Google}` | Legacy : MapboxMapType;
  /** True shows the layers picker. On web, omit for Google's original control or pass false to hide it. */
  showMapTypeControl?: boolean;
  /** Hide these presets in the active provider's style selector. */
  excludedMapTypes?: readonly (Provider extends "google" ? Google : MapboxMapType)[];
  onMapTypeChange?(type: Provider extends "google" ? Google : MapboxMapType): void;
}

export interface MapTypeControlProps {
  options: readonly { id: MapType; label: string; terrain?: boolean }[];
  current?: { id: MapType; label: string };
  select: (id: MapType) => void;
}

type RegionStyle = { mapType?: MapboxMapType };

export function useMapType(
  provider: "google" | { styleURL?: string; offlineRegion?: RegionStyle; offlineRegions?: readonly RegionStyle[] },
  { mapType, routeLineStyle, excludedMapTypes, showMapTypeControl, onMapTypeChange }: MapTypeProps<"google" | object, GoogleMapType>,
  native = false,
) {
  const key = provider === "google" ? "google" : "mapbox";
  const [selected, setSelected] = useState<Partial<Record<"google" | "mapbox", MapType>>>({});
  const mapbox = provider === "google" ? undefined : provider;
  const saved = mapbox?.offlineRegions;
  const googleOptions = native ? nativeGoogleMapTypes : googleMapTypes;
  // Preset order is also the fallback order, independent of download order.
  const available = !mapbox ? googleOptions : saved?.length
    ? mapboxMapTypes.filter(({ id }) => saved.some((region) => (region.mapType ?? MapboxMapType.Outdoors3D) === id))
    : mapboxMapTypes;
  const options = excludedMapTypes?.length ? available.filter(({ id }) => !excludedMapTypes.includes(id)) : available;
  const standardGoogleControl = !mapbox && !native && showMapTypeControl === undefined && !excludedMapTypes?.length;
  const showPicker = showMapTypeControl ?? (!mapbox && !native && !!excludedMapTypes?.length);
  const requested = mapType ?? selected[key] ?? mapbox?.offlineRegion?.mapType;
  const custom = !requested && !saved?.length && !mapbox?.offlineRegion && mapbox?.styleURL;
  const current = custom ? undefined : options.find(({ id }) => id === requested) ?? options[0] ?? available[0];
  const preset = mapbox && mapboxMapTypes.find(({ id }) => id === current?.id);
  const googleType = googleMapTypes.find(({ id }) => id === current?.id)?.id ?? GoogleMapType.Satellite;
  function select(id: MapType) {
    if (mapType === undefined) setSelected((previous) => ({ ...previous, [key]: id }));
    onMapTypeChange?.(id);
  }
  return {
    textured: routeLineStyle === undefined ? key === "mapbox" : routeLineStyle === RouteLineStyle.Textured,
    mapboxType: preset?.id,
    styleURL: custom || mapboxStyleURL((preset ?? mapboxMapTypes[0]).style),
    terrain: !!preset && "terrain" in preset && preset.terrain,
    googleType: showPicker || requested || excludedMapTypes?.length ? googleType : undefined,
    standardGoogleControl,
    onGoogleTypeChange: standardGoogleControl ? select : undefined,
    nativeType: current?.id === GoogleMapType.None ? "none" : googleType === GoogleMapType.Roadmap ? "standard" : googleType,
    control: showPicker && options.length ? { options, current, select } : undefined,
  } as const;
}
