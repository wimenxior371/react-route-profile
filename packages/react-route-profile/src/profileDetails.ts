import type { ElevationPoint, Marker } from "./components/RouteMap/ElevationChart/types";
import type { Translations } from "./i18n/types";
import { formatSegmentLabel, getMarkerAtDistance, getSegmentAtDistance } from "./profileSegments";
import type { RouteConfig } from "./types";

export function getProfileDetails(
  point: Pick<ElevationPoint, "distance" | "elevation">,
  route: Pick<RouteConfig, "surface" | "routes">,
  markers: ReadonlyArray<Pick<Marker, "distance" | "name">>,
  messages: Pick<Translations, "tooltip" | "surface">,
) {
  const meters = Math.round(point.distance);
  const surface = getSegmentAtDistance(route.surface, point.distance);
  const segment = getSegmentAtDistance(route.routes, point.distance);

  return {
    distance: `${Math.trunc(meters / 1000)} km ${meters % 1000} m`,
    elevationLabel: messages.tooltip.elevation,
    elevation: `${Math.round(point.elevation)} m`,
    waypoint: getMarkerAtDistance(markers, point.distance)?.name,
    surface: surface && {
      type: surface.type,
      name: messages.surface[surface.type],
      range: formatSegmentLabel(surface.segment),
    },
    segment: segment && {
      id: segment.id,
      color: segment.color,
      range: formatSegmentLabel(segment.segment),
    },
  };
}
