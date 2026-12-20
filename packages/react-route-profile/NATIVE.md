# React Native and Expo

`react-route-profile/native` provides an interactive Google map and elevation profile for iOS and Android. It uses the native Google Maps SDKs through `react-native-maps` and renders the profile with `react-native-svg`. Both entry points share route and elevation preparation, waypoint matching, profile details, marker artwork, surface textures, themes, and translations.

## Install and configure Google Maps

Run these commands in your Expo app.

```sh
bun add react-route-profile
bunx expo install react-native-maps react-native-svg react-native-safe-area-context
```

Import components and types from `react-route-profile/native`. The root entry point is for the web. If a native app imports it, the library throws an error that identifies the native entry point.

Enable **Maps SDK for iOS** and **Maps SDK for Android** in Google Cloud. Restrict the iOS key to your app's bundle identifier. Restrict the Android key to your package name and the SHA-1 fingerprint of the certificate used to sign that build. Supply the keys to the `react-native-maps` plugin through your Expo build environment and rebuild the development client after changing them. [Expo Google Maps setup](https://docs.expo.dev/versions/latest/sdk/map-view/#deploy-app-with-google-maps)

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
import { Button } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RouteMap, type RouteConfig } from "react-route-profile/native";

export function RouteScreen({ route }: { route: RouteConfig }) {
  const [open, setOpen] = useState(false);

  return (
    <SafeAreaProvider>
      <Button title="Open route map" onPress={() => setOpen(true)} />
      {open && <RouteMap route={route} onClose={() => setOpen(false)} />}
    </SafeAreaProvider>
  );
}
```

If your app already wraps its root in `SafeAreaProvider`, use that provider for your screen.

## Map, controls, and elevation profile

- The satellite map opens fullscreen by default and extends behind the status bar and bottom system navigation. Controls and the profile stay inside the safe area in portrait and landscape. Pass `defaultFullscreen={false}` to start embedded, or `allowFullscreen={false}` to disable map fullscreen.
- Tap the map or a waypoint, drag the profile, or use the chart's accessibility actions to select an elevation sample. The compact profile header shows distance, elevation, waypoint, surface, and route details where available. The expanded profile uses the same close control and top-right position as the map.
- Profiles with more than ten waypoints scroll horizontally in compact and expanded views. The left elevation axis stays fixed while the cursor moves from the start to the end. The surface and route strips have their own space below the elevation line. Tap a surface strip to read its name and distance range while keeping the current elevation selection.
- During chart selection, the moving marker stays on the route geometry, including around bends. The camera keeps the current zoom and allows up to 50 meters of lateral offset on short deviations. It recenters on sustained turns and respects the system's Reduce Motion setting.
- With an `onClose` handler, closing the fullscreen map returns to the host screen. Android Back dismisses the route picker first, then collapses the expanded profile, then closes the map.

### Current location

Pass `userLocation={{ latitude, longitude }}` to show the user marker and **Center on my location**. When a route opens with a location available, its first camera position is the nearest point on the route, or the supplied location if the route has no line. Otherwise the map opens at the configured route center. A later first fix selects the nearest route point without moving the camera. When the active route point is within 10 meters of the user, one green marker represents both. The center button moves the camera to the latest supplied location and resets selection to the closest route point. It is available on the map and in the expanded profile. The host app provides location updates and manages permissions. Pass `null` or omit the prop when the position is unavailable.

### Multiple routes

Pass `routes` with `renderRoutePicker` to let users switch routes from the embedded or fullscreen map and the expanded profile. The first route is selected initially. The selector truncates long route names. The library supplies the modal, and the host renders its contents using `routes`, `selectedRouteId`, `onSelectRoute(routeId)`, and `onDismiss()`. The example aligns the picker with the map controls. Use the optional `onRoutePickerDismiss` callback to cancel pending work when the picker closes via `onDismiss()` or Android Back.

By default, `onSelectRoute(routeId)` closes the picker immediately. To show progress while the new map loads, call `onSelectRoute(routeId, true)` and call `onDismiss()` when the new map fires `onMapReady`. If the user picks the current route, dismiss directly because the map stays mounted.

```tsx
<RouteMap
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
| `mapType` | Select a layer supported by `react-native-maps`. Defaults to `satellite`. |
| `userLocation` | Supplies the host app's latest latitude and longitude. |
| `defaultFullscreen`, `allowFullscreen` | Control the initial fullscreen state and whether fullscreen is available. |
| `onClose`, `onMapReady` | Handle fullscreen dismissal and map readiness. |

Use `appearance.controlBackgroundColor` and `appearance.controlTextColor` for the controls. The compact profile uses `profileBackgroundColor`, and the expanded profile uses `profileFullscreenBackgroundColor`. Set `profileAccentColor` for waypoint text and `profileHeaderAccentColor` for the compact header. `modalStatusBarStyle` sets the status bar text style in the picker and expanded profile.

## Run the Expo example

The example starts on a tutorial with the library version in the title. The satellite preview extends roughly halfway down the screen on phones and tablets. Tap it or **Open route map** in its bottom-right corner to explore routes **01**, **03**, and **20**. It supplies a sample location on route 01 so simulator users can try the location and recenter controls.

From the repository root, install dependencies and copy the example environment file. Add the Google Maps SDK keys for the platforms you want to run.

```sh
bun install --frozen-lockfile
cp example-native/.env.example example-native/.env.local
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

The example uses the **React Route Profile RN Example** EAS project in the `martinus33` account. Add the matching Maps SDK key to the EAS development environment, then run the appropriate script from the repository root with an authorized Expo account. [EAS project](https://expo.dev/accounts/martinus33/projects/react-route-profile-example)

```sh
bun run --cwd example-native eas-build-android-devclient
bun run --cwd example-native eas-build-ios-devclient
```

The Android build produces an APK for compatible devices and emulators. The iOS build targets the Simulator and can be installed from a Mac with Expo Orbit without registering a physical device. The Native manual in the web example includes QR codes that open the Expo build pages. Install the client, start Metro from a source checkout, then connect the client to that server to run the example.
