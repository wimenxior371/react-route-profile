import { requireOptionalNativeModule } from "expo";
import { availableProviders, exampleRoutes, nativeTutorial, sampleLocation, tutorial } from "@rrp/example-route";
import { useState } from "react";
import { Image, Modal, NativeModules, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  GoogleMapType, googleMapTypes, MapboxMapType, RouteLineStyle, RouteMap,
  type MapType, type MapboxProvider,
} from "react-route-profile/native";
import { version } from "../packages/react-route-profile/package.json";
import { hasGoogleMaps } from "./googleConfig";
import { OfflineMap, useOfflineMap } from "./OfflineMap";
import { MapStylePicker } from "./MapStylePicker";
import { RoutePicker } from "./RoutePicker";

const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim();

const mapbox: MapboxProvider | undefined = token && NativeModules.RNMBXModule
  ? { type: "mapbox", accessToken: token, sdk: require("@rnmapbox/maps").default }
  : undefined;

const embedded = requireOptionalNativeModule<{ manifest?: unknown }>("ExponentConstants");
const providers = availableProviders(!!mapbox, hasGoogleMaps(embedded?.manifest, Platform.OS));
const INTRO_PADDING = 24;
const routePreview = require("./assets/route-preview.jpg");
const landscapeRoutePreview = require("./assets/route-preview-landscape.jpg");

