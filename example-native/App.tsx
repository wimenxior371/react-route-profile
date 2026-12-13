import { exampleRoutes, nativeTutorial, tutorial } from "@rrp/example-route";
import { useState } from "react";
import { Image, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { RouteMap } from "react-route-profile/native";
import { version } from "../packages/react-route-profile/package.json";
import { RoutePicker } from "./RoutePicker";

const INTRO_PADDING = 24;
const routePreview = require("./assets/route-preview.jpg");
const landscapeRoutePreview = require("./assets/route-preview-landscape.jpg");
const sampleLocation = { latitude: 48.93426, longitude: 20.520014 };

export default function App() {
  const [mapOpen, setMapOpen] = useState(false);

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
            <MapPreview onPress={() => setMapOpen(true)} />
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
          </View>
        </ScrollView>
        {mapOpen && (
          <RouteMap routes={exampleRoutes} userLocation={sampleLocation} renderRoutePicker={(props) => <RoutePicker {...props} />}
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
