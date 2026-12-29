import { getFeatures, type getRouteMarkers } from "../../../geojson";
import type { RouteConfig } from "../../../types";
import type { ElevationPoint, Marker } from "./types";

export const getMaxDistance = (points: ElevationPoint[]) =>
  points.length ? points[points.length - 1].distance : 0;

export const getTicksForDistance = (maxDistance: number, step: number = 2000) => {
  if (!Number.isFinite(maxDistance) || maxDistance < 0 || !Number.isFinite(step) || step <= 0) return [];
  const ticks: number[] = [];
  for (let d = 0; d <= maxDistance; d += step) {
    ticks.push(d);
  }
  if (ticks[ticks.length - 1] < maxDistance) {
    ticks.push(maxDistance);
  }
  return ticks;
}

export const getPointsWithElevation = (route: Pick<RouteConfig, "geoJson">): ElevationPoint[] => {
  for (const feature of getFeatures(route.geoJson)) {
    if (feature.geometry?.type !== "LineString") continue;
    const profile = feature.properties?.elevationProfile as { points?: ElevationPoint[] } | undefined;
    if (!Array.isArray(profile?.points)) continue;
    return profile.points.filter((point) =>
      Number.isFinite(point?.distance) && Number.isFinite(point.elevation) &&
      Number.isFinite(point.lat) && Number.isFinite(point.lng)
    ).sort((a, b) => a.distance - b.distance);
  }
  return [];
};

export const computeMinMax = (points: Array<{ elevation: number }>): [number, number] => {
  if (!points.length) return [0, 0];
  const elevations = points.map((p) => p.elevation);
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  const pad = Math.max(10, (max - min) * 0.05);
  return [Math.floor(min - pad), Math.ceil(max + pad)];
};

export const computeRoundedDomainAndTicks = (
  minMax: [number, number],
  shouldOffset: boolean = false
) => {
  const [min, max] = minMax;
  const paddedRange = (max - min) * 1.2;
  const step = Math.max(10, Math.round(paddedRange / 6 / 10) * 10 || 50);
  const offset = shouldOffset ? -20 : 0;
  const graphMin =
    Math.floor((min - (paddedRange - (max - min)) / 2) / step) * step +
    offset;
  const graphMax =
    Math.ceil((max + (paddedRange - (max - min)) / 2) / step) * step +
    offset;
  const ticks: number[] = [];
  for (let v = graphMin; v <= graphMax + step / 2; v += step) {
    ticks.push(v);
  }

  return [graphMin, graphMax, ticks] as const;
};

export const computeMarkerPoints = (
  elevationPoints: ElevationPoint[],
  waypoints: ReturnType<typeof getRouteMarkers>
) => {
  if (!elevationPoints.length) return [];
  const markers: Marker[] = [];

  for (const { coordinate: { latitude, longitude }, name } of waypoints) {
    const point = findNearestPoint(elevationPoints, [latitude, longitude]);
    // The first sample has no waypoint label on the chart.
    if (!point || point.distance === 0) continue;
    markers.push({ distance: point.distance, elevation: point.elevation, name });
  }

  return markers.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
};

export const findNearestPointByCoordinates = (
  points: [number, number][],
  target: { lat: number; lng: number }
): ElevationPoint | null => {
  if (!points.length) return null;
  let closest: ElevationPoint | null = null;
  let minDist = Number.POSITIVE_INFINITY;
  points.forEach(([lng, lat]) => {
    const d = ((lat - target.lat) ** 2) + ((lng - target.lng) ** 2);
    if (d < minDist) {
      minDist = d;
      closest = { lat, lng } as ElevationPoint;
    }
  });
  return closest;
};

export const findNearestPoint = (
  points: readonly ElevationPoint[],
  target: [number, number]
): ElevationPoint | null => {
  if (!points.length) return null;
  let closest: ElevationPoint | null = null;
  let minDist = Number.POSITIVE_INFINITY;
  points.forEach((p) => {
    const d = ((p.lat - target[0]) ** 2) + ((p.lng - target[1]) ** 2);
    if (d < minDist) {
      minDist = d;
      closest = p;
    }
  });
  return closest;
};

const DISTANCE_THRESHOLD = 1000; // meters

export const isCloseCheck = (
  marker1: Marker,
  marker2?: Marker,
  threshold: number = DISTANCE_THRESHOLD
) => {
  return (
    marker2 &&
    Math.abs((marker2.distance ?? 0) - (marker1.distance ?? 0)) < threshold
  );
};

export function getOpeningSample(points: readonly ElevationPoint[], route: RouteConfig,
  waypoints: ReturnType<typeof getRouteMarkers>) {
  const point = route.profileDistance === undefined && route.autoPlay ? points[0] : getProfileSample(points, route.profileDistance);
  const pin = route.profileWaypoint == null ? undefined : waypoints[route.profileWaypoint];
  if (!point || !pin) return point;
  const { latitude: lat, longitude: lng } = pin.coordinate;
  // Ignore stale or mismatched waypoint indices supplied by a deep link.
  if (findNearestPoint(points, [lat, lng]) !== point &&
      !(pin.first && point === points[0]) && !(pin.last && point === points[points.length - 1])) return point;
  return { ...point, lat, lng };
}

export function getProfileSample(points: readonly ElevationPoint[], distance?: number) {
  if (distance === undefined) return;
  const index = getNearestSampleIndex(points, distance);
  return index !== null && points[index].distance === distance ? points[index] : undefined;
}

export function getNearestSampleIndex(points: ReadonlyArray<{ distance: number }>, distance: number) {
  if (!points.length) return null;

  let left = 0;
  let right = points.length - 1;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (points[middle].distance < distance) left = middle + 1;
    else right = middle;
  }

  const before = points[left - 1];
  const after = points[left];
  return before && Math.abs(before.distance - distance) < Math.abs(after.distance - distance)
    ? left - 1
    : left;
}
