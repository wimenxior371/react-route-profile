# react-route-profile

An interactive route map and elevation profile for React and React Native, with Mapbox and Google Maps.

![Route map with elevation profile](README_screen.png)

## Choose a provider

Use **Google Maps**, **Mapbox** or both. Each provider only needs its own credentials. Existing Google Maps apps can keep using `RouteMap` without a `provider` prop.

| Provider | React web and Expo web | React Native |
| --- | --- | --- |
| Mapbox | Pass a Mapbox provider with a public web token and a GL JS loader. | Pass a Mapbox provider with the native SDK and a public native token. |
| Google Maps | Pass the Maps JavaScript API key as `apiKey`. | Configure the Google Maps SDK key for each platform you build. |

The examples offer only configured providers. With both configured, they start in 3D Outdoors and show a provider switch. See the [example variables](https://github.com/wimenxior371/react-route-profile#example-access-tokens).

The package ships TypeScript declarations, ES modules and CommonJS builds for each entry point. Run `bun test` from the [repository](https://github.com/wimenxior371/react-route-profile/tree/main/tests) to run the web, native, shared and CLI tests.

## Install

```sh
bun add react-route-profile
npm install react-route-profile
pnpm add react-route-profile
yarn add react-route-profile
```

## Loading only what you use

The browser entries load the selected provider’s renderer on demand. To load the Mapbox SDK and its CSS together, see the [web example](../../example/src/App.tsx).

For a settings screen, import enums and preset lists from `react-route-profile/map-types`. This entry has no runtime dependencies. Use `googleMapTypes` and `mapboxMapTypes` on the web, or `nativeGoogleMapTypes` and `nativeMapboxMapTypes` on iOS and Android. For a native download manager, import the pack helpers from `react-route-profile/native/offline`. Existing imports from the map components’ entry points continue to work.

## Mapbox on the web

Both the React and Expo web entries accept the same Mapbox provider. Install `mapbox-gl` v3, import its CSS, and pass a loader so the SDK downloads only when selected. Use a dedicated public access token restricted to your site with `styles:read` and `fonts:read`. See [Mapbox token security](https://docs.mapbox.com/help/dive-deeper/how-to-use-mapbox-securely/#access-tokens).

```tsx
import { MapboxMapType, RouteMap, type MapboxProvider } from "react-route-profile";
import "react-route-profile/index.css";
import "mapbox-gl/dist/mapbox-gl.css";

const mapbox: MapboxProvider = {
  type: "mapbox",
  accessToken: import.meta.env.VITE_MAPBOX_ACCESS_TOKEN,
  load: () => import("mapbox-gl"),
  fitRoute: true,
};

<RouteMap provider={mapbox} route={route} mapType={MapboxMapType.Outdoors3D} />;
```

The optional `fitRoute` fits the route above the profile and uses the route zoom as a maximum. Omit it to use the configured center and zoom. To switch at runtime, pass `provider={useMapbox ? mapbox : "google"}` and supply the Google key as `apiKey`. Omitting `provider` preserves Google Maps. The [native guide](NATIVE.md) shows how to supply the native SDK.

## Switching map styles

The web, Expo web and native entries export separate `MapboxMapType` and `GoogleMapType` enums. Both providers use the same themed waypoint pins and labels on each platform.

On web, Google Maps uses its standard Map / Satellite bar by default, including when `mapType` is set. Set `showMapTypeControl={true}` to use the layers picker or `showMapTypeControl={false}` to hide both. A nonempty `excludedMapTypes` list selects the filtered layers picker unless controls are hidden. Expo web shows the standard Google bar in landscape by default. Pass `showMapTypeControl` for a layers button in both orientations.

On native, use `renderMapTypePicker` for an app-owned style dialog and pass `OverlayComponent={Modal}` from React Native for window-level fullscreen presentation. See the [native example](../../example-native/App.tsx).

For Mapbox and native maps, add `showMapTypeControl` to display the layers button. Omit `mapType` to let the component remember the selection for each provider while mounted. To control the selection from your app, pass both `mapType` and `onMapTypeChange`.

```tsx
import { useState } from "react";
import { MapboxMapType, RouteMap, type MapboxProvider, type RouteConfig } from "react-route-profile";

function TrailMap({ route, mapbox }: { route: RouteConfig; mapbox: MapboxProvider }) {
  const [style, setStyle] = useState(MapboxMapType.Outdoors3D);
  return <RouteMap route={route} provider={mapbox} mapType={style}
    excludedMapTypes={[MapboxMapType.Dark, MapboxMapType.Navigation]}
    showMapTypeControl onMapTypeChange={setStyle} />;
}
```

- Choose **3D Satellite Streets** (`MapboxMapType.SatelliteStreets3D`) or **3D Outdoors** (`MapboxMapType.Outdoors3D`) for [Mapbox terrain](https://docs.mapbox.com/mapbox-gl-js/example/add-terrain/). 3D Outdoors adds [hillshading](https://docs.mapbox.com/mapbox-gl-js/example/hillshade/) to make ridges and valleys easier to see. Both start at a 55° pitch with 1.5× vertical exaggeration and support [native offline downloads](NATIVE.md#offline-mapbox-regions). Web maps load elevation online. The arrows turn the view by 30°. The **N** compass restores north-up while preserving zoom and tilt. Toggle **A** to face the direction of the next 1.5 km of route from the selected position. Turning manually or pressing **N** switches automatic heading off.
- Choose a [route line style](#route-line-styles) independently of the basemap.
- While dragging the profile, the marker follows each selection. The camera ignores shifts of up to 1.5 m and automatic heading changes of up to 5.4° (3% of the 50 m tracking range and a 180° turn). Small changes accumulate, so gradual turns still register. Manual rotation and north reset remain immediate.
- Mapbox defaults to `MapboxMapType.Outdoors3D`. Use `provider.styleURL` for a custom style when no preset is selected.
- On web and Expo web, `MapboxMapType.RouteOnly` draws the route, waypoints and location on a plain background. It still uses Mapbox GL and your public token. The style has no basemap sources and requires no hosted style file.
- Google defaults to `GoogleMapType.Satellite`. Choose `Roadmap`, `Terrain`, or `Hybrid` for other basemaps. Native also supports `None`.
- Pass `excludedMapTypes` with the active provider’s enum values. For example, `excludedMapTypes={[GoogleMapType.Hybrid]}` hides Hybrid. An unavailable selection falls back to the first visible style. Excluding all options hides the picker.
- For a custom picker, `mapboxMapTypes` and `googleMapTypes` list the available enum values as `id` with a display `label`. Apply the same filter to any separate style menu your app renders.

### Show only selected styles

To offer only the two terrain styles, derive the exclusions from the full preset list. Import from `react-route-profile/expo-web` or `react-route-profile/native` for those targets.

```tsx
import { MapboxMapType, mapboxMapTypes, RouteMap } from "react-route-profile";

const tripStyles: MapboxMapType[] = [MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D];
const hidden = mapboxMapTypes.map(({ id }) => id).filter(id => !tripStyles.includes(id));

<RouteMap provider={mapbox} route={route} showMapTypeControl excludedMapTypes={hidden} />;
```

`excludedMapTypes` filters the picker. It leaves saved maps on the device. For native downloads, pass the styles you **want to save** to [the batch download function](#download-and-switch-between-styles).

## Route line styles

`RouteMap` accepts `routeLineStyle` on web, Expo web, iOS and Android. Import `RouteLineStyle` from the same entry point as `RouteMap`. Omit the prop to follow the active provider’s default.

| Value | Default provider | Result |
| --- | --- | --- |
| `RouteLineStyle.Solid` | Google Maps | A single blue line, with no surface pattern or centerline. |
| `RouteLineStyle.Textured` | Mapbox | A dark outline with surface patterns and a 1 px white centerline on asphalt. |

```tsx
import { RouteLineStyle, RouteMap } from "react-route-profile";

// Show surface types on Google Maps.
<RouteMap route={route} apiKey={mapsJavaScriptKey} routeLineStyle={RouteLineStyle.Textured} />;

// Show the original blue line on any Mapbox style.
<RouteMap route={route} provider={mapbox} routeLineStyle={RouteLineStyle.Solid} />;
```

Supply `route.surface` with distance ranges in meters, for example `[{ segment: [0, 1000], type: SurfaceType.Asphalt }]`. Mapbox uses bundled profile textures. Google Maps uses matching vector strokes, so the patterns look slightly different. Unspecified sections show the base line. On 3D Mapbox maps these sections also keep the white centerline in textured mode.

Change the prop at runtime without changing the elevation profile, basemap or offline download. The web example has a **Route line** menu. In the native example, open **Map style** and toggle **Surface textures**.

## Google Maps on the web

```tsx
import { RouteMap, SurfaceType, type RouteConfig } from "react-route-profile";
import "react-route-profile/index.css";
import geoJson from "./route.geojson.json";

const route: RouteConfig = {
  id: "01",
  name: "Sample route",
  center: { lat: 48.9, lng: 20.5 },
  zoomHorizontal: 14,
  zoomVertical: 12,
  geoJson,
  surface: [{ segment: [0, 1000], type: SurfaceType.Asphalt }],
  routes: [{ id: "A12", color: "green", segment: [0, 1000] }],
};

<RouteMap apiKey={mapsJavaScriptKey} route={route} height="100dvh" lang="en" />;
```

Use a Maps JavaScript API key authorized for the website hosting your app. Use `mapType={GoogleMapType.Terrain}` to select terrain. Existing Google map type strings remain supported. The web component also accepts apiKey, route, height, className, style, theme, and lang. The React entry also exports the theme, ThemeProvider, useTheme, and useMapHeader. The hook returns refHeader, isHeaderReady, headerHeight, and mapHeight for a sticky header layout.

## Expo web

In your Expo app’s web-specific file, import the browser map from the Expo web entry. Use the same Mapbox provider as on web or supply a Google Maps JavaScript API key. Pass your location when available. The center button appears when a location is available. The route picker appears for multiple routes. Both work in portrait, landscape and fullscreen. Short landscape screens use a smaller elevation profile.

```tsx
import { RouteMap } from "react-route-profile/expo-web";
import "react-route-profile/index.css";

<RouteMap apiKey={mapsJavaScriptKey} routes={routes} userLocation={userLocation} showMapTypeControl lang="en" />;
```

The web entry accepts a single `route` or a `routes` list. The list uses a built-in picker by default. To supply your own picker, pass `renderRoutePicker` and use the exported `RoutePickerProps` type. Pass `profileBottomInset` in pixels to keep the profile and attribution above a floating navigation bar while the map fills its container. Fullscreen ignores this inset. Use `onProfileFullscreenChange` to hide that navigation while the profile is fullscreen. Pass `colorScheme="light"` for a light profile, picker, and map controls. The default list opens inside the map. When using `renderRoutePicker`, the app supplies any dialog and manages its focus and dismissal.

Use `renderMapTypePicker` to keep the layers button and supply your own dialog. It receives the same `MapTypePickerProps` as native. Render the available `options`, mark `current?.id`, call `select(id)` to choose and close, or call `onDismiss()` to cancel. Opening the dialog pauses playback. To replace the button too, use `renderMapTypeControl={(pause) => <MyLayersButton onOpen={pause} />}`. This takes precedence over the built-in picker.

## React Native and Expo

```sh
bunx expo install react-native-maps react-native-svg react-native-safe-area-context
```

[Configure Mapbox](NATIVE.md#configure-mapbox) or [Google Maps](NATIVE.md#configure-google-maps), then rebuild your development client. Import the native component from `react-route-profile/native`.

```tsx
import { RouteMap, type RouteConfig } from "react-route-profile/native";

<RouteMap route={route} lang="en" />;
```

The map opens fullscreen by default with safe-area controls. The [Native guide](NATIVE.md) covers Google Maps setup, route picking, location, elevation profile gestures, and the Expo example.

### Download an offline Mapbox region

Offline downloads are available for Mapbox on iOS and Android. Web and Expo web load maps online. Call the helper with a [native Mapbox provider](NATIVE.md#configure-mapbox) before mounting the map. Each pack covers one preset, bounding box and zoom range. The two 3D presets include elevation tiles and use separate packs from their 2D versions.

```ts
import { MapboxMapType } from "react-route-profile/map-types";
import {
  downloadMapboxOfflineRegion, type MapboxOfflineRegion, type MapboxProvider,
} from "react-route-profile/native/offline";

const region: MapboxOfflineRegion = {
  bounds: { west: 20.2, south: 48.75, east: 20.69, north: 49.06 },
  minZoom: 0,
  maxZoom: 14,
  mapType: MapboxMapType.Outdoors3D,
};

export function saveTripMap(provider: MapboxProvider, region: MapboxOfflineRegion) {
  return downloadMapboxOfflineRegion(provider, region, {
    onProgress(percent, details) {
      console.log(percent + "%", details.bytes, details.completedResourceCount, details.requiredResourceCount);
    },
  });
}
```

`await saveTripMap(provider, region)` resolves to `{ name, bytes, reused }` when the region is ready. Complete packs return `reused: true` and concurrent requests share one download. Call `getMapboxOfflineRegionStatus(provider, region)` to check availability without starting a transfer. The [offline guide](NATIVE.md#download-a-region-from-code) shows how to display the saved region and handle errors.

### Download and switch between styles

Use the region above for its bounds and zoom levels. The third argument selects the presets for the batch. Omit it to save just 3D Outdoors. Each distinct style downloads once, in sequence.

```tsx
import { downloadMapboxOfflineRegions, getDownloadedMapboxRegions, RouteMap } from "react-route-profile/native";

async function downloadTripStyles(provider: MapboxProvider) {
  const styles = [MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D];
  await downloadMapboxOfflineRegions(provider, region, styles, {
    onProgress(overall, { mapType, percentage, bytes }) {
      console.log(overall + "% total", mapType, percentage + "%", bytes);
    },
  });
  return getDownloadedMapboxRegions(provider, region);
}
```

Store the returned list in app state as `saved`. On launch or after removal, call `getDownloadedMapboxRegions(provider, region)` directly to find **all** completed styles for those exact bounds and zooms without starting a download.

```tsx
<RouteMap route={route} showMapTypeControl
  provider={{ ...provider, offlineRegions: offline ? saved : undefined }}
  excludedMapTypes={[MapboxMapType.Dark]} />
```

A nonempty `offlineRegions` list limits the picker to saved styles and the camera to the area. The map keeps the current style if saved and visible, otherwise it picks the first visible saved preset, starting with 3D Outdoors. An empty list or `undefined` restores the online choices. This setting leaves network access unchanged. See the native guide for [status checks](NATIVE.md#download-a-region-from-code) and [removal](NATIVE.md#remove-a-saved-style).

## Profile controls

On web and native, use the chevron beside the profile fullscreen button to collapse the chart to its header or restore it. Fullscreen stays available when the chart is collapsed. Closing fullscreen restores the previous view.

### Route playback

Press **Play** in the profile header to fly along the route. Playback and waypoint flights zoom in to level 15 (Mapbox 14) unless you’re already closer. Native and Expo web use the same rule when you tap or drag the profile. Offline map limits still apply. The camera turns toward the route ahead on maps that support rotation. **Pause** keeps the current position. Press **Play** at the finish to start over.

**Previous** and **Next** fly to the preceding or following waypoint, including the start and finish. Playback resumes when the camera arrives and stops at the finish. Reduce Motion skips the flight.

The speed button cycles through **1×**, **1.5×** and **2×**. You can change speed while playing. At 1×, the preview covers 500 meters per second, or one kilometer every two seconds. At 1.5× it covers 750 meters per second and at 2× it covers one kilometer per second. These times exclude the initial flight and waypoint transitions.

## Route data and theming

All entry points accept the same RouteConfig. Supply a GeoJSON FeatureCollection with a route LineString and optional Point waypoints. Coordinates use longitude, then latitude. Point properties can include name, first, and last. The elevation chart reads elevationProfile.points from the LineString’s properties. Each sample has lat, lng, distance in meters along the route, and elevation in meters. Surface and named route segments use distances in meters. Supported languages are en, sk, and de.

To open a route at an intersection, pass the matching elevation sample’s `distance` in meters as `route.profileDistance`. Use the exact value, including `0` for a sample at the start. This distinguishes repeat visits to the same coordinates on a loop.

```tsx
<RouteMap apiKey={mapsJavaScriptKey} route={{ ...route, profileDistance: sample.distance }} />
```

The map centers on the sample and selects it in the profile on opening or when the distance changes. You can then pan or select another point. Clear the value and set it again to revisit the same sample. A match takes precedence over Mapbox `fitRoute` and the initial native location. Without an exact match, the normal opening behavior applies.

To start a flyover at the selected sample, set `autoPlay` on the route.

```tsx
<RouteMap apiKey={mapsJavaScriptKey} route={{ ...route, profileDistance: sample.distance, autoPlay: true }} />
```

If the pin is between elevation samples, also pass `profileWaypoint`. This is the zero-based index among valid GeoJSON Point features in route order. Use the nearest sample’s distance for `profileDistance`. Two waypoint indices can select different pins at the same profile distance. A missing or mismatched index falls back to the sample.

```tsx
<RouteMap apiKey={mapsJavaScriptKey}
  route={{ ...route, profileDistance: sample.distance, profileWaypoint: waypointIndex, autoPlay: true }} />
```

The map opens with the pivot paused at the selection. Playback starts after the camera has held the target for 600 ms. Omit `profileDistance` to start at the beginning. A distance without an exact match leaves playback paused. Selecting the finish keeps the pivot there. Changing the route or the selected distance starts a new preview. Rerendering the same selection preserves a manual pause. Set `autoPlay` to `false` to pause, then back to `true` to replay the selection.

Pass a PartialTheme to customize colors, marker styles, line styles, and typography. The package exports the default theme as a starting point.

The solid line defaults to blue. The textured outline defaults to the profile header’s dark navy. Set `theme.colors.primaryMuted` to customize either color across providers. Set `theme.map.outdoorsRouteColor` to override it specifically on Mapbox Outdoors and 3D Outdoors.

```tsx
<RouteMap provider={mapbox} route={route} mapType={MapboxMapType.Outdoors}
  theme={{ map: { outdoorsRouteColor: "#7c3aed" } }} />
```

### Precompute elevation

```sh
bunx --bun --package react-route-profile fetch-elevation --in ./route.geojson --out ./route.elevation.json --samples 200 --key "$GOOGLE_MAPS_API_KEY"
```

Enable the Elevation API for the key. You can set GOOGLE_MAPS_API_KEY in the environment and omit --key. Omit --out to write elevationProfile back to the input file.

The repository contains a [Vite example](https://github.com/wimenxior371/react-route-profile/tree/main/example) and an [Expo example](https://github.com/wimenxior371/react-route-profile/tree/main/example-native) that use the same route.
