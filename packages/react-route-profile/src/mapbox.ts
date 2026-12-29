import type { FeatureCollection } from "geojson";
import type { PreparedRoute } from "./prepareRoute";
import type { RouteCoordinate } from "./profilePath";
import { routeLineColor } from "./routeSurfaces";

import { outdoorsStyle } from "./mapPresets";
export { outdoorsStyle };
export const terrain3D = {
  id: "rrp-terrain-dem",
  url: "mapbox://mapbox.mapbox-terrain-dem-v1",
  tileSize: 512,
  maxZoom: 14,
  exaggeration: 1.5,
  pitch: 55,
} as const;

// Keep the line and its textures aligned as Mapbox changes tile detail on tilted terrain.
export const routeSourceOptions = { tolerance: 0.1, buffer: 192 } as const;
export const routeCenterline = { id: "track-center", color: "#fff", width: 1 } as const;

export const outdoorsStyleURL = `mapbox://styles/mapbox/${outdoorsStyle}`;
export const outdoorsHillshade = {
  source: "rrp-hillshade-dem",
  id: "rrp-hillshade",
  strength: 1,
  shadow: "#071321",
  highlight: "rgba(255, 247, 214, 0.55)",
  direction: 315,
} as const;

export function mapboxRouteColor(textured: boolean, styleURL: string, color: string, outdoorsRouteColor?: string) {
  if (styleURL === outdoorsStyleURL && outdoorsRouteColor != null) return outdoorsRouteColor;
  return routeLineColor(textured, color);
}

export interface MapboxOptions {
  type: "mapbox";
  accessToken: string;
  styleURL?: string;
}

export function publicToken(token: string) {
  const value = token.trim();
  return value.startsWith("pk.") && value.length > 3 ? value : undefined;
}

// Mapbox zoom uses a 512 px world at level zero. Google uses 256 px.
export function mapboxZoom(zoom: number) {
  return Math.max(0, zoom - 1);
}

export function position({ longitude, latitude }: RouteCoordinate): [number, number] {
  return [longitude, latitude];
}

// Waypoints are rendered as interactive markers. Only send the track to GL.
export function mapboxShape({ lines }: PreparedRoute): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.length ? [{
      type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: lines },
    }] : [],
  };
}
