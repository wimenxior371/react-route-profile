import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useI18n } from "../i18n";
import { playbackButtons, type RoutePlayback } from "../useRoutePlayback";

export function PlaybackControls({ playback, color }: { playback: RoutePlayback; color: string }) {
  const { routeMap } = useI18n();
  if (!playback.available) return null;
  const buttons = playbackButtons(playback, routeMap);
  const speed = playback.speed;

  return (
    <View style={styles.controls}>
      {buttons.map(({ label, action, icon, primary }, index) => (
        <Pressable key={index} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ disabled: !action }} disabled={!action} onPress={action}
          accessibilityValue={!icon ? { text: speed + "×" } : undefined}
          style={({ pressed }) => [styles.button, !action && styles.disabled, pressed && styles.pressed]}>
          {icon ? (
            <View style={primary && styles.play}>
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path d={icon} fill={primary ? "#0f172a" : color} />
              </Svg>
            </View>
          ) : (
            <View style={[styles.speed, { borderColor: color }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.speedLabel, { color }]}>{speed}×</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: "row", alignItems: "center" },
  button: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  play: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#a3e635", alignItems: "center", justifyContent: "center" },
  speed: { width: 40, height: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 8 },
  speedLabel: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
});
