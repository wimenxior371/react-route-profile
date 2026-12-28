import { useEffect, useMemo } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PreparedRoute } from "../../../prepareRoute";
import { useTheme } from "../../../theme-provider";
import type { RouteConfig } from "../../../types";
import { HoverStateChangeSource, useHover } from "../HoverContext";
import { DistanceTick } from "./DistanceTick";
import { ElevationDot } from "./ElevationDot";
import { ElevationTick } from "./ElevationTick";
import { ElevationTooltip } from "./ElevationTooltip";
import { MarkerShape } from "./MarkerShape";
import { PlaybackCursor } from "./PlaybackCursor";
import { RouteStrip } from "./RouteStrip";
import { SURFACE_STRIP_HEIGHT, SurfaceStrip } from "./SurfaceStrip";
import { useTriggerByXValue } from "./useTriggerByXValue";
import {
  computeRoundedDomainAndTicks,
  findNearestPoint,
  getTicksForDistance,
  isCloseCheck,
} from "./utils";

interface ElevationChartProps {
  route: RouteConfig;
  prepared: PreparedRoute;
}

export const ElevationChart = ({ route, prepared }: ElevationChartProps) => {
  const { hover, setHover, playback } = useHover();
  const theme = useTheme();
  const { points, markers, maxDistance, elevationRange } = prepared;
  const ticks = getTicksForDistance(maxDistance);
  const [minY, maxY, tickVals] = useMemo(
    () => computeRoundedDomainAndTicks(elevationRange, !!route.surface?.length),
    [elevationRange, route.surface?.length]
  );

  const { activeIndex, activePoint, triggerByXValue, clearActiveIndex } =
    useTriggerByXValue(points);

  useEffect(() => {
    if (hover.frame || hover.source === HoverStateChangeSource.Chart) return;
    // A loop can visit the same coordinates at several distances.
    if (hover.distance !== undefined) {
      triggerByXValue(hover.distance);
      return;
    }
    if (hover.lat == null || hover.lng == null) {
      clearActiveIndex();
      return;
    }
    const nearestPoint = findNearestPoint(points, [hover.lat, hover.lng]);
    if (nearestPoint) {
      triggerByXValue(nearestPoint.distance);
    }
  }, [hover, points, triggerByXValue, clearActiveIndex]);

  if (!points.length) {
    return null;
  }

  return (
    <ResponsiveContainer
      width="100%"
      height="100%"
      style={{ userSelect: "none" }}
    >
      <ComposedChart
        data={points}
        margin={theme.chart.margin}
        onMouseMove={({ activeIndex: tooltipIndex }) => {
          clearActiveIndex();
          const hoveredPoint = tooltipIndex == null ? undefined : points[Number(tooltipIndex)];
          if (!hoveredPoint) {
            return;
          }
          const { lat, lng } = hoveredPoint;
          setHover({ lat, lng, distance: hoveredPoint.distance, source: HoverStateChangeSource.Chart });
        }}
        onMouseEnter={() => clearActiveIndex()}
      >
        <defs>
          <linearGradient id="elevationGradient" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={theme.colors.primary}
              stopOpacity={theme.chart.gradientStartOpacity}
            />
            <stop
              offset="100%"
              stopColor={theme.colors.primaryMuted}
              stopOpacity={theme.chart.gradientEndOpacity}
            />
          </linearGradient>
        </defs>

        <CartesianGrid
          stroke={theme.chart.gridStroke}
          strokeDasharray={theme.chart.gridDasharray}
        />
        <RouteStrip
          route={route}
          maxDistance={maxDistance}
          belowHeight={SURFACE_STRIP_HEIGHT}
        />
        <SurfaceStrip route={route} maxDistance={maxDistance} />
        <XAxis
          dataKey="distance"
          type="number"
          domain={[0, maxDistance]}
          ticks={ticks}
          tick={<DistanceTick />}
          stroke={theme.chart.axisStroke}
        />
        <YAxis
          dataKey="elevation"
          tick={<ElevationTick />}
          domain={[minY, maxY]}
          ticks={tickVals}
          padding={{ top: 20, bottom: 20 }}
          stroke={theme.chart.axisStroke}
          width={theme.chart.yAxisWidth}
        />

        <Tooltip
          cursor={hover.frame ? false : {
            stroke: theme.chart.cursorStroke,
            strokeWidth: theme.chart.cursorStrokeWidth,
          }}
          content={
            <ElevationTooltip
              accent={theme.colors.accent}
              primary={theme.colors.primary}
              markers={markers}
              surfaces={route.surface}
              routes={route.routes}
            />
          }
        />

        <Line
          type="monotone"
          dataKey="elevation"
          stroke={theme.colors.primary}
          strokeWidth={theme.chart.lineStrokeWidth}
          // @ts-ignore
          dot={hover.frame ? false : (props) => {
            const { cx, cy, index } = props;
            const isActive = index === activeIndex;

            if (isActive && activePoint) {
              return <ElevationDot cx={cx} cy={cy} key={`dot-${cx}-${cy}`} />;
            }
          }}
          activeDot={hover.frame ? false : {
            r: theme.chart.activeDotRadius,
            fill: theme.dots.chartActive,
            strokeWidth: 0,
          }}
          fill="url(#elevationGradient)"
          isAnimationActive={false}
        />

        {markers.length > 0 &&
          markers.map((m, idx) => {
            const tooClose = isCloseCheck(markers[idx], markers[idx + 1]);
            return (
              <ReferenceDot
                key={`${m.distance}-${idx}`}
                x={m.distance}
                y={m.elevation}
                r={theme.chart.referenceDotRadius}
                shape={(props) => (
                  <MarkerShape
                    {...props}
                    name={tooClose ? undefined : m.name}
                    fill={theme.colors.accent}
                  />
                )}
              />
            );
          })}

        {hover.frame ? (
          <PlaybackCursor playback={playback} points={points} point={hover.frame.point} />
        ) : activePoint && (
          <ReferenceLine
            x={activePoint.distance}
            opacity={theme.chart.referenceLineOpacity}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
};
