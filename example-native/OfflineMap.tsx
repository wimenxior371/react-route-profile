import { useEffect, useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  downloadMapboxOfflineRegion, getDownloadedMapboxRegions, mapboxOfflinePackOptions,
  type MapboxOfflineArea, type MapboxOfflineProgress, type MapboxProvider,
} from "react-route-profile/native/offline";
import { MapboxMapType, nativeMapboxMapTypes as mapboxMapTypes } from "react-route-profile/map-types";
import { PickerCloseButton } from "./RoutePicker";

export const offlineRegion: MapboxOfflineArea = {
  bounds: { west: 20.2, south: 48.75, east: 20.69, north: 49.06 },
  minZoom: 0,
  maxZoom: 14,
};

// Sample measurements for Slovak Paradise only. The native bridge does not
// estimate bytes before download. Keep the sample tied to its exact pack key.
const estimates = new Map<string, number>();
for (const mapType of [
  MapboxMapType.Outdoors3D, MapboxMapType.Outdoors, MapboxMapType.Streets, MapboxMapType.Light, MapboxMapType.Dark,
]) {
  const { name } = mapboxOfflinePackOptions({
    bounds: { west: 20.2, south: 48.75, east: 20.69, north: 49.06 }, minZoom: 0, maxZoom: 14, mapType,
  });
  estimates.set(name, mapType === MapboxMapType.Outdoors3D ? 325_100_000 : 107_600_000);
}

export function estimatedSize(mapType: MapboxMapType, area: MapboxOfflineArea) {
  const bytes = estimates.get(mapboxOfflinePackOptions({ ...area, mapType }).name);
  return bytes ? "Est. " + Math.round(bytes / 1_000_000) + " MB" : "Size unknown";
}

type Saved = Awaited<ReturnType<typeof getDownloadedMapboxRegions>>[number];
const title = (id: MapboxMapType) => mapboxMapTypes.find((style) => style.id === id)!.label;
const size = (bytes: number) => (bytes / 1_000_000).toFixed(1) + " MB";

