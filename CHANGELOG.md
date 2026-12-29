# Changelog

## 1.0.11

- Expo web keeps the map edge to edge, positions the profile and attribution above floating navigation, and shows location and route controls in both orientations. Short landscape screens use a smaller profile.
- Expo web supports `renderMapTypePicker` for a custom dialog and `renderMapTypeControl` for a custom trigger. Mapbox on the web adds `MapboxMapType.RouteOnly` for a route without basemap tiles.
- Web maps load the selected provider on demand. Added `react-route-profile/map-types` for presets and `react-route-profile/native/offline` for offline helpers without the map UI.

## 1.0.10

- Added `RouteConfig.profileWaypoint` to start a flyover at the selected pin, even when two pins share an elevation sample. Playback waits for the camera to settle and shows the paused pivot before moving.
- Profile drags, taps and waypoint flights now use the same minimum zoom as playback and preserve closer views.
- On routes with alternative tracks, playback follows the line with the elevation profile.

## 1.0.9

- Added `RouteConfig.autoPlay` on native, web and Expo web. Start a flyover at `profileDistance` or at the beginning of the route once the map is ready.

## 1.0.8

- Added route flyovers with automatic heading, waypoint flights and 1×, 1.5× and 2× playback speeds. At 1×, the preview covers 500 meters per second. The map and profile follow the same point as the chart scrolls. Playback zooms in to at least level 15 (Mapbox 14) where available.
- Added `RouteConfig.profileDistance` to center the map and select a specific elevation sample on web, Expo web and native.

## 1.0.7

- Added `routeLineStyle` on web, Expo web and native. Google Maps defaults to solid blue and Mapbox defaults to surface textures. Both examples let you switch per provider.
- Improved 3D Outdoors shading and smoothed native camera movement during route previews. The example includes the Mapbox patch for level flights over terrain.
- Moved the native style and offline dialogs into the example. Apps using the previous picker or offline controls should follow the [native migration instructions](packages/react-route-profile/NATIVE.md) and use `renderMapTypePicker` for their own dialog.

## 1.0.6

- Added a button beside profile fullscreen to collapse the chart to its header and restore it on web and native.
- Added manual rotation, north reset and automatic heading based on the next 1.5 km of the route to both 3D styles.
- Added **3D Outdoors** with hillshading and **3D Satellite Streets** as Mapbox presets on web, Expo web, iOS and Android.
- Exported `downloadMapboxOfflineRegion` and `getMapboxOfflineRegionStatus` for native apps. Scripts and the example button share downloads and reuse saved regions.
- Added optional Mapbox providers for web, Expo web and native. Existing Google Maps usage is unchanged.
- Added `MapboxMapType`, `GoogleMapType`, and a switchable `mapType` with `showMapTypeControl` and `onMapTypeChange`.
- Mapbox Outdoors uses a dark navy route by default. Override it with `theme.map.outdoorsRouteColor` on web and native.
- Matched Mapbox waypoint pins and labels to Google Maps on each platform.
- Made 3D Outdoors the Mapbox default, including offline. Use `excludedMapTypes` to hide styles per provider.
- Kept Google Maps’ standard web style control by default. Use `showMapTypeControl` to opt into the layers picker.
- Added a provider switch to the native example’s style picker.
- Added a fullscreen native download manager, progress details, batch downloads and automatic selection among saved maps. Both 3D downloads include elevation tiles.
- Added native Mapbox offline region settings and an example for downloading, selecting and removing a saved area.
- Enabled Google Maps and Mapbox independently in the examples. The switch appears when both have credentials for the current platform.

## 1.0.5

- Native maps open at the nearest route position when a location is available. Later GPS fixes leave the camera in place.
- Native route pickers can stay open while a new route loads with `onSelectRoute(routeId, true)`. Embedded iOS maps stay attached behind the picker.

## 1.0.4

- Added the `react-route-profile/expo-web` entry point with responsive map controls, route selection, fullscreen views, and light and dark themes.
- Added inline elevation details and horizontal scrolling for long profiles in portrait. Surface tooltips preserve the selected elevation point.
- Synchronized the Expo web map camera with the profile cursor and shared camera and profile geometry with native.
- Added an Expo web example and regression coverage for profile sizing, controls, and interactions.

## 1.0.3

- Added native map insets and appearance options for controls, the elevation profile, and fullscreen overlays.
- Made the route picker available on embedded maps and added a dismissal callback for host apps.
- Made the expanded elevation profile and route picker fullscreen.
- Added surface tooltips that preserve the selected elevation point and removed native waypoint callouts.

## 1.0.2

- Replaced the Expo intro image with a preview of the example route and elevation profile, with a centered map button and a landscape layout.
- Embedded the Android and iOS Simulator development-client QR codes in the README and documented how to refresh them.

## 1.0.1

- Publish the package README for the npm listing and include the standalone Native guide in the package.
- Document publishing directly from the package directory with Bun.

## 1.0.0

### Native

- Added `react-route-profile/native` for iOS and Android with native Google Maps and an interactive elevation profile. The package root guides React Native callers to the native import.
- Added an edge-to-edge map that opens fullscreen by default, with configurable embedded mode, safe-area controls, and portrait and landscape layouts.
- Added compact profile details, a fullscreen elevation profile, and matching close controls. Long profiles scroll horizontally with a fixed left axis and a cursor that follows scroll position. The elevation line stays above the surface and route strips.
- Synchronized profile gestures, waypoint taps, and map taps. The moving marker follows route geometry and the camera smooths short lateral changes while recentering on sustained turns.
- Added host-supplied location, nearest-route selection, a combined green marker for nearby positions, and a center button that resets profile selection.
- Added a host-rendered route picker. Route selection and recentering are available from the fullscreen map and expanded profile.
- Added an Expo tutorial with the package version, a tappable satellite preview, routes 01, 03, and 20, a sample on-route location, and app icons for both platforms.
- Added EAS development-client scripts for the Android APK and iOS Simulator. The clients load the example from Metro.

### Web

- Removed the outline shown when clicking the elevation chart while retaining keyboard focus indicators.
- Added Web and Native manuals to the Vite example with direct links for each guide. The Native guide includes Expo build QR codes and explains simulator support and Metro setup.

### Shared library and tooling

- Moved the library and examples into a Bun workspace with a single lockfile. Updated dependencies and documented Bun commands for development, examples, checks, and packaging.
- Shared route preparation, profile detail formatting, themes, translations, waypoint artwork, surface textures, sample routes, and tutorial content. Distance formatting carries rounded meters into the next kilometer.
- Packaged the web and native entry points, ESM and CommonJS builds, TypeScript declarations, web CSS, and the elevation CLI from one package.
- Made elevation CLI errors actionable and documented that omitting `--out` writes elevation data into the input file.
- Added automated tests for Web, Native, shared route and profile logic, and the elevation CLI. The coverage command checks for at least 90% line and function coverage across the library and CLI.
