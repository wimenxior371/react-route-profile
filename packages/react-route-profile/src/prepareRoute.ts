import { computeMarkerPoints, computeMinMax, getMaxDistance, getPointsWithElevation } from "./components/RouteMap/ElevationChart/utils";
import { createProfilePath } from "./profilePath";
import { getRouteLines, getRouteMarkers } from "./geojson";

export function prepareRoute(geoJson: object) {
  const points = getPointsWithElevation({ geoJson });
  const waypoints = getRouteMarkers(geoJson);
  const lines = getRouteLines(geoJson);
  const coordinates = lines.map(line => line.map(([longitude, latitude]) => ({ latitude, longitude })));

  return {
    points,
    waypoints,
    lines,
    coordinates,
    path: createProfilePath(coordinates),
    markers: computeMarkerPoints(points, waypoints),
    maxDistance: getMaxDistance(points),
    elevationRange: computeMinMax(points),
  };
}

export type PreparedRoute = ReturnType<typeof prepareRoute>;
