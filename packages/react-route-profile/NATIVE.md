# React Native and Expo

`react-route-profile/native` supports Mapbox and Google Maps on iOS and Android. Both use the same elevation chart, profile gestures, route picker, theme, and fullscreen controls.

Configure either provider independently or use both. The example enables Mapbox when `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` and the native Mapbox module are present. It detects the Google Maps key for the current platform in the installed client’s Expo config. A key for one platform never enables Google Maps on the other. With both providers, the example opens in Mapbox and offers a switch on the home screen and in the style picker. With neither configured, setup instructions remain available.

## Route line styles

Open **Map style → Surface textures** in the example to change the line for the selected provider. Without `routeLineStyle`, Google Maps draws a solid blue line and Mapbox draws a textured route. To switch at runtime, pass the current choice to `RouteMap`.

```tsx
import { RouteLineStyle, RouteMap } from "react-route-profile/native";

<RouteMap route={route} provider={provider}
  routeLineStyle={showTextures ? RouteLineStyle.Textured : RouteLineStyle.Solid} />
```

In textured mode, supply `route.surface` ranges in meters. Google Maps uses vector strokes for each surface. Mapbox uses the bundled profile textures. Both show a white centerline on asphalt. See [route line styles](README.md#route-line-styles) for the fallback when a range is missing. Changing the line preserves the profile and works with existing offline regions.

## Install native dependencies

These are the shared native dependencies for either provider. Installing `react-native-maps` does not require a Google key for a Mapbox-only app.

```sh
bun add react-route-profile
bunx expo install react-native-maps react-native-svg react-native-safe-area-context
```

Import components and types from `react-route-profile/native`. The root entry point is for the web. If a native app imports it, the library throws an error that identifies the native entry point.

## Configure Mapbox

Keep the base dependencies above. Install `@rnmapbox/maps` 10.3.19, add `"@rnmapbox/maps"` to Expo's plugins and rebuild your development client. Create a public native `pk.` token with `styles:read` and `fonts:read`. The example shares it across iOS and Android. Leave allowed URLs empty for native SDKs. Never pass a secret token to the app.

```tsx
import Mapbox from "@rnmapbox/maps";
import { MapboxMapType, RouteMap, type MapboxProvider } from "react-route-profile/native";

const provider: MapboxProvider = {
  type: "mapbox",
  accessToken: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN!,
  sdk: Mapbox,
};

<RouteMap provider={provider} route={route} showMapTypeControl excludedMapTypes={[MapboxMapType.Dark]} />;
```

Mapbox defaults to **3D Outdoors**. Set `provider.styleURL` to use a custom style. Use `excludedMapTypes` with the active provider’s enum to hide presets. The native SDK sets the token for the whole app. Use the same token across simultaneous native maps.

Use `showMapTypeControl` alone for a layers button that remembers the selection per provider. For a controlled picker, pass `mapType` and `onMapTypeChange` as in the [switching example](README.md#switching-map-styles), importing from `react-route-profile/native`. The selected preset takes precedence over `styleURL`.

Use `theme.colors.primaryMuted` to customize the solid line or textured outline. Override the Outdoors and 3D Outdoors line with `theme={{ map: { outdoorsRouteColor: "#7c3aed" } }}` without affecting other styles or downloading the region again.

### Level camera flights over 3D terrain

The native example uses a small patch for `@rnmapbox/maps@10.3.19`. On a tap in either 3D style, the patch temporarily switches Mapbox to sea-level altitude mode. This keeps the camera from following every ridge and valley. Terrain stays visible. The original altitude mode returns when the animation ends or is cancelled. Dragging the profile, manual map gestures, 2D maps and Google Maps keep their usual behavior.

The workspace already registers the patch. Run `bun install` at the workspace root and **rebuild the native development client** for each platform. A JavaScript refresh alone cannot update the native camera bridge.

For an app outside this workspace, pin `@rnmapbox/maps` to `10.3.19`. Copy `patches/@rnmapbox%2Fmaps@10.3.19.patch` from the installed `react-route-profile` package into your app’s root `patches/` directory. Merge this entry into the root `package.json`, run `bun install` and rebuild the app.

```json
{
  "patchedDependencies": {
    "@rnmapbox/maps@10.3.19": "patches/@rnmapbox%2Fmaps@10.3.19.patch"
  }
}
```

An unpatched app can still use the 3D styles. Mapbox will follow terrain during flights. Recheck the patch before changing the native SDK version.

### 3D terrain

Choose **3D Satellite Streets** (`mapType={MapboxMapType.SatelliteStreets3D}`) or **3D Outdoors** (`mapType={MapboxMapType.Outdoors3D}`). Both use [RasterDemSource](https://rnmapbox.github.io/docs/components/RasterDemSource) and [Terrain](https://rnmapbox.github.io/docs/components/Terrain). The camera starts at a 55° pitch. Terrain height is scaled by 1.5× for visibility. 3D Outdoors adds hillshading beneath the route, with illumination from the northwest. The profile still shows the original route elevations.

In textured mode, 3D Mapbox styles keep the white centerline over sections with no surface data. Solid mode hides all texture and centerline layers while keeping terrain and camera controls.

Use the arrows to turn 30° left or right, or twist the map with two fingers. The compass follows the heading. Tap **N** to restore north-up without changing the center, zoom or tilt. Switching between 3D styles keeps the heading. Choosing a flat Mapbox style resets the heading and tilt.

Tap **A** to turn on automatic heading. The button turns green and the camera faces a point about 1.5 km ahead along the route. Drag the profile or tap a new route point to change direction. Near the finish the camera uses the remaining stretch, then holds the final approach. Tap **A** again to keep the current angle or use a manual rotation control to take over.

Both 3D downloads include the [Mapbox Terrain-DEM tileset](https://docs.mapbox.com/data/tilesets/reference/mapbox-terrain-dem-v1/) alongside the base style. Flat packs still work and keep their existing names. Download the 3D version separately for terrain and hillshading.

## Offline Mapbox regions

With Mapbox selected, open **Map style → Manage offline maps** from the home screen or the route map. Close the manager to return to the style list. You can also open **Offline maps → Downloads** on the home screen. Each style has its own download for Slovak Paradise, covering all three routes. You can close the list while downloading and follow progress on the home screen. Tap **Manage** to add more styles or remove one.

The manager displays estimated pack sizes from measurements of the same area, style and zoom levels. It shows **Size unknown** when there is no sample. The example remembers additional measured sizes during the session. Mapbox can reuse tiles, so a pack’s size can exceed the extra storage or data used. See [Mapbox’s offline sizing guidance](https://docs.mapbox.com/help/troubleshooting/estimating-offline-usage/).

**Offline mode** starts enabled when saved maps are available. Toggle it on the home screen or in the fullscreen style picker. It keeps the selected style if saved, prefers 3D Outdoors otherwise, then tries the remaining saved styles in picker order. Only available styles appear. Turning the switch off restores the full list. A device without saved packs stays in online mode.

The [Mapbox mobile SDKs](https://docs.mapbox.com/help/dive-deeper/mobile-offline/) automatically use saved tiles. The switch constrains the camera to the region and selects its style. It does not disable network access. To verify offline coverage, disconnect the device after the download. A development client still needs Metro for its JavaScript bundle on launch.

### Download a region from code

A download manager can import helpers from `react-route-profile/native/offline` and presets from `react-route-profile/map-types` without loading the map or elevation chart. Use `nativeMapboxMapTypes` for the list of downloadable styles. The [example manager](../../example-native/OfflineMap.tsx) uses these imports.

Call `downloadMapboxOfflineRegion` in an iOS or Android app using the [Mapbox provider above](#configure-mapbox). You can run it from an app startup script, a trip preparation function or a button. No map needs to be mounted. The device SDK stores the tiles locally, so a standalone Node.js or Bun script on your computer cannot populate this cache.

```ts
import {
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
      console.log(percent + "%", details.bytes, details.completedResourceCount, details.requiredResourceCount);
    },
  });
  console.log(reused ? "Already saved" : "Downloaded", name, bytes);
}

void saveTripMap(provider, region).catch(console.error);
```

The promise resolves when the region is ready. The optional `onProgress(percent, details)` callback receives a percentage from 0 to 100 and a `MapboxOfflineProgress` object. Its fields are `name`, `mapType`, `percentage`, `bytes`, `state` (downloading or complete), `reused` and, when supplied by Mapbox, `completedResourceCount` and `requiredResourceCount`. Percentages reflect resources, which vary in size. Reserve 100% for completion. The result includes the pack `name`, its size in `bytes` as reported by Mapbox and a `reused` flag.

- A complete pack returns `reused: true` immediately without downloading again.
- Concurrent calls for the same pack share a transfer. Interrupted packs with known progress resume. Android restarts incomplete 3D packs to include elevation after a relaunch. Both cases return `reused: false` on completion.
- Invalid input, an unreadable pack status or a download error rejects the promise. Fix the issue and call the function again to retry.

To check availability without starting a download, import `getMapboxOfflineRegionStatus` from `react-route-profile/native` and call `await getMapboxOfflineRegionStatus(provider, region)`. The returned `state` is `missing`, `incomplete`, `downloading` or `complete`. Once complete, pass the same region to the map.

```tsx
<RouteMap provider={{ ...provider, offlineRegion: region }} route={route} mapType={region.mapType} />
```

Use `offlineRegion` for a single map. It applies camera limits when the displayed preset matches the region. To restrict the picker to saved maps, supply `offlineRegions: [region]` instead.

Pass `bounds`, `minZoom` and `maxZoom` in the second argument. The optional `mapType` defaults to 3D Outdoors. Use longitude for `bounds.west` and `bounds.east`, latitude for `bounds.south` and `bounds.north`, and a `MapboxMapType` preset for `mapType`. Use integer Mapbox zoom levels with `0 ≤ minZoom ≤ maxZoom ≤ 22`. The example includes low zooms for overview tiles. Supply a rectangle within Web Mercator that does not cross the antimeridian. The style, bounds and zoom range determine the pack name. Changing any of them selects a different pack. For direct access through the [offline manager](https://rnmapbox.github.io/docs/components/offlineManager), use `mapboxOfflinePackOptions(region).name`.

### Save and select several styles

Pass the styles to save as the third argument to `downloadMapboxOfflineRegions`. The batch uses only the bounds and zoom levels from the second argument. Omitting the style list downloads 3D Outdoors. The helper downloads each distinct style in sequence and reuses complete packs. Use `mapboxMapTypes` from `react-route-profile/native` to list every preset in your download manager.

The first progress argument is the overall percentage, with equal weight per style. The second includes the individual style’s percentage, zero-based `mapIndex` and `mapCount`. A failure rejects the batch. Rerunning it skips saved styles.

```ts
import { downloadMapboxOfflineRegions, getDownloadedMapboxRegions } from "react-route-profile/native";

async function prepareTrip() {
  await downloadMapboxOfflineRegions(provider, region, [
    MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D,
  ], {
    onProgress(overall, details) {
      console.log(overall, details.mapType, details.percentage, details.bytes);
    },
  });
  return getDownloadedMapboxRegions(provider, region);
}
```

On launch, call `getDownloadedMapboxRegions(provider, region)` directly. It checks completed packs for matching bounds and zoom levels without downloading. Store the result in app state and refresh it after adding or removing packs. Pass a nonempty list in `offlineRegions` to enable saved styles and camera limits. Supply `undefined` or an empty list to leave offline mode. The single `offlineRegion` option remains available for apps managing one pack.

```tsx
function TripMap({ offline, saved }: {
  offline: boolean;
  saved: Awaited<ReturnType<typeof getDownloadedMapboxRegions>>;
}) {
  return <RouteMap route={route} showMapTypeControl
    provider={{ ...provider, offlineRegions: offline ? saved : undefined }}
    excludedMapTypes={[MapboxMapType.Light, MapboxMapType.Dark]} />;
}
```

### Filter the style picker

- Use `excludedMapTypes` to hide individual styles online and offline. The filter leaves the download list and saved data unchanged. To offer only specific styles, [derive the exclusions](README.md#show-only-selected-styles) from `mapboxMapTypes`. For Google Maps, use its own enum, for example `excludedMapTypes={[GoogleMapType.Hybrid, GoogleMapType.None]}`.
- Pass `mapType` and `onMapTypeChange` to control the selection programmatically. A missing or excluded selection falls back to the first visible style in preset order. If you exclude every available style, the picker disappears and the map still renders the first available preset.
- If your app renders its own standalone picker, filter its `options` too. For example, use `mapboxMapTypes.filter(({ id }) => !hidden.includes(id))` with the same `hidden` list passed to `RouteMap`.

Use `showMapTypeControl` with `renderMapTypePicker` to open your own dialog from the layers button. The callback receives `options` filtered for saved styles and exclusions, `current`, `select(id)` and `onDismiss()`. Selecting a style closes the picker. Your app owns the modal, layout and provider switch. See the [native example](../../example-native/MapStylePicker.tsx).

Without a renderer, the layers button toggles an inline style list. The example owns its modal, provider controls, and offline switch. When migrating from 1.0.6, replace `MapTypePicker`, `OfflineModeSwitch`, `providerSwitch`, `offlineOption` and `appearance.mapTypePickerFullscreen` with app UI.

The map, profile and route picker expand inside their container by default. To cover the device window, import `Modal` from `react-native` and pass `OverlayComponent={Modal}`. You can supply a wrapper that accepts React Native `ModalProps` to customize presentation.

```tsx
import { Modal } from "react-native";
import { RouteMap } from "react-route-profile/native";

<RouteMap route={route} provider={provider} OverlayComponent={Modal} showMapTypeControl
  renderMapTypePicker={(props) => <MyMapStylePicker {...props} />} />
```

### Remove a saved style

Use the pack name returned by the lookup. Refresh the list after deletion and update the state passed to `offlineRegions`. Removing one pack leaves the other styles available.

```ts
async function removeStyle(mapType: MapboxMapType) {
  const saved = await getDownloadedMapboxRegions(provider, region);
  const pack = saved.find(item => item.mapType === mapType);
  if (pack) await provider.sdk.offlineManager.deletePack(pack.name);
  return getDownloadedMapboxRegions(provider, region);
}
```

## Configure Google Maps

Leave `provider` unset or pass `"google"` to use Google Maps. In Google Cloud, enable the Maps SDK for each platform where you want Google Maps. Restrict the iOS key to your app's bundle identifier. Restrict the Android key to your package name and the SHA-1 fingerprint of the certificate used to sign that build. Supply the keys to the `react-native-maps` plugin through your Expo build environment and rebuild the development client after changing them. [Expo Google Maps setup](https://docs.expo.dev/versions/latest/sdk/map-view/#deploy-app-with-google-maps)

```js
// app.config.js
export default ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ["react-native-maps", {
      iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
      androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
    }],
  ],
});
```

## Open a route from a button

Use the same `RouteConfig` as the web entry point. Supply a GeoJSON FeatureCollection with a route LineString and optional Point waypoints. Coordinates are longitude, then latitude. Run the elevation CLI and pass the output file as `route.geoJson` to display the profile. [Route data and elevation CLI](README.md#route-data-and-theming)

```tsx
import { useState } from "react";
import { Button, Modal } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RouteMap, type RouteConfig } from "react-route-profile/native";

export function RouteScreen({ route }: { route: RouteConfig }) {
  const [open, setOpen] = useState(false);

  return (
    <SafeAreaProvider>
      <Button title="Open route map" onPress={() => setOpen(true)} />
      {open && <RouteMap OverlayComponent={Modal} route={route} onClose={() => setOpen(false)} />}
    </SafeAreaProvider>
  );
}
```

If your app already wraps its root in `SafeAreaProvider`, use that provider for your screen.

## Map, controls, and elevation profile

- With React Native’s Modal as the host, the map opens fullscreen by default and extends behind the status bar and bottom system navigation. Controls and the profile stay inside the safe area in portrait and landscape. Pass `defaultFullscreen={false}` to start embedded, or `allowFullscreen={false}` to disable map fullscreen.
- Tap the profile, map or a waypoint to fly to a new selection. With **A** enabled the camera turns toward the route during the flight. Mapbox 3D keeps the current pitch. Only horizontal distance and the turn angle affect flight duration. The camera ignores all route elevations. See [level camera flights](#level-camera-flights-over-3d-terrain) for the native patch that also disables terrain following during the glide. Reduce Motion skips the flight.
- Drag the profile or use the chart’s accessibility actions to preview the route. The compact profile header shows distance, elevation, waypoint, surface, and route details where available. The expanded profile uses the same close control and top-right position as the map.
- Tap the down chevron beside the profile fullscreen button to hide the chart and keep the header. Tap the up chevron to restore it. You can still open the full profile and return to the minimized header.
- Profiles with more than ten waypoints scroll horizontally in compact and expanded views. The left elevation axis stays fixed while the cursor moves from the start to the end. The surface and route strips have their own space below the elevation line. Tap a surface strip to read its name and distance range while keeping the current elevation selection.
- Use the [playback controls](README.md#route-playback) to fly along the route or to the previous or next waypoint. All three controls turn the camera toward the route ahead. The 3D styles enable **A** and keep the current pitch. Playback, waypoint flights, profile taps and drags share a minimum zoom of 15 (Mapbox 14) where available. A closer zoom is preserved. Playback starts at the beginning even if the initial GPS fix selected another point. A manually selected point becomes the starting position. Touching the map or moving the profile cursor pauses playback.
- While dragging the chart, the moving marker stays on the route geometry, including around bends. The camera allows up to 50 meters of lateral offset on short deviations. It recenters on sustained turns and respects the system's Reduce Motion setting. The camera ignores shifts of up to 1.5 m and automatic heading changes of up to 5.4° while the marker keeps moving. Both thresholds are measured from the last camera update, so small movements accumulate.
- With an `onClose` handler, closing the fullscreen map returns to the host screen. Android Back dismisses the route picker first, then collapses the expanded profile, then closes the map.

### Current location

To focus on an intersection, set `route.profileDistance` to the matching elevation sample’s exact distance in meters. The map opens at that point and the profile shows its elevation. Changing the distance updates an open map. This takes priority over the initial location and later GPS fixes. **Center on my location** still works.

To fly from a tapped intersection, pass `route={{ ...route, profileDistance: sample.distance, autoPlay: true }}`. To start at the exact pin, also pass [`profileWaypoint`](README.md#route-data-and-theming), the zero-based index among valid GeoJSON Point features. The pivot stays paused until the map is ready and the camera has held the selection for 600 ms. Playback uses the same zoom and automatic heading as **Play**. Omit `profileDistance` to play from the beginning. An unmatched distance or the finish stays paused. To replay the same point, change `autoPlay` to `false` and back to `true`.

Pass `userLocation={{ latitude, longitude }}` to show the user marker and **Center on my location**. When a route opens with a location available, its first camera position is the nearest point on the route, or the supplied location if the route has no line. Otherwise the map opens at the configured route center. A later first fix selects the nearest route point without moving the camera. When the active route point is within 10 meters of the user, one green marker represents both. The center button moves the camera to the latest supplied location and resets selection to the closest route point. It is available on the map and in the expanded profile. The host app provides location updates and manages permissions. Pass `null` or omit the prop when the position is unavailable.

### Multiple routes

Pass `routes` with `renderRoutePicker` to let users switch routes from the embedded or fullscreen map and the expanded profile. The first route is selected initially. The selector truncates long route names. The library supplies the modal, and the host renders its contents using `routes`, `selectedRouteId`, `onSelectRoute(routeId)`, and `onDismiss()`. The example aligns the picker with the map controls. Use the optional `onRoutePickerDismiss` callback to cancel pending work when the picker closes via `onDismiss()` or Android Back.

By default, `onSelectRoute(routeId)` closes the picker immediately. To show progress while the new map loads, call `onSelectRoute(routeId, true)` and call `onDismiss()` when the new map fires `onMapReady`. If the user picks the current route, dismiss directly because the map stays mounted.

```tsx
<RouteMap
  OverlayComponent={Modal}
  routes={myRoutes}
  renderRoutePicker={(props) => <MyRoutePicker {...props} />}
  userLocation={location}
  onClose={() => setOpen(false)}
/>
```

### Native props

| Prop | Behavior |
| --- | --- |
| `route` | Renders a single `RouteConfig`. |
| `routes`, `renderRoutePicker` | Alternative for multiple routes with a host-rendered picker. |
| `height`, `style` | Set the embedded height in React Native layout units or style the map container. |
| `theme`, `lang` | Override shared theme values or choose `en`, `sk`, or `de`. |
| `mapInsets` | Adds insets to the embedded map camera and controls, for example above a bottom navigation bar. |
| `supportedOrientations` | Sets the orientations supported by the native fullscreen modal. |
| `routePickerBackgroundColor` | Overrides the backdrop behind the host's route picker. |
| `onRoutePickerDismiss` | Runs when the picker is dismissed without selecting a route. |
| `appearance` | Overrides native control, profile, and modal colors. |
| `mapType` | Use `MapboxMapType` or `GoogleMapType`. Google’s `Roadmap` uses native `standard`, and `None` hides the basemap. |
| `showMapTypeControl` | Show the layers button on the map. |
| `excludedMapTypes` | Hide styles using enum values for the selected provider. |
| `renderMapTypePicker` | Render a custom style picker with the filtered options, current style, select and dismiss callbacks. |
| `OverlayComponent` | Optional fullscreen host. Pass React Native’s `Modal` for window-level presentation. |
| `onMapTypeChange` | Receive the selected enum value for the active provider. |
| `userLocation` | Supplies the host app's latest latitude and longitude. |
| `defaultFullscreen`, `allowFullscreen` | Control the initial fullscreen state and whether fullscreen is available. |
| `onClose`, `onMapReady` | Handle fullscreen dismissal and map readiness. |

Use `appearance.controlBackgroundColor` and `appearance.controlTextColor` for the controls. The compact profile uses `profileBackgroundColor`, and the expanded profile uses `profileFullscreenBackgroundColor`. Set `profileAccentColor` for waypoint text and `profileHeaderAccentColor` for the compact header. `modalStatusBarStyle` sets the status bar text style in the picker and expanded profile.

## Run the Expo example

The example starts on a tutorial with the library version in the title. Tap **Open route map** on the route preview to explore routes **01**, **03**, and **20**. It supplies a sample location on route 01 so simulator users can try the location and recenter controls.

From the repository root, install dependencies and copy the example environment file. For Mapbox, set `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`. For Google Maps, build with `GOOGLE_MAPS_IOS_API_KEY` on iOS or `GOOGLE_MAPS_ANDROID_API_KEY` on Android. Configure either provider or both. When running an existing EAS client, only the Mapbox token is read from Metro.

```sh
bun install --frozen-lockfile
cp -n example-native/.env.example example-native/.env.local
bun run build
```

To build a local development client, run these commands from the repository root and choose the command for your simulator or emulator.

```sh
cd example-native
bunx expo prebuild
bun run ios
# Or run the Android build
bun run android
```

After installing a client, you can start Metro separately from the repository root. The example uses port `8196` and clears the Metro cache at startup.

```sh
bun run example:native
```

### EAS development clients

The example uses the **React Route Profile RN Example** EAS project in the `martinus33` account. In the development environment, set the Mapbox token, the platform’s Google Maps SDK key or both. Then run the appropriate script from the repository root with an authorized Expo account. [EAS project](https://expo.dev/accounts/martinus33/projects/react-route-profile-example)

```sh
bun run --cwd example-native eas-build-android-devclient
bun run --cwd example-native eas-build-ios-devclient
```

The Android build produces an APK for compatible devices and emulators. The iOS build targets the Simulator and can be installed from a Mac with Expo Orbit without registering a physical device. The Native manual in the web example includes QR codes that open the Expo build pages. Install the client, start Metro from a source checkout, then connect the client to that server to run the example.
