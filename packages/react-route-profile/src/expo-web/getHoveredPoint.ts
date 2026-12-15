import type { HoverState } from "../components/RouteMap/HoverContext";
import type { ElevationPoint } from "../components/RouteMap/ElevationChart/types";
import { findNearestPoint, getNearestSampleIndex } from "../components/RouteMap/ElevationChart/utils";

export function getHoveredPoint(points: ElevationPoint[], hover: HoverState): ElevationPoint | undefined {
  if (hover.distance !== undefined) {
    const index = getNearestSampleIndex(points, hover.distance);
    return index === null ? undefined : points[index];
  }
  if (hover.lat === undefined || hover.lng === undefined) return undefined;
  return findNearestPoint(points, [hover.lat, hover.lng]) ?? undefined;
}
