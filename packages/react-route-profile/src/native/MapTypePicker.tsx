import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import type { MapTypeControlProps } from "../mapTypes";

export interface MapTypePickerProps extends MapTypeControlProps {
  onDismiss: () => void;
}

// The default list stays inside the map. A host can replace it with its own screen.
export function MapTypeMenu({ options, current, select, top, right, backgroundColor, color }: MapTypeControlProps & {
  top: number; right: number; backgroundColor: string; color: string;
}) {
  return (
    <ScrollView accessibilityRole="radiogroup" style={[styles.menu, { top, right, backgroundColor }]}
      contentContainerStyle={styles.list}>
      {options.map(({ id, label }) => (
        <Pressable key={id} accessibilityLabel={label} accessibilityRole="radio"
          accessibilityState={{ checked: current?.id === id }} onPress={() => select(id)} style={styles.row}>
          <Text style={[styles.label, { color }]}>{label}</Text>
          {current?.id === id && <Text style={styles.check}>✓</Text>}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  menu: { position: "absolute", maxHeight: "55%", maxWidth: "90%", borderRadius: 12 },
  list: { paddingHorizontal: 12 },
  row: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  label: { flexGrow: 1, fontSize: 16 },
  check: { color: "#65a30d", fontSize: 20 },
});
