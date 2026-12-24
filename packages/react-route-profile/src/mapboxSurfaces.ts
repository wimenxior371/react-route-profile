import type { FeatureCollection, LineString } from "geojson";
import asphalt from "./assets/surface/map_asphalt.png";
import compacted from "./assets/surface/map_compacted.png";
import concrete from "./assets/surface/map_concrete.png";
import natural from "./assets/surface/map_natural.png";
import penetrated from "./assets/surface/map_penetrated.png";
import type { PreparedRoute } from "./prepareRoute";
import { routeSurfaceRuns } from "./routeSurfaces";
import { SurfaceType, type RouteConfig } from "./types";

// Mapbox line patterns use power-of-two widths. These tiles are strips of the profile textures.
const patterns: Record<SurfaceType, string> = {
  [SurfaceType.Asphalt]: asphalt,
  [SurfaceType.Compacted]: compacted,
  [SurfaceType.Concrete]: concrete,
  [SurfaceType.Natural]: natural,
  [SurfaceType.Penetrated]: penetrated,
};

export const asphaltPattern = "rrp-surface-" + SurfaceType.Asphalt;

export function mapboxSurfaceOverlay(
  prepared: PreparedRoute, surfaces: RouteConfig["surface"], strokeWeight: number,
) {
  const shape: FeatureCollection<LineString, { pattern: string }> = { type: "FeatureCollection", features: [] };
  // The native iOS image loader expects a URI object for each bundled PNG.
  const images: Record<string, { uri: string }> = {};
  for (const { type, coordinates } of routeSurfaceRuns(prepared, surfaces, strokeWeight)) {
    if (!patterns[type]) continue;
    const pattern = "rrp-surface-" + type;
    images[pattern] = { uri: patterns[type] };
    shape.features.push({ type: "Feature", properties: { pattern },
      geometry: { type: "LineString", coordinates } });
  }
  if (!shape.features.length) return;
  // Leave the original route color visible on both sides of the textured strip.
  return { shape, images, width: strokeWeight * 0.6 };
}
