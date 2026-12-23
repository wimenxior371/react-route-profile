import type { ExpoConfig } from "expo/config";

const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim();
if (token && !token.startsWith("pk.")) throw new Error("EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN must be a public Mapbox token.");

const config: ExpoConfig = {
  name: "React Route Profile RN Example",
  owner: "martinus33",
  extra: {
    eas: { projectId: "e3b99124-fa88-4d99-973f-84f7eabaa030" },
  },
  slug: "react-route-profile-example",
  scheme: "route-profile-example",
  version: "1.0.0",
  orientation: "default",
  icon: "./assets/icon.png",
  ios: { bundleIdentifier: "io.reactrouteprofile.example", supportsTablet: true },
  android: {
    package: "io.reactrouteprofile.example",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#0F172A",
    },
  },
  plugins: [
    "@rnmapbox/maps",
    [
      "react-native-maps",
      {
        iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY?.trim() || undefined,
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim() || undefined,
      },
    ],
  ],
};

export default config;
