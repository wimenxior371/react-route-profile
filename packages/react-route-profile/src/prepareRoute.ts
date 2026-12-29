import { computeMarkerPoints, computeMinMax, getMaxDistance, getPointsWithElevation } from "./components/RouteMap/ElevationChart/utils";
import { createProfilePath } from "./profilePath";
import { getFeatures, getRouteLines, getRouteMarkers } from "./geojson";

export function prepareRoute(geoJson: object) {
  const points = getPointsWithElevation({ geoJson });
  const waypoints = getRouteMarkers(geoJson);
  const lines = getRouteLines(geoJson);
  const coordinates = lines.map(line => line.map(([longitude, latitude]) => ({ latitude, longitude })));

  // Alternative tracks may share the map, but only the profiled line is timed.
  const profiled = lines.length > 1 && getFeatures(geoJson).find(feature =>
    feature.geometry?.type === "LineString" && feature.properties?.elevationProfile);
  const track = profiled && getRouteLines({ features: [profiled] })[0];

  return {
    points,
    waypoints,
    lines,
    coordinates,
    path: createProfilePath(track ? [track.map(([longitude, latitude]) => ({ latitude, longitude }))] : coordinates),
    markers: computeMarkerPoints(points, waypoints),
    maxDistance: getMaxDistance(points),
    elevationRange: computeMinMax(points),
  };
}

export type PreparedRoute = ReturnType<typeof prepareRoute>;