export function useOfflineMap(provider: MapboxProvider | undefined, selected: MapboxMapType) {
  const [preferOffline, setPreferOffline] = useState(true);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState<MapboxOfflineProgress>();
  const [busy, setBusy] = useState<MapboxMapType>();
  const pending = useRef(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => { if (!pending.current) setRevision((n) => n + 1); };

  useEffect(() => {
    if (!provider) return;
    let active = true;
    setChecking(true);
    void getDownloadedMapboxRegions(provider, offlineRegion).then((regions) => {
      if (!active || pending.current) return;
      setError(undefined);
      for (const region of regions) if (region.bytes) estimates.set(region.name, region.bytes);
      setSaved(regions);
    }).catch(() => {
      if (active) setError("Could not check saved maps. Try again from Downloads.");
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [provider, revision]);

  async function download(mapType: (typeof mapboxMapTypes)[number]["id"]) {
    if (!provider || checking || pending.current || saved.some((item) => item.mapType === mapType)) return;
    pending.current = true;
    setBusy(mapType);
    setError(undefined);
    try {
      const result = await downloadMapboxOfflineRegion(provider, { ...offlineRegion, mapType }, {
        onProgress(_, details) {
          // Android may emit one event per resource. Render at most once per percentage point.
          setProgress((last) => last?.percentage === details.percentage ? last : details);
        },
      });
      if (result.bytes) estimates.set(result.name, result.bytes);
      setSaved((previous) => [...previous, { ...offlineRegion, mapType, name: result.name, bytes: result.bytes }]);
    } catch {
      setError("Could not save " + title(mapType) + ". Check connectivity and storage, then try again.");
    } finally {
      pending.current = false;
      setProgress(undefined);
      setBusy(undefined);
    }
  }

  async function remove(region: Saved) {
    if (!provider || checking || pending.current) return;
    pending.current = true;
    setBusy(region.mapType);
    setError(undefined);
    try {
      await provider.sdk.offlineManager.deletePack(region.name);
      setSaved((previous) => previous.filter((item) => item.name !== region.name));
    } catch {
      setError("Could not remove " + title(region.mapType) + ".");
    } finally {
      pending.current = false;
      setBusy(undefined);
    }
  }

  const enabled = preferOffline && saved.length > 0;
  const options = enabled ? mapboxMapTypes.filter(({ id }) => saved.some((item) => item.mapType === id)) : mapboxMapTypes;
  const current = options.find(({ id }) => id === selected) ?? options[0];
  const option = saved.length ? {
    label: "Offline mode", selected: enabled, toggle: true, onSelect: () => setPreferOffline(!enabled),
  } : undefined;
  return { enabled, option, options, current, saved, checking, progress, busy, error, download, remove, refresh };
}

function Progress({ details }: { details: MapboxOfflineProgress }) {
  const { percentage, bytes, completedResourceCount, requiredResourceCount } = details;
  return (
    <View style={styles.description} accessibilityRole="progressbar" accessibilityLabel={title(details.mapType)}
      accessibilityValue={{ min: 0, max: 100, now: percentage }}>
      <Text style={styles.detail}>{percentage}% · {size(bytes)}
        {!!requiredResourceCount && completedResourceCount != null && " · " + completedResourceCount + "/" + requiredResourceCount + " resources"}
      </Text>
      <View style={styles.track}><View style={[styles.fill, { width: `${percentage}%` }]} /></View>
    </View>
  );
}

export type OfflineMapState = ReturnType<typeof useOfflineMap>;

type OfflineMapOption = { label: string; selected: boolean; onSelect: () => void };

export function OfflineModeSwitch({ option }: { option: OfflineMapOption }) {
  return (
    <View style={styles.switchRow}>
      <Text style={styles.switchLabel}>{option.label}</Text>
      <Switch style={styles.switchControl} accessibilityLabel={option.label} value={option.selected} onValueChange={option.onSelect}
        trackColor={{ true: "#65a30d" }} />
    </View>
  );
}

export function OfflineMap({ offline }: { offline: OfflineMapState }) {
  const [open, setOpen] = useState(false);
  const { option, saved, checking, progress, error } = offline;
  const close = () => setOpen(false);
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <View style={styles.description}>
          <Text style={styles.title}>Offline maps</Text>
          <Text style={styles.detail}>{checking ? "Checking device…" : "Slovak Paradise · " + saved.length + " saved"}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => { offline.refresh(); setOpen(true); }} style={styles.action}>
          <Text style={styles.link}>{saved.length ? "Manage" : "Downloads"}</Text>
        </Pressable>
      </View>
      {option && <OfflineModeSwitch option={option} />}
      {progress && !open && <><Text style={styles.title}>{title(progress.mapType)}</Text><Progress details={progress} /></>}
      {error && !open && <Text style={styles.error}>{error}</Text>}
      {open && (
        <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={close}
          supportedOrientations={["portrait", "portrait-upside-down", "landscape"]}>
          <SafeAreaProvider style={styles.screen}>
            <OfflineMapManager offline={offline} onDismiss={close} />
          </SafeAreaProvider>
        </Modal>
      )}
    </View>
  );
}

export function OfflineMapManager({ offline, onDismiss }: { offline: OfflineMapState; onDismiss: () => void }) {
  const { saved, checking, progress, busy, error, download, remove } = offline;
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.description}>
          <Text accessibilityRole="header" style={styles.heading}>Offline maps</Text>
          <Text style={styles.detail}>Slovak Paradise · Zoom {offlineRegion.minZoom}–{offlineRegion.maxZoom}</Text>
        </View>
        <PickerCloseButton label="Close offline maps" onDismiss={onDismiss} />
      </View>
      <Text style={[styles.detail, styles.notice]}>Estimated pack sizes use past downloads. Maps can share tiles.</Text>
      {error && <Text accessibilityRole="alert" style={[styles.error, styles.notice]}>{error}</Text>}
      <ScrollView contentContainerStyle={styles.list}>
        {mapboxMapTypes.map(({ id, label }) => {
          const region = saved.find((item) => item.mapType === id);
          const active = busy === id;
          return (
            <View key={id} style={styles.panel}>
              <View style={styles.row}>
                <View style={styles.description}>
                  <Text style={styles.title}>{label}</Text>
                  {!active && <Text style={styles.detail}>
                    {region ? "Saved · " + size(region.bytes) : estimatedSize(id, offlineRegion)}
                  </Text>}
                </View>
                {active ? <Text style={styles.detail}>{region ? "Removing…" : "Saving…"}</Text> : (
                  <Pressable accessibilityRole="button" disabled={checking || !!busy}
                    accessibilityLabel={(region ? "Remove " : "Download ") + label}
                    onPress={() => region
                      ? Alert.alert("Remove " + label + "?", "Other saved maps will stay on the device.", [
                        { text: "Cancel", style: "cancel" },
                        { text: "Remove", style: "destructive", onPress: () => remove(region) },
                      ])
                      : download(id)}
                    style={[styles.action, (checking || !!busy) && styles.disabled]}>
                    <Text style={region ? styles.error : styles.link}>{region ? "Remove" : "Download"}</Text>
                  </Pressable>
                )}
              </View>
              {active && progress && <Progress details={progress} />}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 48 },
  switchControl: { alignSelf: "center" },
  switchLabel: { color: "#e2e8f0", fontSize: 16, flexShrink: 1 },
  screen: { flex: 1, backgroundColor: "#0b1224" },
  heading: { color: "#e2e8f0", fontSize: 24, fontWeight: "700" },
  header: { flexDirection: "row", alignItems: "center", padding: 10, gap: 10 },
  list: { paddingHorizontal: 10, paddingBottom: 16, gap: 10 },
  error: { color: "#fda4af", fontSize: 15 },
  notice: { marginHorizontal: 16, marginBottom: 12 },
  track: { height: 5, backgroundColor: "#475569", borderRadius: 4, marginVertical: 4 },
  fill: { height: 5, backgroundColor: "#a3e635", borderRadius: 4 },
  disabled: { opacity: 0.4 },
  panel: { backgroundColor: "#1e293b", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  description: { flex: 1, gap: 3 },
  title: { color: "#e2e8f0", fontSize: 16, fontWeight: "600" },
  detail: { color: "#bac8da", fontSize: 14 },
  action: { minHeight: 44, justifyContent: "center" },
  link: { color: "#a3e635", fontSize: 16, fontWeight: "600" },
});
