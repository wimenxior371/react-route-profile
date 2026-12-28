import { useState } from "react";
import { PlaybackControls } from "./PlaybackControls";
import { ProfileCollapseButton } from "./ProfileCollapseButton";
import {
  MdFullscreen,
  MdFullscreenExit,
  MdKeyboardDoubleArrowLeft,
  MdKeyboardDoubleArrowRight,
  MdPanToolAlt,
} from "react-icons/md";
import { useI18n } from "../../i18n";
import type { PreparedRoute } from "../../prepareRoute";
import type { RouteConfig } from "../../types";
import { ElevationChart } from "./ElevationChart";
import styles from "./RouteMap.module.css";

type RouteMapChartLayerProps = {
  route: RouteConfig;
  prepared: PreparedRoute;
  isChartExpanded: boolean;
  isScrollableChartExpanded: boolean;
  onToggleChartExpanded: () => void;
};

export const RouteMapChartLayer = ({
  route,
  prepared,
  isChartExpanded,
  isScrollableChartExpanded,
  onToggleChartExpanded,
}: RouteMapChartLayerProps) => {
  const { routeMap } = useI18n();
  const [minimized, setMinimized] = useState(false);
  const collapsed = minimized && !isChartExpanded;

  return (
    <div
      className={[
        styles.rrpChartLayer,
        collapsed ? styles.rrpCollapsed : "",
        isChartExpanded ? styles.rrpChartLayerExpanded : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.rrpToolbar}>
        <div className={styles.rrpToolbarSide}>
          <PlaybackControls />
          {collapsed && <span>{routeMap.profileTitle}</span>}
        </div>
        {isScrollableChartExpanded ? (
          <div className={styles.rrpScrollHint} aria-hidden="true">
            <MdKeyboardDoubleArrowLeft className={styles.rrpScrollHintIcon} />
            <MdPanToolAlt className={styles.rrpScrollHintHand} />
            <span className={styles.rrpScrollHintText}>{routeMap.scrollToExplore}</span>
            <MdKeyboardDoubleArrowRight className={styles.rrpScrollHintIcon} />
          </div>
        ) : isChartExpanded ? (
          <div className={styles.rrpToolbarCenter} />
        ) : (
          <ProfileCollapseButton collapsed={collapsed} className={styles.rrpIconButton}
            onToggle={() => setMinimized((value) => !value)} />
        )}
        <button
          type="button"
          className={styles.rrpIconButton}
          onClick={onToggleChartExpanded}
          title={
            isChartExpanded
              ? routeMap.minimizeRouteProfile
              : routeMap.expandRouteProfile
          }
        >
          {isChartExpanded ? (
            <MdFullscreenExit className={styles.rrpIcon} />
          ) : (
            <MdFullscreen className={styles.rrpIcon} />
          )}
        </button>
      </div>
      {!collapsed && (
        <div
          className={[
            styles.rrpChartBody,
            isScrollableChartExpanded ? styles.rrpChartBodyScrollable : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {isScrollableChartExpanded ? (
            <div className={styles.rrpChartScrollViewport}>
              <div className={styles.rrpChartScrollContent}>
                <div className={styles.rrpChartCanvas}>
                  <ElevationChart route={route} prepared={prepared} />
                </div>
              </div>
            </div>
          ) : (
            <ElevationChart route={route} prepared={prepared} />
          )}
        </div>
      )}
    </div>
  );
};
