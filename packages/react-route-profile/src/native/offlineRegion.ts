import { terrain3D } from "../mapbox";
import { nativeMapboxMapTypes as mapboxMapTypes, mapboxStyleURL, MapboxMapType } from "../mapPresets";

export interface MapboxOfflineArea {
  /** Longitude (west, east) and latitude (south, north) in degrees. Cannot cross the antimeridian. */
  bounds: { west: number; south: number; east: number; north: number };
  /** Lowest included Mapbox zoom level, an integer from 0 to maxZoom. */
  minZoom: number;
  /** Highest included Mapbox zoom level, an integer from minZoom to 22. */
  maxZoom: number;
}

export interface MapboxOfflineRegion extends MapboxOfflineArea {
  /** Defaults to 3D Outdoors. */
  mapType?: MapboxMapType;
}

/** Use the same definition to download and display a region. No download happens here. */
export function mapboxOfflinePackOptions({ bounds, minZoom, maxZoom, mapType = MapboxMapType.Outdoors3D }: MapboxOfflineRegion) {
  const { west, south, east, north } = bounds;
  const preset = mapboxMapTypes.find(({ id }) => id === mapType);
  if (!preset) throw new RangeError("Unknown Mapbox style");
  const terrain = "terrain" in preset && preset.terrain;
  if (![west, south, east, north].every(Number.isFinite) ||
    !(west >= -180 && west < east && east <= 180 && south >= -85.051129 && south < north && north <= 85.051129)) {
    throw new RangeError("Invalid offline bounds. Supply a non-empty rectangle within Web Mercator.");
  }
  if (!Number.isInteger(minZoom) || !Number.isInteger(maxZoom) || minZoom < 0 || minZoom > maxZoom || maxZoom > 22) {
    throw new RangeError("Offline zoom levels must be ordered integers from 0 to 22.");
  }
  // RNMapbox expects northeast first, and longitude before latitude.
  const corners: [[number, number], [number, number]] = [[east, north], [west, south]];
  return {
    // Keep old flat pack names intact. A matching base style alone cannot supply elevation.
    name: ["rrp", terrain ? preset.style + "-dem-v1" : preset.style, west, south, east, north, minZoom, maxZoom].join("_"),
    styleURL: mapboxStyleURL(preset.style),
    ...(terrain && { tilesets: [terrain3D.url] }),
    bounds: corners,
    minZoom,
    maxZoom,
  };
}
