import { computeMarkerPoints, computeMinMax, getMaxDistance, getPointsWithElevation } from "./components/RouteMap/ElevationChart/utils";
import { getRouteLines, getRouteMarkers } from "./geojson";

export function prepareRoute(geoJson: object) {
  const points = getPointsWithElevation({ geoJson });
  const waypoints = getRouteMarkers(geoJson);

  return {
    points,
    waypoints,
    lines: getRouteLines(geoJson),
    markers: computeMarkerPoints(points, waypoints),
    maxDistance: getMaxDistance(points),
    elevationRange: computeMinMax(points),
  };
}

export type PreparedRoute = ReturnType<typeof prepareRoute>;
