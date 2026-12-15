# react-route-profile

An interactive Google map and elevation profile for React and React Native.

See the [package README](packages/react-route-profile/README.md) for installation, route data, styling, and platform setup. The [Native guide](packages/react-route-profile/NATIVE.md) covers Expo setup, the map and profile controls, and simulator builds. See the [changelog](CHANGELOG.md) for the full release summary.

## Develop locally

Use the Bun version pinned in the root package manifest. Install once from the repository root.

    bun install --frozen-lockfile
    bun run typecheck
    bun test
    bun run coverage

Coverage includes every executable library and CLI source file. The combined line and function coverage must each reach 90%. The LCOV report is in coverage/lcov.info. The automated suites use controlled map and Elevation API responses.

### Web example

Add `?platform=expo-web` to the example URL to preview the Expo web entry.

Put the Maps JavaScript API key in example/.env.local as VITE_GOOGLE_MAPS_API_KEY, then run from the repository root.

    bun run example:web

The Vite example is served at http://localhost:3000/react-route-profile/. The same base path applies to the GitHub Pages build.

    bun run build:web

The static output is in example/dist. For a manual GitHub Pages deployment, run Bun's gh-pages command from the example workspace after reviewing the build.

    cd example
    bunx gh-pages -d dist

### Expo example

Copy example-native/.env.example to example-native/.env.local and fill in the Maps SDK keys for the platforms you want to test. Restrict the iOS key to io.reactrouteprofile.example and the Android key to the same package name and the signing certificate's SHA-1. Use the [Expo Google Maps setup guide](https://docs.expo.dev/versions/latest/sdk/map-view/#deploy-app-with-google-maps) for key restrictions and native build requirements.

Build the library from the repository root, then run the following commands in example-native. Re-run prebuild and rebuild the binary after changing a key or config plugin.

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
| <a href="https://expo.dev/accounts/martinus33/projects/react-route-profile-example/builds/012ab009-c660-4644-a0ec-533ff06274a4"><img src="https://raw.githubusercontent.com/wimenxior371/react-route-profile/main/example/src/assets/android-dev-client-qr.png" width="160" alt="QR code for the Android development client"></a> | <a href="https://expo.dev/accounts/martinus33/projects/react-route-profile-example/builds/06ff1a51-2cb1-4dca-af54-b10913c74b42"><img src="https://raw.githubusercontent.com/wimenxior371/react-route-profile/main/example/src/assets/ios-simulator-dev-client-qr.png" width="160" alt="QR code for the iOS Simulator development client"></a> |

To build your own client, set the corresponding Maps SDK key in your EAS development environment. Authenticate with EAS and run the scripts from the repository root.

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
