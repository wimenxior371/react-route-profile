# react-route-profile

An interactive route map and elevation profile for React and React Native, with Mapbox and Google Maps.

See the [package README](packages/react-route-profile/README.md) for installation, route data, styling, and platform setup. The [Native guide](packages/react-route-profile/NATIVE.md) covers Expo setup, the map and profile controls, and simulator builds. See the [changelog](CHANGELOG.md) for the full release summary.

## Develop locally

Use the Bun version pinned in the root package manifest. Install once from the repository root.

    bun install --frozen-lockfile
    bun run typecheck
    bun test
    bun run coverage

Coverage includes every executable library and CLI source file. The combined line and function coverage must each reach 90%. The LCOV report is in coverage/lcov.info. The automated suites use controlled map and Elevation API responses.

### Route line

Google Maps starts with a solid blue line and Mapbox starts with surface textures. Change **Route line** in the web example or **Map style → Surface textures** in the native example. Both examples remember each provider’s choice separately during the session. See [route line styles](packages/react-route-profile/README.md#route-line-styles) for the `routeLineStyle` prop.

### 3D example

Mapbox opens in **3D Outdoors** on web and native. Choose **3D Satellite Streets** for imagery. Use the curved arrows to turn 30° at a time. Tap **N** to put north back at the top. Toggle **A** to face the next 1.5 km as you move along the profile. On iOS and Android, downloading either style includes its elevation tiles.

### Choose which map styles to show

On web, Expo web, iOS and Android, pass `showMapTypeControl` to show the layers picker. Hide individual presets with `excludedMapTypes` using the active provider’s enum. For example, use `excludedMapTypes={[MapboxMapType.Dark, MapboxMapType.Navigation]}` for Mapbox or `excludedMapTypes={[GoogleMapType.Hybrid]}` for Google Maps. See [Switching map styles](packages/react-route-profile/README.md#switching-map-styles) for a controlled picker and Google’s standard web control.

The web examples load each map renderer when you select its provider. Choose **None (route only)** under Mapbox to view the route on a plain background. In [Expo web](packages/react-route-profile/README.md#expo-web), the center, route, layers and fullscreen controls stay available in portrait and landscape.

### Offline example

Offline downloads are available for **Mapbox on iOS and Android**. Web and Expo web load maps online. The list of styles you download is independent of the styles you hide in the picker.

Sizes marked **Est.** come from prior measurements for the exact region, zoom range and style. Unmeasured styles show **Size unknown**. Saved maps show the SDK’s actual pack size. Shared tiles can reduce additional storage.

Open **Offline maps → Downloads** in the native example to save styles for Slovak Paradise. Use **Manage** to add or remove individual maps. **Offline mode** keeps the current style when available, otherwise it selects 3D Outdoors or the first saved style. Turn it off to see all styles again. See [offline region settings](packages/react-route-profile/NATIVE.md#offline-mapbox-regions) to change the bounds, style and zoom range.

The [example download button](example-native/OfflineMap.tsx) uses the same function you can call from an async task in your iOS or Android app. With the example’s Mapbox provider, you can save the area before opening the map.

```ts
import { MapboxMapType } from "react-route-profile/map-types";
import { downloadMapboxOfflineRegion } from "react-route-profile/native/offline";

const area = {
  bounds: { west: 20.2, south: 48.75, east: 20.69, north: 49.06 },
  minZoom: 0,
  maxZoom: 14,
};

const { bytes, reused } = await downloadMapboxOfflineRegion(provider, {
  ...area, mapType: MapboxMapType.Outdoors3D,
}, {
  onProgress: (percent, details) => console.log(percent, details.bytes),
});
```

The promise resolves when the tiles are ready. Calls share an active download and return `reused: true` for a complete pack. To save multiple styles for one area, pass the bounds and zoom levels as `area` and supply the presets separately.

```ts
import { downloadMapboxOfflineRegions, getDownloadedMapboxRegions } from "react-route-profile/native";

await downloadMapboxOfflineRegions(provider, area, [
  MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D,
]);
const saved = await getDownloadedMapboxRegions(provider, area);
```

Pass the completed maps as `provider.offlineRegions` to limit the picker to saved styles. On launch, call just the lookup function. See [Save and select several styles](packages/react-route-profile/NATIVE.md#save-and-select-several-styles) for progress, offline switching and removal.

### Example access tokens

Configure **Mapbox**, **Google Maps** or both. A single credential enables only its provider. With both available, the examples start in Mapbox 3D Outdoors and show a provider switch. Without credentials, they display setup help.

| Provider | Web and Expo web example | Native example |
| --- | --- | --- |
| Mapbox | `VITE_MAPBOX_ACCESS_TOKEN` | `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` |
| Google Maps | `VITE_GOOGLE_MAPS_API_KEY` | `GOOGLE_MAPS_IOS_API_KEY` for iOS or `GOOGLE_MAPS_ANDROID_API_KEY` for Android |

Set web credentials in `example/.env.local` and native credentials in `example-native/.env.local` or your EAS build environment. The native Google keys are built into each platform’s client. Leave unused variables empty.

When both providers are configured on web, choose a provider under Map, then choose a Style. On iOS and Android, tap Map style above the preview or the layers button on the map. Each provider remembers its most recent style while the example is open. Google Maps remains the default for existing library consumers.

For Mapbox, create a dedicated public token for each target you use in the [Mapbox console](https://console.mapbox.com/account/access-tokens/). Select only `styles:read` and `fonts:read`. Keep the tokens in ignored files for local development.

| File | Variable | Allowed URLs |
| --- | --- | --- |
| `example/.env.local` | `VITE_MAPBOX_ACCESS_TOKEN` | `http://localhost:3000` and `https://wimenxior371.github.io` |
| `example-native/.env.local` | `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` | Leave empty |

For Mapbox, iOS and Android share one native token. Set `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` in the EAS environments where you want Mapbox. Restart Vite or Metro after editing environment files. The native client needs a rebuild to include the Mapbox plugin.

Use separate tokens for other applications. [Native SDK requests cannot use URL restrictions](https://docs.mapbox.com/api/accounts/tokens/#url-restrictions). These variables are visible to clients. Use `pk.` tokens only, monitor usage by token, and rotate any token showing unexpected traffic. The SDK versions in this example need no secret download token. See [Mapbox security guidance](https://docs.mapbox.com/help/dive-deeper/how-to-use-mapbox-securely/#access-tokens).

### Web example

Add `?platform=expo-web` to the example URL to preview the Expo web entry.

For Google Maps, set `VITE_GOOGLE_MAPS_API_KEY` in `example/.env.local`. Run the example from the repository root.

    bun run example:web

The [local example](http://localhost:3000/react-route-profile/) and the [GitHub Pages example](https://wimenxior371.github.io/react-route-profile/) share one public Mapbox token. Allow both origins without the project path because browsers normally omit the path from cross-origin referrers. Build the static site from the repository root.

    bun run build:web

The static output is in example/dist. For a manual GitHub Pages deployment, run Bun's gh-pages command from the example workspace after reviewing the build.

    cd example
    bunx gh-pages -d dist

### Expo example

Copy example-native/.env.example to example-native/.env.local and fill in the Maps SDK keys for the platforms you want to test. Restrict the iOS key to io.reactrouteprofile.example and the Android key to the same package name and the signing certificate's SHA-1. Use the [Expo Google Maps setup guide](https://docs.expo.dev/versions/latest/sdk/map-view/#deploy-app-with-google-maps) for key restrictions and native build requirements.

Build the library from the repository root, then run the following commands in example-native. Rebuild after changing a Google SDK key or native plugin. Restart Metro after changing the public Mapbox token.

    bun run build
    cd example-native
    bunx expo prebuild
    bun run ios
    bun run android

After installing the development build, use bun run example:native from the repository root to rebuild the library and start Metro on port 8196. The Expo example opens on a tutorial. Tap Open route map to explore the same initial route as on the web. Use the selector beside the close button to switch among routes 01, 03, and 20.

### EAS development builds

Scan or click a QR code to open the Expo development build for your simulator or emulator. After installing the client, start Metro and connect the client to run the example.

| Android emulator | iOS Simulator |
| :---: | :---: |
| <a href="https://expo.dev/accounts/martinus33/projects/react-route-profile-example/builds/3b1bdcbf-7091-4adb-8a6c-a72dac7ec2f6"><img src="example/src/assets/android-dev-client-qr.png" width="160" alt="QR code for the Android development client"></a> | <a href="https://expo.dev/accounts/martinus33/projects/react-route-profile-example/builds/e1c45b54-bfce-4a0c-a43d-2795aca53226"><img src="example/src/assets/ios-simulator-dev-client-qr.png" width="160" alt="QR code for the iOS Simulator development client"></a> |

To build your own client, set the public native Mapbox token, the platform’s Google Maps SDK key or both in your EAS development environment. Authenticate with EAS and run the scripts from the repository root.

    bun run --cwd example-native eas-build-android-devclient
    bun run --cwd example-native eas-build-ios-devclient

The iOS development client targets the Simulator and does not require device registration. The Android development client produces an APK.

After each successful development-client build, replace that platform’s QR image in `example/src/assets/`, update its build ID in `example/src/Usage.tsx`, and update the clickable QR link in this README.

### Dependencies and packaging

Use bun outdated --recursive to review updates, bun update --recursive for compatible upgrades, and bunx expo install --check from example-native to verify SDK compatibility. Run the builds and coverage again after updating.

### Publish the package

Build and verify the library from the repository root. Then preview the release files with the Bun version pinned in this workspace.

```sh
bun run typecheck
bun run coverage
cd packages/react-route-profile
bun publish --dry-run
```

Check that the file list includes `README.md`, `NATIVE.md`, both platform entry points, TypeScript declarations, web CSS, and the elevation CLI. Publish from this package directory so Bun includes the README metadata for the npm listing.

```sh
bun publish
```

Use `bun pm pack` from the package directory to create a tarball for local testing.