export default function App() {
  const [useMapbox, setUseMapbox] = useState(Boolean(mapbox));
  const [stylesOpen, setStylesOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapboxStyle, setMapboxStyle] = useState(MapboxMapType.Outdoors3D);
  const [googleType, setGoogleType] = useState<GoogleMapType>(GoogleMapType.Satellite);
  const offline = useOfflineMap(mapbox, mapboxStyle);
  const provider = useMapbox && mapbox
    ? { ...mapbox, offlineRegions: offline.enabled ? offline.saved : undefined }
    : "google";
  const [lineStyles, setLineStyles] = useState({ google: RouteLineStyle.Solid, mapbox: RouteLineStyle.Textured });
  const providerKey = useMapbox ? "mapbox" : "google";
  const routeLineStyle = lineStyles[providerKey];
  function onLineStyleChange(style: RouteLineStyle) {
    setLineStyles(previous => ({ ...previous, [providerKey]: style }));
  }
  const mapType = useMapbox ? offline.current.id : googleType;
  function onMapTypeChange(type: MapType) {
    if (useMapbox) setMapboxStyle(type as MapboxMapType);
    else setGoogleType(type as GoogleMapType);
  }
  const lineControl = { routeLineStyle, onLineStyleChange };
  const options = useMapbox ? offline.options : googleMapTypes;
  const providerSwitch = providers.length === 2 ? (
    <View style={styles.providers} accessibilityRole="radiogroup" accessibilityLabel="Map provider">
      {providers.map(({ id, label }) => {
        const selected = useMapbox === (id === "mapbox");
        return <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          onPress={() => setUseMapbox(id === "mapbox")} style={[styles.provider, selected && styles.selected]}>
          <Text style={[styles.body, selected && styles.buttonText]}>{label}</Text>
        </Pressable>;
      })}
    </View>
  ) : null;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              react-route-profile{" "}<Text style={styles.version}>{version}</Text>
            </Text>
            <Text style={styles.subtitle}>{tutorial.subtitle}</Text>
            {providers.length ? (
              <>
                {providerSwitch ?? <Text style={styles.body}>{providers[0].label}</Text>}
                <Pressable accessibilityRole="button" accessibilityLabel="Map style" onPress={() => setStylesOpen(true)}
                  style={{ backgroundColor: "#1e293b", padding: 14, borderRadius: 12 }}>
                  <Text style={styles.body}>Map style · {options.find(({ id }) => id === mapType)?.label}  ▾</Text>
                </Pressable>
                {stylesOpen && <MapStylePicker {...lineControl} options={options} providerSwitch={providerSwitch} offline={useMapbox ? offline : undefined}
                  current={options.find(({ id }) => id === mapType)} onDismiss={() => setStylesOpen(false)}
                  select={(id) => { onMapTypeChange(id); setStylesOpen(false); }} />}
                {useMapbox && <OfflineMap offline={offline} />}
                <MapPreview onPress={() => setMapOpen(true)} />
              </>
            ) : (
              <Text style={styles.subtitle}>
                Set EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN in a Mapbox-enabled client or build with the Google Maps key for this platform.
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>Overview</Text>
            <Text style={styles.body}>{nativeTutorial.overview}</Text>
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>Setup &amp; usage</Text>

            {nativeTutorial.steps.map(({ title, description, examples }, index) => (
              <View key={title} style={styles.manualStep}>
                <Text accessibilityRole="header" style={styles.step}>{index + 1}. {title}</Text>
                <Text style={styles.body}>{description}</Text>
                {examples.map((example) => <CodeBlock key={example}>{example}</CodeBlock>)}
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>API</Text>
            <Text style={styles.body}>
              Pass one RouteConfig as route or a list as routes. Use mapType, theme, or lang to customize the map
              and profile. Pass userLocation to show the location marker and center button.
              This example starts at a sample location on route 01.
            </Text>
            <Text style={styles.body}>
              Use downloadMapboxOfflineRegion for one style or downloadMapboxOfflineRegions for several.
              Track progress with onProgress. Pass the results of getDownloadedMapboxRegions(provider, area)
              to provider.offlineRegions. Use excludedMapTypes to hide styles without removing downloads.
            </Text>
          </View>
        </ScrollView>
        {mapOpen && (
          <RouteMap OverlayComponent={Modal} provider={provider} mapType={mapType} routeLineStyle={routeLineStyle} showMapTypeControl onMapTypeChange={onMapTypeChange}
            renderMapTypePicker={(props) => <MapStylePicker {...props} {...lineControl} providerSwitch={providerSwitch} offline={useMapbox ? offline : undefined} />}
            routes={exampleRoutes} userLocation={sampleLocation}
            renderRoutePicker={(props) => <RoutePicker {...props} />}
            onClose={() => setMapOpen(false)} style={styles.map} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function MapPreview({ onPress }: { onPress: () => void }) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const { top } = useSafeAreaInsets();
  const [offset, setOffset] = useState(80);
  const minimumPreviewHeight = isLandscape ? 200 : 128;
  const previewHeight = Math.max(minimumPreviewHeight, Math.round(height / 2 - top - INTRO_PADDING - offset));

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open route map"
      onPress={onPress} onLayout={({ nativeEvent }) => setOffset(nativeEvent.layout.y)}
      style={[styles.preview, { height: previewHeight }]}>
      {({ pressed }) => (
        <>
          <Image source={isLandscape ? landscapeRoutePreview : routePreview} resizeMode="cover" style={styles.previewImage} />
          <View style={[styles.button, pressed && styles.buttonPressed]}>
            <Text style={styles.buttonText}>Open route map</Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

function CodeBlock({ children }: { children: string }) {
  return (
    <ScrollView horizontal style={styles.codeBlock} contentContainerStyle={styles.codeContent}>
      <Text selectable style={styles.code}>{children}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1224" },
  content: { width: "100%", maxWidth: 780, alignSelf: "center", padding: INTRO_PADDING, gap: 28 },
  header: { gap: 10, paddingBottom: 22 },
  title: { color: "#e2e8f0", fontSize: 28, fontWeight: "600" },
  version: { color: "#84cc16", fontSize: 21, fontWeight: "400" },
  subtitle: { color: "#7dd3fc", fontSize: 16 },
  button: { maxWidth: "90%", minHeight: 48, justifyContent: "center",
    paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, backgroundColor: "#84cc16" },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: "#0b1224", fontSize: 16, fontWeight: "700" },
  providers: { flexDirection: "row", padding: 4, backgroundColor: "#1e293b", borderRadius: 12 },
  provider: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  selected: { backgroundColor: "#84cc16" },
  preview: {
    width: "100%", alignItems: "center", justifyContent: "center",
    overflow: "hidden", borderRadius: 20, backgroundColor: "#141e33",
  },
  previewImage: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  section: { gap: 10 },
  heading: { color: "#7dd3fc", fontSize: 22, fontWeight: "600" },
  manualStep: { gap: 10 },
  step: { color: "#e2e8f0", fontSize: 17, fontWeight: "600", marginTop: 8 },
  body: { color: "#e2e8f0", fontSize: 16 },
  codeBlock: { borderRadius: 10, borderWidth: 1, borderColor: "#334155", backgroundColor: "#141e33" },
  codeContent: { padding: 12 },
  code: { color: "#e0f2fe", fontFamily: "monospace", fontSize: 13 },
  map: { ...StyleSheet.absoluteFill, minHeight: 0 },
});
