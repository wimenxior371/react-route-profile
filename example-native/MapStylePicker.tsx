import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { GoogleMapType, RouteLineStyle, type MapTypePickerProps } from "react-route-profile/native";
import { OfflineMapManager, OfflineModeSwitch, type OfflineMapState } from "./OfflineMap";
import { PickerCloseButton } from "./RoutePicker";

export function MapStylePicker({ options, current, select, onDismiss, providerSwitch, offline, routeLineStyle, onLineStyleChange }: MapTypePickerProps & {
  providerSwitch: ReactNode;
  routeLineStyle: RouteLineStyle;
  onLineStyleChange: (style: RouteLineStyle) => void;
  offline?: OfflineMapState;
}) {
  const [managing, setManaging] = useState(false);
  const closeManager = () => setManaging(false);
  return (
    <Modal visible presentationStyle="fullScreen" onRequestClose={managing ? closeManager : onDismiss} animationType="slide"
      supportedOrientations={["portrait", "portrait-upside-down", "landscape"]} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaProvider style={styles.screen}>
        {managing && offline ? (
          <OfflineMapManager offline={offline} onDismiss={closeManager} />
        ) : (
          <SafeAreaView style={styles.screen}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Map style</Text>
              <PickerCloseButton onDismiss={onDismiss} />
            </View>
            <View style={styles.settings}>
              {providerSwitch}
              <View style={styles.settingRow}>
                <Text style={styles.label}>Surface textures</Text>
                <Switch accessibilityLabel="Surface textures" value={routeLineStyle === RouteLineStyle.Textured}
                  onValueChange={enabled => onLineStyleChange(enabled ? RouteLineStyle.Textured : RouteLineStyle.Solid)}
                  trackColor={{ false: "#475569", true: "#65a30d" }} />
              </View>
              {offline && (
                <View style={styles.settingRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Manage offline maps"
                    onPress={() => { offline.refresh(); setManaging(true); }} style={styles.manage}>
                    <Text style={styles.link}>Manage offline maps</Text>
                  </Pressable>
                  {offline.option && <OfflineModeSwitch option={offline.option} />}
                </View>
              )}
            </View>
            <ScrollView contentContainerStyle={styles.list} accessibilityRole="radiogroup">
              {options.filter(({ id }) => id !== GoogleMapType.None).map(({ id, label }) => {
                const checked = id === current?.id;
                return (
                  <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={label}
                    onPress={() => select(id)} style={[styles.row, checked && styles.selected]}>
                    <Text style={styles.label}>{label}</Text>
                    {checked && <Text style={styles.check}>✓</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </SafeAreaView>
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#020617" },
  header: { padding: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 25, color: "#e2e8f0", fontWeight: "600" },
  settingRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12 },
  manage: { minHeight: 48, justifyContent: "center" },
  link: { color: "#a3e635", fontSize: 16, fontWeight: "600" },
  settings: { paddingHorizontal: 10, gap: 8 },
  list: { padding: 10, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", minHeight: 56, borderWidth: 1, borderColor: "#334155",
    backgroundColor: "#0f172a", borderRadius: 10, padding: 12 },
  selected: { borderColor: "#84cc16" },
  label: { flex: 1, color: "#e2e8f0", fontSize: 16 },
  check: { color: "#84cc16", fontSize: 20 },
});
