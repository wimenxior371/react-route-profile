import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Svg, {
  Circle, Defs, G, Image, Line, Path, Pattern, Rect, Text as SvgText,
} from "react-native-svg";
import { useI18n } from "../i18n";
import { useTheme } from "../theme-provider";
import type { RouteConfig } from "../types";
import { markerBodyPath, markerCenterPath } from "../components/icons/markerPaths";
import type { ElevationPoint } from "../components/RouteMap/ElevationChart/types";
import {
  computeRoundedDomainAndTicks,
  getNearestSampleIndex, getTicksForDistance, isCloseCheck,
} from "../components/RouteMap/ElevationChart/utils";
import { useProfileCursor, type RoutePlayback } from "../useRoutePlayback";
import type { PreparedRoute } from "../prepareRoute";
import { clampSegment, formatSegmentLabel, getSegmentAtDistance } from "../profileSegments";
import { ROUTE_STRIP_HEIGHT, SURFACE_STRIP_HEIGHT, SURFACE_TEXTURES } from "../surfaceTextures";

const SCROLL_STOP_THRESHOLD = 10;
const SCROLL_LABEL_SPACING = 64;
const TAP_MOVEMENT_LIMIT = 8;

export type ChartSelection = (point: ElevationPoint, interaction: "tap" | "preview") => void;

type Props = {
  route: RouteConfig;
  prepared: PreparedRoute;
  selected?: ElevationPoint;
  playback: RoutePlayback;
  onSelect: ChartSelection;
  width: number;
  height: number;
  bottomInset: number;
  profileAccentColor?: string;
};

