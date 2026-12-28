import { useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  Tooltip,
  usePlotArea,
  useYAxisScale,
  XAxis,
  YAxis,
} from "recharts";
import styles from "../RouteMap.module.css";
import type { PreparedRoute } from "../../prepareRoute";
import { ROUTE_STRIP_HEIGHT } from "../../surfaceTextures";
import { useTheme } from "../../theme-provider";
import type { RouteConfig } from "../../types";
import { HoverStateChangeSource, useHover } from "../../components/RouteMap/HoverContext";
import { DistanceTick } from "../../components/RouteMap/ElevationChart/DistanceTick";
import { ElevationTick } from "../../components/RouteMap/ElevationChart/ElevationTick";
import { ElevationTooltip } from "../../components/RouteMap/ElevationChart/ElevationTooltip";
import { MarkerShape } from "../../components/RouteMap/ElevationChart/MarkerShape";
import { PlaybackCursor } from "../../components/RouteMap/ElevationChart/PlaybackCursor";
import { RouteStrip } from "../../components/RouteMap/ElevationChart/RouteStrip";
import { SURFACE_STRIP_HEIGHT, SurfaceStrip } from "./SurfaceStrip";
import type { ElevationPoint } from "../../components/RouteMap/ElevationChart/types";
import {
  computeRoundedDomainAndTicks,
  getTicksForDistance,
  isCloseCheck,
} from "../../components/RouteMap/ElevationChart/utils";

interface ElevationChartProps {
  route: RouteConfig;
  prepared: PreparedRoute;
  point?: ElevationPoint;
  compactDetails?: boolean;
  scrollable?: boolean;
  fixedAxis?: HTMLElement | null;
  tooltipHost?: HTMLElement | null;
}

export const ElevationChart = ({
  route, prepared, point, compactDetails = false, scrollable = false, fixedAxis, tooltipHost,
}: ElevationChartProps) => {
  const { hover, setHover, playback } = useHover();
  const theme = useTheme();
  const labelAccent = "var(--rrp-profile-accent, " + theme.colors.accent + ")";
  const labelDistance = "var(--rrp-profile-distance, " + theme.colors.primary + ")";
  const { points, markers, maxDistance, elevationRange } = prepared;
  const ticks = getTicksForDistance(maxDistance);
  const [minY, maxY, tickVals] = useMemo(
    () => computeRoundedDomainAndTicks(elevationRange, !!route.surface?.length),
    [elevationRange, route.surface?.length]
  );

  const gradientId = useId();
  const [overSurface, setOverSurface] = useState(false);
  const [surfaceTooltip, setSurfaceTooltip] = useState<{ label: string; selection: typeof hover }>();
  const surfaceLabel = surfaceTooltip?.selection === hover ? surfaceTooltip.label : undefined;
  const surfaceHeight = route.surface?.length ? SURFACE_STRIP_HEIGHT : 0;
  const routeHeight = route.routes?.length ? ROUTE_STRIP_HEIGHT : 0;
  const margin = scrollable ? { ...theme.chart.margin, left: 4 } : theme.chart.margin;

  function selectPoint(
    { activeIndex }: { activeIndex?: number | string | null },
    { target }: { target: EventTarget },
  ) {
    if (target instanceof window.Element && target.closest("[data-rrp-surface]")) return;
    if (surfaceTooltip) setSurfaceTooltip(undefined);
    const point = activeIndex == null ? undefined : points[Number(activeIndex)];
    if (!point || (hover.distance === point.distance && hover.source === HoverStateChangeSource.Chart)) return;
    setHover({ ...point, source: HoverStateChangeSource.Chart });
  }

  if (!points.length) {
    return null;
  }

  return (
    <div className={styles.rrpChartCanvas} style={{ touchAction: scrollable ? undefined : "pan-y pinch-zoom" }}>
      <ComposedChart
        responsive
        width="100%"
        height="100%"
        style={{ minWidth: 0, userSelect: "none" }}
        data={points}
        margin={margin}
        onMouseMove={selectPoint}
        onClick={selectPoint}
        onTouchMove={scrollable ? undefined : selectPoint}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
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
          belowHeight={surfaceHeight}
        />
        <SurfaceStrip route={route} maxDistance={maxDistance}
          onHover={setOverSurface} onSelect={(label) => setSurfaceTooltip({ label, selection: hover })} />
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
          padding={{ top: 20, bottom: Math.max(20, surfaceHeight + routeHeight + 4) }}
          stroke={theme.chart.axisStroke}
          width={theme.chart.yAxisWidth}
          hide={scrollable}
        />

        {!compactDetails && (
          <Tooltip cursor={false} active={overSurface || surfaceLabel ? false : undefined}
            content={
              <ElevationTooltip accent={labelAccent} primary={labelDistance}
                markers={markers} surfaces={route.surface} routes={route.routes} />
            } />
        )}

        <Line
          type="monotone"
          dataKey="elevation"
          stroke={theme.colors.primary}
          strokeWidth={theme.chart.lineStrokeWidth}
          dot={false}
          activeDot={false}
          fill={"url(#" + gradientId + ")"}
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
                    fill={labelAccent}
                  />
                )}
              />
            );
          })}

        {hover.frame ? (
          <PlaybackCursor playback={playback} points={points} point={hover.frame.point} />
        ) : point && (
          <>
            <ReferenceLine x={point.distance} stroke={theme.chart.cursorStroke}
              strokeWidth={theme.chart.cursorStrokeWidth} opacity={theme.chart.referenceLineOpacity}
              pointerEvents="none" />
            <ReferenceDot x={point.distance} y={point.elevation} r={theme.chart.activeDotRadius}
              fill={hover.source === HoverStateChangeSource.Map ? theme.dots.chart : theme.dots.chartActive}
              stroke="none" pointerEvents="none" />
          </>
        )}
        {fixedAxis && <FixedElevationAxis container={fixedAxis} ticks={tickVals} />}
      </ComposedChart>
      {surfaceLabel && tooltipHost && createPortal(
        <div role="status" className={styles.rrpSurfaceTooltip}
          style={{ background: theme.tooltip.background, color: theme.tooltip.textColor }}>
          {surfaceLabel}
        </div>,
        tooltipHost,
      )}
    </div>
  );
};

function FixedElevationAxis({ container, ticks }: { container: HTMLElement; ticks: number[] }) {
  const { chart } = useTheme();
  const plot = usePlotArea();
  const scale = useYAxisScale();
  if (!plot || !scale) return null;

  return createPortal(
    <svg width="100%" height="100%" aria-hidden="true">
      <line x1={chart.yAxisWidth - 1} x2={chart.yAxisWidth - 1} y1={plot.y}
        y2={plot.y + plot.height} stroke={chart.axisStroke} />
      {ticks.map((value) => (
        <ElevationTick key={value} x={chart.yAxisWidth - 5} y={scale(value)} payload={{ value }} />
      ))}
    </svg>,
    container,
  );
}
