import { useState } from "react";
import {
  GoogleMapType, MapboxMapType, RouteLineStyle, googleMapTypes, mapboxMapTypes, mapboxStyleURL,
  nativeGoogleMapTypes, nativeMapboxMapTypes, type MapType, type WebGoogleType,
} from "./mapPresets";

export * from "./mapPresets";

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

export interface MapTypePickerProps extends MapTypeControlProps {
  onDismiss: () => void;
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
  const mapboxOptions = native ? nativeMapboxMapTypes : mapboxMapTypes;
  // Preset order is also the fallback order, independent of download order.
  const available = !mapbox ? googleOptions : saved?.length
    ? mapboxOptions.filter(({ id }) => saved.some((region) => (region.mapType ?? MapboxMapType.Outdoors3D) === id))
    : mapboxOptions;
  const options = excludedMapTypes?.length ? available.filter(({ id }) => !excludedMapTypes.includes(id)) : available;
  const standardGoogleControl = !mapbox && !native && showMapTypeControl === undefined && !excludedMapTypes?.length;
  const showPicker = showMapTypeControl ?? (!mapbox && !native && !!excludedMapTypes?.length);
  const requested = mapType ?? selected[key] ?? mapbox?.offlineRegion?.mapType;
  const custom = !requested && !saved?.length && !mapbox?.offlineRegion && mapbox?.styleURL;
  const current = custom ? undefined : options.find(({ id }) => id === requested) ?? options[0] ?? available[0];
  const preset = mapbox && mapboxOptions.find(({ id }) => id === current?.id);
  const googleType = googleMapTypes.find(({ id }) => id === current?.id)?.id ?? GoogleMapType.Satellite;
  function select(id: MapType) {
    if (mapType === undefined) setSelected((previous) => ({ ...previous, [key]: id }));
    onMapTypeChange?.(id);
  }
  return {
    routeOnly: preset?.id === MapboxMapType.RouteOnly,
    textured: routeLineStyle === undefined ? !!mapbox && preset?.id !== MapboxMapType.RouteOnly : routeLineStyle === RouteLineStyle.Textured,
    mapboxType: preset?.id,
    styleURL: preset?.style === null ? "" : custom || mapboxStyleURL(preset?.style ?? mapboxMapTypes[0].style),
    terrain: !!preset && "terrain" in preset && preset.terrain,
    googleType: showPicker || requested || excludedMapTypes?.length ? googleType : undefined,
    standardGoogleControl,
    onGoogleTypeChange: standardGoogleControl ? select : undefined,
    nativeType: current?.id === GoogleMapType.None ? "none" : googleType === GoogleMapType.Roadmap ? "standard" : googleType,
    control: showPicker && options.length ? { options, current, select } : undefined,
  } as const;
}
