export const tutorial = {
  subtitle: "An interactive elevation profile for routes on Mapbox or Google Maps.",
  webMapbox: `import { MapboxMapType, RouteMap } from "react-route-profile";
import "react-route-profile/index.css";
import "mapbox-gl/dist/mapbox-gl.css";

const provider = {
  type: "mapbox" as const,
  accessToken: import.meta.env.VITE_MAPBOX_ACCESS_TOKEN,
  load: () => import("mapbox-gl"),
};

<RouteMap provider={provider} route={myRoute} showMapTypeControl
  excludedMapTypes={[MapboxMapType.Navigation, MapboxMapType.Dark]} />`,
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
  overview: "Use Mapbox, Google Maps or both. The example only offers configured providers. With both available it starts in Mapbox 3D Outdoors. Switch providers on the home screen or in Map style. Tap the map or profile to fly to a point, or drag the profile to follow the route. In 3D, enable A to turn the camera as you fly. Use the chevron next to the profile fullscreen button to hide or restore the chart.",
  steps: [
    {
      title: "Install the package and native dependencies",
      description: "Both providers use these shared dependencies. Follow the setup steps for the providers you want. Mapbox works without a Google Maps key, and Google Maps works without a Mapbox token.",
      examples: [`bun add react-route-profile
bunx expo install react-native-maps react-native-svg react-native-safe-area-context`],
    },
    {
      title: "Enable Mapbox",
      description: "Install @rnmapbox/maps and add it to your Expo plugins. Rebuild the development client. Set EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN to a public native token without URL restrictions. The map opens in 3D Outdoors. Use Map style to change the provider or style. Select Manage offline maps in Map style to download or remove styles for Slovak Paradise. You can also open Offline maps from the home screen.",
      examples: [`import Mapbox from "@rnmapbox/maps";
import { MapboxMapType, RouteMap, type MapboxProvider } from "react-route-profile/native";

const provider: MapboxProvider = {
  type: "mapbox",
  accessToken: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN!,
  sdk: Mapbox,
};

<RouteMap route={myRoute} showMapTypeControl provider={provider} />`],
    },
    {
      title: "Explore 3D terrain",
      description: "Choose 3D Outdoors for shaded slopes or 3D Satellite Streets for imagery. Both use 1.5× terrain height and include elevation tiles when downloaded. Use the arrows to turn 30° at a time. Tap N to restore north-up without changing zoom or tilt. Toggle A to face the next 1.5 km as you move along the route. Turning manually switches A off. The route profile keeps its original elevations.",
      examples: [`// For satellite imagery, use MapboxMapType.SatelliteStreets3D.
<RouteMap route={myRoute} mapType={MapboxMapType.Outdoors3D} provider={provider} />`],
    },
    {
      title: "Download one Mapbox style",
      description: "Call the helper from your iOS or Android app before opening the map. Each download covers one preset, bounding box and zoom range. The optional mapType defaults to 3D Outdoors. The download manager estimates pack sizes from previous measurements. Use onProgress to display the actual percentage, bytes and resource counts while the map downloads. Repeated calls reuse saved packs or join active transfers.",
      examples: [`import {
  downloadMapboxOfflineRegion,
  type MapboxOfflineRegion,
} from "react-route-profile/native";

const region: MapboxOfflineRegion = {
  bounds: { west: 20.2, south: 48.75, east: 20.69, north: 49.06 },
  minZoom: 0,
  maxZoom: 14,
  mapType: MapboxMapType.Outdoors3D,
};

async function saveTripMap(provider: MapboxProvider, region: MapboxOfflineRegion) {
  const { name, bytes, reused } = await downloadMapboxOfflineRegion(provider, region, {
    onProgress(percent, details) {
      console.log(percent, details.bytes, details.completedResourceCount, details.requiredResourceCount);
    },
  });
  console.log(reused ? "Already saved" : "Downloaded", name, bytes);
}

void saveTripMap(provider, region).catch(console.error);`, `// After the download completes
<RouteMap route={myRoute} mapType={region.mapType}
  provider={{ ...provider, offlineRegion: region }} />`],
    },
    {
      title: "Download several styles for one area",
      description: "The third argument selects which presets to save for the bounds and zooms above. The batch downloads each distinct style in sequence. Progress gives each style equal weight. If a download fails, retry the batch to skip completed styles.",
      examples: [`import { downloadMapboxOfflineRegions, getDownloadedMapboxRegions } from "react-route-profile/native";

async function saveStyles() {
  await downloadMapboxOfflineRegions(provider, region, [
    MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D,
  ], {
    onProgress(overall, details) {
      console.log(overall, details.mapType, details.percentage, details.bytes);
    },
  });
  return getDownloadedMapboxRegions(provider, region);
}`],
    },
    {
      title: "Switch between saved and online styles",
      description: "Store completed maps in app state. Refresh the list on launch and after downloads or removals. A nonempty offlineRegions list limits the camera and picker to saved maps. It keeps the current style when available, then tries 3D Outdoors and other saved presets in picker order. An empty list or undefined restores online choices. The switch leaves network access unchanged.",
      examples: [`// Look up saved maps without starting a download.
const saved = await getDownloadedMapboxRegions(provider, region);`, `function TripMap({ offline, saved }: {
  offline: boolean;
  saved: Awaited<ReturnType<typeof getDownloadedMapboxRegions>>;
}) {
  return <RouteMap route={myRoute} showMapTypeControl
    provider={{ ...provider, offlineRegions: offline ? saved : undefined }}
    excludedMapTypes={[MapboxMapType.Navigation, MapboxMapType.Dark]} />;
}`],
    },
    {
      title: "Supply a map style picker",
      description: "The default style list opens inside the map. Use renderMapTypePicker for your own modal. It receives the filtered options, current selection, select and onDismiss. The example adds provider and offline controls in MapStylePicker.tsx.",
      examples: [`<RouteMap route={route} provider={provider} showMapTypeControl
  renderMapTypePicker={(props) => <MyStylePicker {...props} />} />`],
    },
    {
      title: "Hide styles in the picker",
      description: "Use excludedMapTypes with the active provider’s enum. This filters online and saved choices without deleting packs or changing which styles download. An excluded selection falls back to the first visible preset. Hiding every option removes the picker. For a separate menu, filter mapboxMapTypes or googleMapTypes as well.",
      examples: [`import { mapboxMapTypes, GoogleMapType } from "react-route-profile/native";

// Offer only the two terrain styles.
const visible: MapboxMapType[] = [MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D];
const hidden = mapboxMapTypes.map(({ id }) => id).filter(id => !visible.includes(id));

<RouteMap route={myRoute} provider={provider} showMapTypeControl excludedMapTypes={hidden} />`,
        `// For Google Maps, hide Hybrid and the route-only option.
<RouteMap route={myRoute} provider="google" showMapTypeControl
  excludedMapTypes={[GoogleMapType.Hybrid, GoogleMapType.None]} />`],
    },
    {
      title: "Remove a saved style",
      description: "In the example, open Offline maps and tap Manage. In your app, delete the completed pack by name and refresh the list passed to offlineRegions.",
      examples: [`async function removeStyle(mapType: MapboxMapType) {
  const saved = await getDownloadedMapboxRegions(provider, region);
  const pack = saved.find(item => item.mapType === mapType);
  if (pack) await provider.sdk.offlineManager.deletePack(pack.name);
  return getDownloadedMapboxRegions(provider, region);
}`],
    },
    {
      title: "Configure Google Maps for iOS and Android",
      description: "For Google Maps, enable the Maps SDK for each platform you build. Set GOOGLE_MAPS_IOS_API_KEY for iOS or GOOGLE_MAPS_ANDROID_API_KEY for Android. Restrict the Android key to your app package and signing certificate’s SHA-1, and the iOS key to your bundle identifier. Set the keys in the build environment and add the react-native-maps plugin to your Expo config. Rebuild and reinstall your development client after changing the keys.",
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
      title: "Choose a route line",
      description: "Google Maps defaults to solid blue. Mapbox defaults to surface textures. Open Map style and toggle Surface textures for either provider. Set route.surface ranges in meters to show surface changes. Mapbox uses bundled textures and Google Maps uses vector strokes. Switching the line keeps the profile and saved maps intact.",
      examples: [`import { RouteLineStyle, RouteMap } from "react-route-profile/native";

<RouteMap route={myRoute} provider={provider}
  routeLineStyle={showTextures ? RouteLineStyle.Textured : RouteLineStyle.Solid} />`],
    },
    {
      title: "Build a RouteConfig",
      description: "Use a GeoJSON FeatureCollection with a LineString for the route and optional Point features for waypoints. Coordinates are longitude, then latitude.",
      examples: [tutorial.geoJson, `import { SurfaceType, type RouteConfig } from "react-route-profile/native";

${tutorial.routeConfig}`],
    },
    {
      title: "Precompute elevation",
      description: "If elevation is already in your GeoJSON, skip this optional Google Elevation API step. Otherwise, enable the Elevation API for your CLI key. Use the output GeoJSON as the route’s geoJson value.",
      examples: [tutorial.elevationCommand],
    },
    {
      title: "Open the map from a button",
      description: "Mount RouteMap when the button is pressed. Pass React Native’s Modal as OverlayComponent to open above the app. Use onClose to dismiss it and return to the intro screen.",
      examples: [`import { useState } from "react";
import { Button, Modal } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RouteMap, type RouteConfig } from "react-route-profile/native";

export function RouteScreen({ route }: { route: RouteConfig }) {
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <SafeAreaProvider>
      <Button title="Open route map" onPress={() => setMapOpen(true)} />
      {mapOpen && <RouteMap OverlayComponent={Modal} route={route} onClose={() => setMapOpen(false)} />}
    </SafeAreaProvider>
  );
}`],
    },
    {
      title: "Add a route picker and user location",
      description: "For multiple routes, pass routes and renderRoutePicker. Your app chooses a fullscreen host with OverlayComponent. Use selectedRouteId to identify the active route, onSelectRoute to select one, and onDismiss to close the picker. Pass your app’s current coordinates as userLocation to show the location marker and enable the center button.",
      examples: [`<RouteMap
  OverlayComponent={Modal}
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
