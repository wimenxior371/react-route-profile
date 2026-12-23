import { useImperativeHandle, useState, type Ref } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MapViewProps } from "react-native-maps";
import Svg, { Path } from "react-native-svg";
import { useI18n } from "../i18n";
import { nextHeading, rotationControls } from "../mapRotation";

type Props = {
  initialHeading: number;
  automatic: boolean;
  onToggleAutomatic: () => void;
  headingRef: Ref<(heading: number) => void>;
  onRotate: (heading: number) => void;
  insets: MapViewProps["mapPadding"];
  backgroundColor: string;
  color: string;
};

export function MapRotationControl({
  initialHeading, headingRef, onRotate, automatic, onToggleAutomatic, insets, backgroundColor, color,
}: Props) {
  const { routeMap } = useI18n();
  // Gesture updates only need to redraw the compass, not the map and profile.
  const [heading, setHeading] = useState(initialHeading);
  useImperativeHandle(headingRef, () => setHeading, []);
  return (
    <View style={[styles.controls, { backgroundColor, top: 62 + (insets?.top ?? 0), right: 10 + (insets?.right ?? 0) }]}>
      {rotationControls.map(({ label, step, path }) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={routeMap[label]}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => {
            const next = nextHeading(heading, step);
            setHeading(next);
            onRotate(next);
          }}>
          {path ? (
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d={path} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          ) : (
            <>
              <Svg width={22} height={22} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${-heading}deg` }] }}>
                <Path d="M12 1 18 13 12 11 6 13Z" fill="#fb5353" />
                <Path d="M12 23 18 13 12 11 6 13Z" fill={color} />
              </Svg>
              <Text style={[styles.north, { color }]}>N</Text>
            </>
          )}
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel={routeMap.autoHeading}
        accessibilityState={{ selected: automatic }} onPress={onToggleAutomatic}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <View style={[styles.auto, { borderColor: color }, automatic && styles.active]}>
          <Text style={[styles.letter, { color: automatic ? "#0f172a" : color }]}>A</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { position: "absolute", flexDirection: "row", borderRadius: 10 },
  button: { width: 44, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  auto: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  active: { backgroundColor: "#a3e635", borderColor: "#a3e635" },
  letter: { fontWeight: "600", fontSize: 14 },
  north: { fontSize: 12, fontWeight: "600" },
});
