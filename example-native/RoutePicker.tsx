import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { RoutePickerProps } from "react-route-profile/native";

export function PickerCloseButton({ onDismiss, label = "Cancel" }: { onDismiss: () => void; label?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onDismiss} style={styles.dismiss}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M6 6l12 12M18 6L6 18" stroke="#e2e8f0" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

export function RoutePicker({ routes, selectedRouteId, onSelectRoute, onDismiss }: RoutePickerProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Choose a route</Text>
        <PickerCloseButton onDismiss={onDismiss} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.routes}>
        {routes.map((route) => {
          const selected = route.id === selectedRouteId;
          return (
            <Pressable key={route.id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              accessibilityLabel={route.name} onPress={() => onSelectRoute(route.id)}
              style={({ pressed }) => [styles.route, selected && styles.selected, pressed && styles.pressed]}>
              <Text style={styles.routeId}>{route.id}</Text>
              <Text style={styles.routeName}>{route.name}</Text>
              {selected && <Text style={styles.selectedText}>Selected</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 10, paddingHorizontal: 10 },
  header: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  scroll: { flex: 1 },
  routes: { gap: 12, paddingTop: 8, paddingBottom: 10 },
  title: { color: "#e2e8f0", fontSize: 25, fontWeight: "600", flexShrink: 1 },
  dismiss: {
    width: 44, height: 44,
    borderRadius: 10, backgroundColor: "rgba(15, 23, 42, 0.85)",
    alignItems: "center", justifyContent: "center",
  },
  route: {
    minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
    backgroundColor: "#0f172a", borderColor: "#334155", borderWidth: 1, borderRadius: 10,
  },
  selected: { borderColor: "#84cc16" },
  pressed: { opacity: 0.75 },
  routeId: { color: "#94a3b8", fontSize: 14 },
  routeName: { color: "#e2e8f0", flex: 1, fontSize: 16 },
  selectedText: { color: "#bef264", fontSize: 13 },
});
