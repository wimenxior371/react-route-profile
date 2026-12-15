import { StyleSheet, Text, View } from "react-native";
import type { ElevationPoint, Marker } from "../components/RouteMap/ElevationChart/types";
import { useI18n } from "../i18n";
import { getProfileDetails } from "../profileDetails";
import { useTheme } from "../theme-provider";
import type { RouteConfig } from "../types";

export function ProfileDetails({ route, selected, markers, compact, profileAccentColor, profileHeaderAccentColor }: {
  route: RouteConfig;
  selected: ElevationPoint;
  markers: readonly Marker[];
  compact?: boolean;
  profileAccentColor?: string;
  profileHeaderAccentColor?: string;
}) {
  const { colors, tooltip } = useTheme();
  const messages = useI18n();
  const { distance, elevationLabel, elevation, surface, segment, waypoint } =
    getProfileDetails(selected, route, markers, messages);
  const elevationText = elevationLabel + ": " + elevation;
  const surfaceLabel = surface && surface.name + " " + surface.range;
  const routeLabel = segment && segment.id + " " + segment.range;
  const textColor = { color: tooltip.textColor };
  const distanceColor = { color: colors.primary, fontWeight: "600" as const };
  const waypointColor = { color: (compact ? profileHeaderAccentColor : undefined) ?? profileAccentColor ?? colors.accent };
  const background = { backgroundColor: tooltip.background, borderRadius: tooltip.borderRadius };

  if (compact) {
    const segments = [surfaceLabel, routeLabel].filter(Boolean).join(" · ");

    return (
      <View pointerEvents="none" style={styles.compact}>
        <Text numberOfLines={1} style={[styles.measurements, textColor]}>
          <Text style={distanceColor}>{distance}</Text>{" · "}{elevationText}
          {waypoint && <Text style={waypointColor}>{" · "}{waypoint}</Text>}
        </Text>
        {segments !== "" && (
          <Text numberOfLines={2} style={[styles.segments, textColor]}>{segments}</Text>
        )}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[styles.floating, background]}>
      <Text style={distanceColor}>{distance}</Text>
      <Text style={textColor}>{elevationText}</Text>
      {surfaceLabel && <Text style={textColor}>{surfaceLabel}</Text>}
      {routeLabel && <Text style={textColor}>{routeLabel}</Text>}
      {waypoint && <Text style={waypointColor}>{waypoint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { flex: 1, minWidth: 0, alignSelf: "stretch", justifyContent: "center", paddingHorizontal: 6, paddingVertical: 2 },
  measurements: { fontSize: 12, lineHeight: 14 },
  segments: { fontSize: 10, lineHeight: 12 },
  floating: { position: "absolute", top: 0, right: 4, paddingHorizontal: 6, paddingVertical: 4 },
});
