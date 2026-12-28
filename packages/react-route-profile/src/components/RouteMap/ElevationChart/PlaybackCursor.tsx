import { usePlotArea, useXAxisScale, useYAxisScale } from "recharts";
import { useTheme } from "../../../theme-provider";
import { useProfileCursor, type RoutePlayback } from "../../../useRoutePlayback";
import type { ElevationPoint } from "./types";

export function PlaybackCursor({ playback, points, point }: {
  playback: RoutePlayback;
  points: readonly ElevationPoint[];
  point: ElevationPoint;
}) {
  const { chart, dots } = useTheme();
  const { distance, elevation } = useProfileCursor(playback, points, point);
  const plot = usePlotArea();
  const x = useXAxisScale()?.(distance);
  const y = useYAxisScale()?.(elevation);
  if (!plot || x == null || y == null) return null;

  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={plot.y} y2={plot.y + plot.height}
        stroke={chart.cursorStroke} strokeWidth={chart.cursorStrokeWidth} opacity={chart.referenceLineOpacity} />
      <circle cx={x} cy={y} r={chart.activeDotRadius} fill={dots.chartActive} />
    </g>
  );
}
