import { useEffect, useRef, useState } from "react";
import { PlaybackControls } from "../components/RouteMap/PlaybackControls";
import { ProfileCollapseButton } from "../components/RouteMap/ProfileCollapseButton";
import { MdFullscreen } from "react-icons/md";
import { useI18n } from "../i18n";
import type { PreparedRoute } from "../prepareRoute";
import { getProfileDetails } from "../profileDetails";
import { useTheme } from "../theme-provider";
import type { RouteConfig } from "../types";
import { ElevationChart } from "./ElevationChart";
import { getNearestSampleIndex } from "../components/RouteMap/ElevationChart/utils";
import { getHoveredPoint } from "./getHoveredPoint";
import { HoverStateChangeSource, useHover } from "../components/RouteMap/HoverContext";
import { RouteCloseButton } from "./RouteMapControls";
import styles from "./RouteMap.module.css";

const SCROLL_STOP_THRESHOLD = 10;

export const RouteMapChartLayer = ({
  route, prepared, portrait, isChartExpanded, onToggleChartExpanded,
}: {
  route: RouteConfig;
  prepared: PreparedRoute;
  portrait: boolean;
  isChartExpanded: boolean;
  onToggleChartExpanded: () => void;
}) => {
  const messages = useI18n();
  const [minimized, setMinimized] = useState(false);
  const collapsed = minimized && !isChartExpanded;
  const { chart, colors, tooltip } = useTheme();
  const { hover, setHover, playback: { subscribe, playing } } = useHover();
  const [tooltipHost, setTooltipHost] = useState<HTMLDivElement | null>(null);
  const [fixedAxis, setFixedAxis] = useState<HTMLDivElement | null>(null);
  const scrollViewport = useRef<HTMLDivElement>(null);
  const programmaticScroll = useRef<number | null>(null);
  const { points, markers, maxDistance, waypoints } = prepared;
  const scrollable = portrait && waypoints.length >= SCROLL_STOP_THRESHOLD && maxDistance > 0;
  const extraWidth = Math.min(0.6, 0.15 + (waypoints.length - SCROLL_STOP_THRESHOLD) * 0.025);
  const point = getHoveredPoint(points, hover) ?? (scrollable ? points[0] : undefined);
  const details = portrait && point && getProfileDetails(point, route, markers, messages);

  const mapDistance = hover.source !== HoverStateChangeSource.Chart ? point?.distance : undefined;

  useEffect(() => {
    const viewport = scrollViewport.current;
    if (!playing || !scrollable || !viewport) return;
    const range = viewport.scrollWidth - viewport.clientWidth;
    return subscribe(frame => {
      const x = Math.round(range * frame.distance / maxDistance);
      if (x === programmaticScroll.current) return;
      viewport.scrollLeft = x;
      programmaticScroll.current = viewport.scrollLeft;
    });
  }, [subscribe, playing, scrollable, maxDistance, isChartExpanded, collapsed]);

  useEffect(() => {
    const viewport = scrollViewport.current;
    if (playing || !viewport || mapDistance === undefined) return;
    const { scrollWidth, scrollLeft, clientWidth } = viewport;
    const x = 4 + (scrollWidth - 4 - chart.margin.right) * mapDistance / maxDistance;
    if (x >= scrollLeft && x < scrollLeft + clientWidth) return;
    viewport.scrollLeft = x - clientWidth / 2;
    programmaticScroll.current = viewport.scrollLeft;
  }, [playing, chart.margin.right, mapDistance, maxDistance, isChartExpanded, collapsed]);

  function selectScrolledPoint(viewport: HTMLDivElement) {
    const offset = programmaticScroll.current;
    programmaticScroll.current = null;
    if (offset !== null && Math.abs(offset - viewport.scrollLeft) < 1) return;
    const range = viewport.scrollWidth - viewport.clientWidth;
    if (range <= 0) return;
    const distance = Math.max(0, Math.min(1, viewport.scrollLeft / range)) * maxDistance;
    const index = getNearestSampleIndex(points, distance);
    const next = index === null ? undefined : points[index];
    if (!next || hover.distance === next.distance) return;
    setHover({ ...next, source: HoverStateChangeSource.Chart });
  }

  return (
    <div className={[styles.rrpChartLayer, collapsed && styles.rrpCollapsed, isChartExpanded && styles.rrpChartLayerExpanded].filter(Boolean).join(" ")}>
      <div className={styles.rrpToolbar}>
        <PlaybackControls />
        <div className={styles.rrpProfileDetails} style={{ color: tooltip.textColor }}>
          {collapsed && !details && messages.routeMap.profileTitle}
          {details && (
            <>
              <div className={styles.rrpProfileMeasurements}>
                <strong style={{ color: "var(--rrp-profile-distance, " + colors.primary + ")" }}>{details.distance}</strong>
                {" · "}{details.elevationLabel}{": "}{details.elevation}
                {details.waypoint && <span style={{ color: "var(--rrp-profile-accent, " + colors.accent + ")" }}>{" · "}{details.waypoint}</span>}
              </div>
              {(details.surface || details.segment) && (
                <div className={styles.rrpProfileSegments}>
                  {[details.surface && details.surface.name + " " + details.surface.range,
                    details.segment && details.segment.id + " " + details.segment.range].filter(Boolean).join(" · ")}
                </div>
              )}
            </>
          )}
        </div>
        {!isChartExpanded && (
          <ProfileCollapseButton collapsed={collapsed} className={styles.rrpIconButton}
            onToggle={() => setMinimized((value) => !value)} />
        )}
        {isChartExpanded ? (
          <RouteCloseButton label={messages.routeMap.minimizeRouteProfile} onClose={onToggleChartExpanded} />
        ) : (
          <button type="button" className={styles.rrpIconButton} onClick={onToggleChartExpanded}
            title={messages.routeMap.expandRouteProfile}>
            <MdFullscreen className={styles.rrpIcon} aria-hidden />
          </button>
        )}
      </div>
      {scrollable && isChartExpanded && (
        <div className={styles.rrpScrollHint} aria-hidden="true">{messages.routeMap.scrollToExplore}</div>
      )}
      {!collapsed && (
        <div ref={setTooltipHost} className={styles.rrpChartBody}>
          {scrollable ? (
            <>
              <div ref={setFixedAxis} className={styles.rrpFixedAxis} style={{ width: chart.yAxisWidth }} aria-hidden="true" />
              <div ref={scrollViewport} className={styles.rrpChartScrollViewport} tabIndex={0} role="region"
                aria-label={messages.routeMap.scrollableRouteProfile} onScroll={(event) => selectScrolledPoint(event.currentTarget)}>
                <div className={styles.rrpChartScrollContent} style={{ width: (1 + extraWidth) * 100 + "%" }}>
                  <ElevationChart route={route} prepared={prepared} point={point} compactDetails scrollable fixedAxis={fixedAxis} tooltipHost={tooltipHost} />
                </div>
              </div>
            </>
          ) : (
            <ElevationChart route={route} prepared={prepared} point={point} compactDetails={portrait} tooltipHost={tooltipHost} />
          )}
        </div>
      )}
    </div>
  );
};
