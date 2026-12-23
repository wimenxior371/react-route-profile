import { useMemo } from "react";
import { useTheme } from "../../theme-provider";
import { buildMarkerIcon } from "../icons/buildMarkerIcon";
import "./index.css";

export function useWaypointStyle() {
  const { marker, map, colors } = useTheme();
  return useMemo(() => {
    const start = buildMarkerIcon(marker.outer, marker.startInner);
    const finish = buildMarkerIcon(marker.outer, marker.finishInner);
    const stop = buildMarkerIcon(marker.outer, marker.inner);
    return (first: boolean, last: boolean) => ({
      url: first ? start : last ? finish : stop,
      size: map.markerSize,
      zIndex: first || last ? 100 : 10,
      label: {
        className: "rrpMarkerLabel",
        fontSize: `${map.markerLabelFontSize}px`,
        fontWeight: map.markerLabelFontWeight,
        color: colors.accent,
      },
    });
  }, [marker, map, colors]);
}
