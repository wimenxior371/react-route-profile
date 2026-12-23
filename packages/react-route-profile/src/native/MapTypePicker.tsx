import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View, type ViewStyle, type TextStyle } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useI18n } from "../i18n";
import type { MapType, MapTypeControlProps } from "../mapTypes";

export interface OfflineMapOption {
  label: string;
  selected: boolean;
  /** Present a separate offline switch above the styles instead of a radio entry. */
  toggle?: boolean;
  onSelect: () => void;
}

export function OfflineModeSwitch({ option }: { option: OfflineMapOption }) {
  return (
    <View style={styles.switchRow}>
      <Text style={styles.body}>{option.label}</Text>
      <View style={styles.switchControl}>
        <Switch accessibilityLabel={option.label} value={option.selected}
          onValueChange={option.onSelect} trackColor={{ true: "#65a30d" }} />
      </View>
    </View>
  );
}

export function MapTypePicker({
  options: allOptions, current, select, excludedMapTypes, providerSwitch, offlineOption, compact,
  fullscreen = false, backgroundColor, textColor = "#e2e8f0",
}: MapTypeControlProps & {
  excludedMapTypes?: readonly MapType[];
  providerSwitch?: ReactNode;
  offlineOption?: OfflineMapOption;
  compact?: boolean;
  fullscreen?: boolean;
  backgroundColor?: ViewStyle["backgroundColor"];
  textColor?: TextStyle["color"];
}) {
  const [open, setOpen] = useState(false);
  const { routeMap } = useI18n();
  const options = excludedMapTypes?.length ? allOptions.filter(({ id }) => !excludedMapTypes.includes(id)) : allOptions;
  const savedChoice = offlineOption?.toggle ? undefined : offlineOption;
  if (!options.length && !savedChoice && !providerSwitch) return null;
  const label = savedChoice?.selected ? savedChoice.label : current?.label ?? routeMap.customMapType;
  const close = () => setOpen(false);
  const choices: (OfflineMapOption & { id: string })[] = options.map(({ id, label }) => ({
    id, label, selected: !savedChoice?.selected && current?.id === id, onSelect: () => select(id),
  }));
  if (savedChoice) {
    const firstFlat = options.findIndex((option) => !option.terrain);
    choices.splice(firstFlat < 0 ? choices.length : firstFlat, 0, { id: "offline", ...savedChoice });
  }
  const menu = open && (
    <View style={fullscreen ? styles.screen : styles.dialog} accessibilityViewIsModal>
      <View style={styles.dialogHeader}>
        <Text accessibilityRole="header" style={fullscreen ? styles.title : styles.heading}>{routeMap.chooseMapType}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={routeMap.cancel} onPress={close}
          style={fullscreen ? styles.dismiss : styles.cancel}>
          {fullscreen ? (
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke="#e2e8f0" strokeWidth={2} strokeLinecap="round" />
            </Svg>
          ) : <Text style={styles.subtitle}>{routeMap.cancel}</Text>}
        </Pressable>
      </View>
      {providerSwitch && <View style={styles.provider}>{providerSwitch}</View>}
      {offlineOption?.toggle && <OfflineModeSwitch option={offlineOption} />}
      <ScrollView accessibilityRole="radiogroup" contentContainerStyle={fullscreen && styles.list}>
        {choices.map((style) => (
          <Pressable key={style.id} accessibilityLabel={style.label} accessibilityRole="radio"
            accessibilityState={{ checked: style.selected }}
            onPress={() => { close(); style.onSelect(); }}
            style={[styles.option, fullscreen && styles.row, fullscreen && style.selected && styles.selected]}>
            <Text style={styles.body}>{style.label}</Text>
            {style.selected && <Text style={styles.check}>✓</Text>}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={routeMap.chooseMapType}
        accessibilityValue={{ text: label }} accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)} style={[compact ? styles.compact : styles.styleButton,
          backgroundColor != null && { backgroundColor }]}>
        {compact ? (
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d="M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5" stroke={textColor} strokeWidth={1.6} fill="none" />
          </Svg>
        ) : (
          <>
            <Text style={styles.subtitle}>{routeMap.chooseMapType}</Text>
            <Text style={styles.body}>{label}  ▾</Text>
          </>
        )}
      </Pressable>
      {open && (
        <Modal visible transparent={!fullscreen} presentationStyle={fullscreen ? "fullScreen" : "overFullScreen"}
          animationType={fullscreen ? "slide" : "fade"} onRequestClose={close}
          statusBarTranslucent={fullscreen} navigationBarTranslucent={fullscreen}
          supportedOrientations={["portrait", "portrait-upside-down", "landscape"]}>
          {fullscreen ? (
            <SafeAreaProvider style={styles.modal}>
              <SafeAreaView style={styles.modal}>{menu}</SafeAreaView>
            </SafeAreaProvider>
          ) : (
            <View style={styles.backdrop}>
              <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
              {menu}
            </View>
          )}
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, backgroundColor: "#020617" },
  screen: { flex: 1, paddingTop: 10, paddingHorizontal: 10 },
  title: { color: "#e2e8f0", fontSize: 25, fontWeight: "600", flexShrink: 1 },
  dismiss: { width: 44, height: 44, alignItems: "center", justifyContent: "center",
    borderRadius: 10, backgroundColor: "#0f172a" },
  provider: { paddingVertical: 8 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, gap: 12 },
  switchControl: { height: 44, alignItems: "center", justifyContent: "center" },
  list: { gap: 12, paddingTop: 8, paddingBottom: 10 },
  row: { minHeight: 56, padding: 12, gap: 12, borderWidth: 1, borderTopWidth: 1, borderColor: "#334155",
    borderRadius: 10, backgroundColor: "#0f172a" },
  selected: { borderColor: "#84cc16", borderTopColor: "#84cc16" },
  compact: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  heading: { color: "#7dd3fc", fontSize: 22, fontWeight: "600" },
  subtitle: { color: "#7dd3fc", fontSize: 16 },
  body: { color: "#e2e8f0", fontSize: 16, flexShrink: 1 },
  styleButton: { flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    flexWrap: "wrap", alignContent: "center", minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: "#1e293b" },
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  dialog: { width: "90%", maxWidth: 440, maxHeight: "80%", borderRadius: 18, padding: 16, backgroundColor: "#141e33" },
  dialogHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cancel: { minHeight: 44, justifyContent: "center" },
  option: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderTopColor: "#334155", borderTopWidth: StyleSheet.hairlineWidth },
  check: { color: "#84cc16", fontSize: 20 },
});
