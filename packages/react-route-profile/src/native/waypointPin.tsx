import { StyleSheet, Text, View, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { markerBodyPath, markerCenterPath } from "../components/icons/markerPaths";
import type { PreparedRoute } from "../prepareRoute";
import type { Theme } from "../theme";

export function waypointPin(waypoint: PreparedRoute["waypoints"][number], theme: Theme) {
  const size = theme.map.markerSize;
  const fontSize = theme.map.markerLabelFontSize;
  const labelHeight = waypoint.name ? Math.ceil(fontSize * 1.45) : 0;
  const inner = waypoint.first ? theme.marker.startInner
    : waypoint.last ? theme.marker.finishInner : theme.marker.inner;
  return {
    anchor: { x: 0.5, y: (labelHeight + size * 0.88) / (labelHeight + size) },
    content: (
      <View style={styles.waypoint}>
        {waypoint.name && (
          <Text numberOfLines={1} style={[styles.waypointName, {
            maxWidth: fontSize * 12,
            lineHeight: labelHeight,
            color: theme.colors.accent,
            fontSize,
            fontWeight: theme.map.markerLabelFontWeight as TextStyle["fontWeight"],
          }]}>{waypoint.name}</Text>
        )}
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={markerBodyPath} stroke="#14191f" strokeWidth={2} fill={theme.marker.outer} />
          <Path d={markerCenterPath} stroke="#14191f" strokeWidth={2} fill={inner} />
        </Svg>
      </View>
    ),
  };
}

const styles = StyleSheet.create({
  waypoint: { alignItems: "center" },
  waypointName: {
    backgroundColor: "rgba(0, 0, 0, 0.4)", borderRadius: 10, paddingHorizontal: 5,
    overflow: "hidden", includeFontPadding: false,
  },
});