export function ElevationChart({
  route, prepared, selected, playback, onSelect, width, height, bottomInset, profileAccentColor,
}: Props) {
  const [surfaceTip, setSurfaceTip] = useState<string>();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  const userScrolling = useRef(false);
  const pressOrigin = useRef<{ x: number; y: number; moved: boolean; surface: boolean }>(null);
  const theme = useTheme();
  const { chart, colors, dots, marker, markerShape, tooltip } = theme;
  const messages = useI18n();
  const { points, markers, maxDistance: distance, elevationRange, waypoints } = prepared;
  const stopCount = waypoints.length;
  const [minY, maxY, heightTicks] = computeRoundedDomainAndTicks(elevationRange);
  const horizontalMargin = Math.max(14, chart.margin.right);
  const axisWidth = Math.max(38, chart.yAxisWidth);
  const scrollable = stopCount > SCROLL_STOP_THRESHOLD;
  const extraWidth = scrollable ? Math.min(0.6, 0.15 + (stopCount - SCROLL_STOP_THRESHOLD) * 0.025) : 0;
  const fixedAxisWidth = scrollable ? axisWidth : 0;
  const viewportWidth = width - fixedAxisWidth;
  const contentWidth = Math.round(width * (1 + extraWidth)) - fixedAxisWidth;
  const scrollRange = contentWidth - viewportWidth;
  const left = scrollable ? Math.max(4, chart.activeDotRadius) : axisWidth;
  const right = contentWidth - horizontalMargin;
  const top = chart.margin.top + 18;
  const axisY = height - bottomInset - 22;
  const surfaceStripY = axisY - (route.surface?.length ? SURFACE_STRIP_HEIGHT : 0);
  const routeStripY = surfaceStripY - (route.routes?.length ? ROUTE_STRIP_HEIGHT : 0);
  const stripGap = routeStripY < axisY
    ? Math.max(4, chart.activeDotRadius, chart.dotRadius, chart.lineStrokeWidth / 2)
    : 0;
  const plotBottom = routeStripY - stripGap;

  const plotWidth = right - left;
  const plotHeight = plotBottom - top;
  const xAt = (value: number) => left + plotWidth * (value / (distance || 1));
  const cursorPoint = selected ?? (scrollable ? points[0] : undefined);
  const cursorX = cursorPoint ? xAt(cursorPoint.distance) : undefined;

  const { subscribe, playing } = playback;
  useEffect(() => {
    if (!scrollable || !playing || !distance || scrollRange <= 0) return;
    return subscribe(frame => {
      if (userScrolling.current || !scrollView.current) return;
      const x = Math.round(scrollRange * frame.distance / distance);
      if (x === scrollOffset.current) return;
      scrollOffset.current = x;
      scrollView.current.scrollTo({ x, animated: false });
    });
  }, [scrollable, playing, distance, scrollRange, subscribe]);

  useEffect(() => {
    if (playing || !scrollable || viewportWidth <= 0 || cursorX === undefined || userScrolling.current || !scrollView.current) return;
    const offset = scrollOffset.current;
    if (cursorX >= offset && cursorX <= offset + viewportWidth) return;

    const x = Math.max(0, Math.min(scrollRange, cursorX - viewportWidth / 2));
    scrollView.current.scrollTo({ x, animated: false });
  }, [playing, cursorX, scrollRange, scrollable, viewportWidth]);

  const yAt = (value: number) => plotBottom - plotHeight * ((value - minY) / (maxY - minY || 1));
  // Distance and elevation updates should not rebuild the route, labels or textures.
  const graphics = useMemo(() => {
    if (viewportWidth <= 0 || right <= left || plotBottom <= top || !points.length) return null;
    const distanceStep = Math.max(2000, Math.ceil(distance / (Math.max(2, Math.floor(plotWidth / 50)) * 1000)) * 1000);
    const ticks = getTicksForDistance(distance, distanceStep).filter((value, index, values) =>
      index === 0 || value === distance || distance - value >= distanceStep / 2 || values.length === 2
    );
    const path = points.map((point, index) =>
      (index === 0 ? "M" : "L") + xAt(point.distance) + " " + yAt(point.elevation)
    ).join(" ");

    const labelSpacing = scrollable ? SCROLL_LABEL_SPACING * distance / plotWidth : undefined;

    const elevationAxis = (
      <>
        <Line x1={axisWidth - 0.5} x2={axisWidth - 0.5} y1={top} y2={axisY} stroke={chart.axisStroke} />
        {heightTicks.map((value) => (
          <SvgText key={value} x={axisWidth - 4} y={yAt(value) + 4} textAnchor="end"
            fill={chart.axisStroke} fontSize={chart.yTickFontSize}>{value + " m"}</SvgText>
        ))}
      </>
    );

    const plot = (
      <Svg width={contentWidth} height={height} pointerEvents="none">
        <Defs>
          {Object.entries(SURFACE_TEXTURES).map(([type, texture]) => (
            <Pattern key={type} id={"surface-" + type} patternUnits="userSpaceOnUse"
              width={texture.size.width} height={SURFACE_STRIP_HEIGHT} y={surfaceStripY}>
              <Image href={{ uri: texture.file }} width={texture.size.width}
                height={texture.size.height} y={SURFACE_STRIP_HEIGHT - texture.size.height} />
            </Pattern>
          ))}
        </Defs>
        {!scrollable && elevationAxis}
        {heightTicks.map((value) => (
          <Line key={value} x1={scrollable ? 0 : left} x2={right} y1={yAt(value)} y2={yAt(value)}
            stroke={chart.gridStroke} strokeDasharray={chart.gridDasharray} />
        ))}
        {ticks.map((value) => (
          <G key={value}>
            <Line x1={xAt(value)} x2={xAt(value)} y1={top} y2={plotBottom}
              stroke={chart.gridStroke} strokeDasharray={chart.gridDasharray} />
            <SvgText x={xAt(value)} y={axisY + 14} textAnchor={scrollable && value === 0 ? "start" : "middle"}
              fill={chart.axisStroke} fontSize={chart.xTickFontSize}>{Number((value / 1000).toFixed(1)) + " km"}</SvgText>
          </G>
        ))}
        <Line x1={scrollable ? 0 : left} x2={right} y1={axisY} y2={axisY} stroke={chart.axisStroke} />
        {route.surface?.map((surface) => {
          const [start, end] = clampSegment(surface.segment, distance);
          return end > start && (
            <Rect key={surface.type + ":" + start + ":" + end} x={xAt(start)} y={surfaceStripY}
              width={xAt(end) - xAt(start)} height={SURFACE_STRIP_HEIGHT} fill={"url(#surface-" + surface.type + ")"} />
          );
        })}
        {route.routes?.map((segment) => {
          const [start, end] = clampSegment(segment.segment, distance);
          return end > start && (
            <G key={segment.id + ":" + start + ":" + end}>
              <Rect x={xAt(start)} y={routeStripY} width={xAt(end) - xAt(start)} height={ROUTE_STRIP_HEIGHT} fill={segment.color} />
              <SvgText x={xAt((start + end) / 2)} y={routeStripY + 11} textAnchor="middle"
                fill="#000" fontSize={10} fontWeight="600">{segment.id}</SvgText>
            </G>
          );
        })}
        <Path d={path} fill="none" stroke={colors.primary} strokeWidth={chart.lineStrokeWidth} />
        {markers.map((waypoint, index) => {
          const x = xAt(waypoint.distance);
          const y = yAt(waypoint.elevation);
          const pinSize = Math.min(24, markerShape.size);
          return (
            <G key={waypoint.distance + ":" + waypoint.name}>
              <Circle cx={x} cy={y} r={chart.dotRadius} fill={dots.chart} />
              <G x={x - pinSize / 2} y={y - pinSize} scale={pinSize / 24}>
                <Path d={markerBodyPath} fill={marker.outer} />
                <Path d={markerCenterPath} fill={marker.inner} />
              </G>
              {waypoint.name && !isCloseCheck(waypoint, markers[index + 1], labelSpacing) && (
                <SvgText x={Math.min(right, x + 6)} y={Math.max(top, y - pinSize)}
                  textAnchor={x > right - 90 ? "end" : "start"}
                  fill={profileAccentColor ?? colors.accent} fontSize={markerShape.text.fontSize}>{waypoint.name}</SvgText>
              )}
            </G>
          );
        })}
      </Svg>
    );
    return { plot, elevationAxis };
  }, [theme, prepared, route.surface, route.routes, width, height, bottomInset, profileAccentColor]);
  if (!graphics) return null;

  function selectAtFraction(fraction: number, interaction: "tap" | "preview") {
    const index = getNearestSampleIndex(points, fraction * distance);
    if (index !== null && points[index] !== selected) onSelect(points[index], interaction);
  }

  function selectAt(event: GestureResponderEvent, interaction: "tap" | "preview") {
    selectAtFraction((event.nativeEvent.locationX - left) / plotWidth, interaction);
  }

  function isSurfacePress({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) {
    return Boolean(route.surface?.length)
      && locationY >= surfaceStripY && locationY <= axisY
      && locationX >= left && locationX <= right;
  }

  function beginPress(event: GestureResponderEvent) {
    const { pageX, pageY } = event.nativeEvent;
    setSurfaceTip(undefined);
    pressOrigin.current = { x: pageX, y: pageY, moved: false, surface: isSurfacePress(event) };
  }

  function moveSelection(event: GestureResponderEvent) {
    trackPress(event);
    // Wait for a drag before previewing. A tap gets a single flight on release.
    if (pressOrigin.current?.moved) selectAt(event, "preview");
  }

  function trackPress({ nativeEvent }: GestureResponderEvent) {
    const origin = pressOrigin.current;
    if (origin && Math.hypot(nativeEvent.pageX - origin.x, nativeEvent.pageY - origin.y) > TAP_MOVEMENT_LIMIT) {
      origin.moved = true;
    }
  }

  function selectOnPress(event: GestureResponderEvent) {
    // At a scroll boundary the scroll view can leave the press responder active.
    trackPress(event);
    if (pressOrigin.current && !pressOrigin.current.moved) {
      if (pressOrigin.current.surface) {
        const pressedDistance = (event.nativeEvent.locationX - left) * distance / plotWidth;
        const surface = isSurfacePress(event) ? getSegmentAtDistance(route.surface, pressedDistance) : undefined;
        setSurfaceTip(surface ? messages.surface[surface.type] + " " + formatSegmentLabel(surface.segment) : undefined);
      } else {
        selectAt(event, "tap");
      }
    }
    pressOrigin.current = null;
  }

  function trackScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    scrollOffset.current = Math.max(0, Math.min(scrollRange, nativeEvent.contentOffset.x));
    // At the two scroll limits, the cursor reaches the two edges of the plot.
    if (userScrolling.current && scrollRange > 0) {
      selectAtFraction(scrollOffset.current / scrollRange, "preview");
    }
  }

  function beginScrolling() {
    setSurfaceTip(undefined);
    userScrolling.current = true;
  }

  function endScrolling(event: NativeSyntheticEvent<NativeScrollEvent>) {
    trackScroll(event);
    userScrolling.current = false;
  }

  function adjustSelection({ nativeEvent }: AccessibilityActionEvent) {
    const index = selected ? points.indexOf(selected) : -1;
    const step = nativeEvent.actionName === "increment" ? 1 : -1;
    onSelect(points[Math.max(0, Math.min(points.length - 1, index + step))], "preview");
  }

  const selectionProps = {
    style: [StyleSheet.absoluteFill, { bottom: bottomInset }],
    accessible: true,
    accessibilityRole: "adjustable" as const,
    accessibilityLabel: messages.routeMap.scrollableRouteProfile,
    accessibilityValue: { min: 0, max: Math.round(distance), now: Math.round(selected?.distance ?? 0) },
    accessibilityActions: [{ name: "increment" }, { name: "decrement" }],
    onAccessibilityAction: adjustSelection,
  };
  const content = (
    <View style={{ width: contentWidth, height }}>
      {graphics.plot}
      {/* Keep the animated cursor from invalidating the textured chart on each frame. */}
      {cursorPoint && (
        <Svg width={contentWidth} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <ProfileCursor playback={playback} points={points} point={cursorPoint}
            xAt={xAt} yAt={yAt} top={top} bottom={plotBottom} />
        </Svg>
      )}
      {scrollable ? (
        <Pressable {...selectionProps} onPressIn={beginPress} onPressMove={trackPress} onPress={selectOnPress} />
      ) : (
        <View {...selectionProps} onStartShouldSetResponder={() => true}
          onResponderGrant={beginPress} onResponderMove={moveSelection}
          onResponderRelease={selectOnPress} onResponderTerminate={() => { pressOrigin.current = null; }} />
      )}
    </View>
  );

  const chartContent = scrollable ? (
    <View style={[styles.chartRow, { height }]}>
      <Svg width={axisWidth} height={height} pointerEvents="none">
        {graphics.elevationAxis}
      </Svg>
      <ScrollView ref={scrollView} horizontal bounces={false} overScrollMode="never" indicatorStyle="white"
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={32} onScroll={trackScroll}
        onScrollBeginDrag={beginScrolling} onScrollEndDrag={endScrolling}
        onMomentumScrollBegin={beginScrolling} onMomentumScrollEnd={endScrolling}>
        {content}
      </ScrollView>
    </View>
  ) : content;

  return (
    <View style={{ height }}>
      {chartContent}
      {surfaceTip && (
        <View pointerEvents="none" style={[styles.surfaceTip, { bottom: height - surfaceStripY + 6 }]}>
          <Text accessibilityLiveRegion="polite" style={[
            styles.surfaceTipText,
            profileAccentColor && { backgroundColor: tooltip.background, color: tooltip.textColor },
          ]}>{surfaceTip}</Text>
        </View>
      )}
    </View>
  );
}

function ProfileCursor({ playback, points, point, xAt, yAt, top, bottom }: {
  playback: RoutePlayback;
  points: readonly ElevationPoint[];
  point: ElevationPoint;
  xAt: (distance: number) => number;
  yAt: (elevation: number) => number;
  top: number;
  bottom: number;
}) {
  const { dots, chart } = useTheme();
  const { distance, elevation } = useProfileCursor(playback, points, point);
  const x = xAt(distance);
  return (
    <G>
      <Line x1={x} x2={x} y1={top} y2={bottom} stroke={chart.cursorStroke} strokeWidth={chart.cursorStrokeWidth} />
      <Circle cx={x} cy={yAt(elevation)}
        r={chart.activeDotRadius} fill={dots.chartActive} />
    </G>
  );
}

const styles = StyleSheet.create({
  chartRow: { flexDirection: "row" },
  surfaceTip: { position: "absolute", left: 8, right: 8, alignItems: "center" },
  surfaceTipText: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, overflow: "hidden",
    backgroundColor: "#020617", color: "#e2e8f0", fontWeight: "600", fontSize: 13, textAlign: "center",
  },
});
