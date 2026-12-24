import type { PreparedRoute } from "./prepareRoute";
import { deltaLongitude, distanceBetweenCoordinates } from "./profilePath";
import { clampSegment, getSegmentAtDistance } from "./profileSegments";
import { SurfaceType, type RouteConfig } from "./types";

import { theme } from "./theme";

export function routeLineColor(textured: boolean, color: string) {
  return textured && color === theme.colors.primaryMuted ? theme.tooltip.background : color;
}

type Position = PreparedRoute["lines"][number][number];
const coordinate = ([longitude, latitude]: Position) => ({ longitude, latitude });

export function routeSurfaceRuns(
  { lines, maxDistance }: Pick<PreparedRoute, "lines" | "maxDistance">, surfaces: RouteConfig["surface"], strokeWeight: number,
) {
  if (!surfaces?.length || strokeWeight <= 1) return [];

  // Measure only actual edges, excluding gaps between disconnected parts of a route.
  let total = 0;
  const distances = lines.map(line => line.map((point, i) => {
    if (i) total += distanceBetweenCoordinates(coordinate(line[i - 1]), coordinate(point));
    return total;
  }));
  if (!total) return [];

  // Use the profile's distance scale so its surface strip and the map end together.
  const length = maxDistance || total;
  const cuts = [...new Set(surfaces.flatMap(({ segment }) => clampSegment(segment, length)))]
    .filter(d => d > 0 && d < length).sort((a, b) => a - b);
  const runs: { type: SurfaceType; coordinates: Position[] }[] = [];
  let cut = 0;
  let start = 0;
  function emit(points: Position[], end: number) {
    if (end <= start) return;
    const type = getSegmentAtDistance(surfaces, (start + end) / 2)?.type;
    start = end;
    if (type) runs.push({ type, coordinates: points });
  }

  lines.forEach((line, index) => {
    let points = [line[0]];
    let from = start;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const to = distances[index][i] / total * length;
      if (to <= from) continue;
      while (cuts[cut] <= to) {
        const end = cuts[cut++];
        const t = (end - from) / (to - from);
        const point: Position = end === to ? b : [
          deltaLongitude(0, a[0] + deltaLongitude(a[0], b[0]) * t),
          a[1] + (b[1] - a[1]) * t,
        ];
        points.push(point);
        emit(points, end);
        points = [point];
      }
      if (start !== to) points.push(b);
      from = to;
    }
    emit(points, from);
  });
  return runs;
}

// Google polylines use vector strokes instead of Mapbox's bitmap line patterns.
// The second stroke is a centerline or a repeating mark, in logical pixels.
type Pattern = { fill: string; mark?: string; dash?: [number, number] };
const googlePatterns: Record<SurfaceType, Pattern> = {
  [SurfaceType.Asphalt]: { fill: "#050505", mark: "#fff" },
  [SurfaceType.Compacted]: { fill: "#eeeae2", mark: "#161616", dash: [2, 3] },
  [SurfaceType.Concrete]: { fill: "#696969", mark: "#c3c3c3", dash: [4, 2] },
  [SurfaceType.Natural]: { fill: "#b49159", mark: "#886739", dash: [1, 4] },
  [SurfaceType.Penetrated]: { fill: "#939393" },
};

export function googleSurfaceRuns(
  route: Pick<PreparedRoute, "lines" | "maxDistance">, surfaces: RouteConfig["surface"], strokeWeight: number,
) {
  return routeSurfaceRuns(route, surfaces, strokeWeight).map(({ type, coordinates }) => ({
    coordinates, width: strokeWeight * 0.6, ...googlePatterns[type],
  }));
}
