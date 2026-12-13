import { useEffect, useRef, type ComponentRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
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
import type { PreparedRoute } from "../prepareRoute";
import { clampSegment } from "../profileSegments";
import { ROUTE_STRIP_HEIGHT, SURFACE_STRIP_HEIGHT, SURFACE_TEXTURES } from "../surfaceTextures";

const SCROLL_STOP_THRESHOLD = 10;
const SCROLL_LABEL_SPACING = 64;
const TAP_MOVEMENT_LIMIT = 8;

type Props = {
  route: RouteConfig;
  prepared: PreparedRoute;
  selected?: ElevationPoint;
  onSelect: (point: ElevationPoint) => void;
  width: number;
  height: number;
  bottomInset: number;
};

export function ElevationChart({ route, prepared, selected, onSelect, width, height, bottomInset }: Props) {
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  const userScrolling = useRef(false);
  const pressOrigin = useRef<{ x: number; y: number; moved: boolean }>(null);
  const { chart, colors, dots, marker, markerShape } = useTheme();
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

  useEffect(() => {
    if (!scrollable || viewportWidth <= 0 || cursorX === undefined || userScrolling.current || !scrollView.current) return;
    const offset = scrollOffset.current;
    if (cursorX >= offset && cursorX <= offset + viewportWidth) return;

    const x = Math.max(0, Math.min(scrollRange, cursorX - viewportWidth / 2));
    scrollView.current.scrollTo({ x, animated: false });
  }, [cursorX, scrollRange, scrollable, viewportWidth]);

  if (viewportWidth <= 0 || right <= left || plotBottom <= top || !points.length) return null;

  const yAt = (value: number) => plotBottom - plotHeight * ((value - minY) / (maxY - minY || 1));
  const distanceStep = Math.max(2000, Math.ceil(distance / (Math.max(2, Math.floor(plotWidth / 50)) * 1000)) * 1000);
  const ticks = getTicksForDistance(distance, distanceStep).filter((value, index, values) =>
    index === 0 || value === distance || distance - value >= distanceStep / 2 || values.length === 2
  );
  const path = points.map((point, index) =>
    (index === 0 ? "M" : "L") + xAt(point.distance) + " " + yAt(point.elevation)
  ).join(" ");

  function selectAtFraction(fraction: number) {
    const index = getNearestSampleIndex(points, fraction * distance);
    if (index !== null && points[index] !== selected) onSelect(points[index]);
  }

  function selectAt(event: GestureResponderEvent) {
    selectAtFraction((event.nativeEvent.locationX - left) / plotWidth);
  }

  function beginPress({ nativeEvent }: GestureResponderEvent) {
    pressOrigin.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, moved: false };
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
    if (!pressOrigin.current?.moved) selectAt(event);
    pressOrigin.current = null;
  }

  function trackScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    scrollOffset.current = Math.max(0, Math.min(scrollRange, nativeEvent.contentOffset.x));
    // At the two scroll limits, the cursor reaches the two edges of the plot.
    if (userScrolling.current && scrollRange > 0) {
      selectAtFraction(scrollOffset.current / scrollRange);
    }
  }

  function beginScrolling() {
    userScrolling.current = true;
  }

  function endScrolling(event: NativeSyntheticEvent<NativeScrollEvent>) {
    trackScroll(event);
    userScrolling.current = false;
  }

  function adjustSelection({ nativeEvent }: AccessibilityActionEvent) {
    const index = selected ? points.indexOf(selected) : -1;
    const step = nativeEvent.actionName === "increment" ? 1 : -1;
    onSelect(points[Math.max(0, Math.min(points.length - 1, index + step))]);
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

  const content = (
    <View style={{ width: contentWidth, height }}>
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
                  fill={colors.accent} fontSize={markerShape.text.fontSize}>{waypoint.name}</SvgText>
              )}
            </G>
          );
        })}
        {cursorPoint && (
          <G>
            <Line x1={cursorX} x2={cursorX} y1={top} y2={plotBottom}
              stroke={chart.cursorStroke} strokeWidth={chart.cursorStrokeWidth} />
            <Circle cx={cursorX} cy={yAt(cursorPoint.elevation)}
              r={chart.activeDotRadius} fill={dots.chartActive} />
          </G>
        )}
      </Svg>
      {scrollable ? (
        <Pressable {...selectionProps} onPressIn={beginPress} onPressMove={trackPress} onPress={selectOnPress} />
      ) : (
        <View {...selectionProps} onStartShouldSetResponder={() => true}
          onResponderGrant={selectAt} onResponderMove={selectAt} />
      )}
    </View>
  );

  return scrollable ? (
    <View style={[styles.chartRow, { height }]}>
      <Svg width={axisWidth} height={height} pointerEvents="none">
        {elevationAxis}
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
}

const styles = StyleSheet.create({
  chartRow: { flexDirection: "row" },
});
