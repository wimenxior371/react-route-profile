type Position = [longitude: number, latitude: number];

export type RouteFeature = {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: Record<string, unknown> | null;
};

export function getFeatures(geoJson: object): RouteFeature[] {
  const features = (geoJson as { features?: Array<RouteFeature | null> })?.features;
  return Array.isArray(features) ? features.filter((feature) => feature != null) : [];
}

export function toPosition(value: unknown): Position | undefined {
  if (!Array.isArray(value)) return undefined;
  const [lng, lat] = value;
  return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : undefined;
}

export function getLinePositions(coordinates: unknown): Position[] {
  if (!Array.isArray(coordinates)) return [];
  return coordinates.flatMap((value) => {
    const position = toPosition(value);
    return position ? [position] : [];
  });
}

export function getRouteLines(geoJson: object) {
  return getFeatures(geoJson).flatMap(({ geometry }) => {
    if (geometry?.type === "LineString") {
      return [getLinePositions(geometry.coordinates)];
    }
    if (geometry?.type === "MultiLineString" && Array.isArray(geometry.coordinates)) {
      return geometry.coordinates.map(getLinePositions);
    }
    return [];
  }).filter((line) => line.length > 1);
}

export function getRouteMarkers(geoJson: object) {
  return getFeatures(geoJson).flatMap(({ geometry, properties }, index) => {
    if (geometry?.type !== "Point") return [];
    const position = toPosition(geometry.coordinates);
    if (!position) return [];
    const [lng, lat] = position;
    const name = typeof properties?.name === "string" ? properties.name : undefined;
    return [{
      id: index,
      coordinate: { latitude: lat, longitude: lng },
      name,
      first: Boolean(properties?.first),
      last: Boolean(properties?.last),
    }];
  });
}
