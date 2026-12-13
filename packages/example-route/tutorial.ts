export const tutorial = {
  subtitle: "A React component to alternate map + route profile, similar to Trailforks, Outdooractive, Komoot, or Bikemap.",
  routeConfig: `const myRoute: RouteConfig = {
  id: "01",
  name: "Sample route",
  center: { lat: 48.9, lng: 20.5 },
  zoomHorizontal: 14,
  zoomVertical: 12,
  geoJson: myGeoJsonObject,
  surface: [{ segment: [0, 1000], type: SurfaceType.Asphalt }],
  routes: [{ id: "A12", color: "green", segment: [0, 1000] }],
};`,
  elevationCommand: `bunx --bun --package react-route-profile fetch-elevation --in path/to/route.geojson --out path/to/route.elevation.json --samples 200 --key $GOOGLE_MAPS_API_KEY`,
  geoJson: `const myGeoJsonObject = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { name: "Start", first: true }, geometry: { type: "Point", coordinates: [20.5, 48.9] } },
    { type: "Feature", properties: { name: "Finish", last: true }, geometry: { type: "Point", coordinates: [20.6, 48.95] } },
    { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[20.5, 48.9], [20.6, 48.95]] } },
  ]
};`,
};

export const nativeTutorial = {
  overview: "Show a route on Google Maps with an interactive elevation profile in a React Native app. Tap the map or drag along the profile to explore the route.",
  steps: [
    {
      title: "Install the package and native dependencies",
      description: "Run these commands in your Expo app. Import RouteMap and its types from react-route-profile/native.",
      examples: [`bun add react-route-profile
bunx expo install react-native-maps react-native-svg react-native-safe-area-context`],
    },
    {
      title: "Configure Google Maps for iOS and Android",
      description: "Enable Maps SDK for Android and Maps SDK for iOS in Google Cloud. Restrict the Android key to your app package and signing certificate’s SHA-1, and the iOS key to your bundle identifier. Set the keys in the build environment and add the react-native-maps plugin to your Expo config. Rebuild and reinstall your development client after changing the keys.",
      link: { label: "Expo Google Maps setup", href: "https://docs.expo.dev/versions/latest/sdk/map-view/#deploy-app-with-google-maps" },
      examples: [`// app.config.js
export default ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ["react-native-maps", {
      androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
    }],
  ],
});`],
    },
    {
      title: "Build a RouteConfig",
      description: "Use a GeoJSON FeatureCollection with a LineString for the route and optional Point features for waypoints. Coordinates are longitude, then latitude.",
      examples: [tutorial.geoJson, `import { SurfaceType, type RouteConfig } from "react-route-profile/native";

${tutorial.routeConfig}`],
    },
    {
      title: "Precompute elevation",
      description: "Enable the Elevation API for your CLI key. Use the output GeoJSON as the route’s geoJson value.",
      examples: [tutorial.elevationCommand],
    },
    {
      title: "Open the map from a button",
      description: "Mount RouteMap when the button is pressed. The map opens fullscreen by default. Use onClose to dismiss it and return to the intro screen.",
      examples: [`import { useState } from "react";
import { Button } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RouteMap, type RouteConfig } from "react-route-profile/native";

export function RouteScreen({ route }: { route: RouteConfig }) {
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <SafeAreaProvider>
      <Button title="Open route map" onPress={() => setMapOpen(true)} />
      {mapOpen && <RouteMap route={route} onClose={() => setMapOpen(false)} />}
    </SafeAreaProvider>
  );
}`],
    },
    {
      title: "Add a route picker and user location",
      description: "For multiple routes, pass routes and renderRoutePicker. Render picker content in the provided fullscreen modal. Use selectedRouteId to identify the active route, onSelectRoute to select one, and onDismiss to close the picker. Pass your app’s current coordinates as userLocation to show the location marker and enable the center button.",
      examples: [`<RouteMap
  routes={myRoutes}
  renderRoutePicker={({ routes, selectedRouteId, onSelectRoute, onDismiss }) => (
    <ScrollView>
      <Button title="Cancel" onPress={onDismiss} />
      {routes.map(({ id, name }) => (
        <Button
          key={id}
          title={id === selectedRouteId ? name + " (selected)" : name}
          onPress={() => onSelectRoute(id)}
        />
      ))}
    </ScrollView>
  )}
  userLocation={userLocation}
  onClose={() => setMapOpen(false)}
/>`],
    },
  ],
};
