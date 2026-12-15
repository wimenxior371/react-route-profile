# react-route-profile

An interactive Google map and elevation profile for React and React Native.

![Route map with elevation profile](README_screen.png)

## Install

```sh
bun add react-route-profile
npm install react-route-profile
pnpm add react-route-profile
yarn add react-route-profile
```

## React on the web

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

Use a Maps JavaScript API key authorized for the website hosting your app. The web component accepts apiKey, route, height, className, style, theme, and lang. The React entry also exports the theme, ThemeProvider, useTheme, and useMapHeader. The hook returns refHeader, isHeaderReady, headerHeight, and mapHeight for a sticky header layout.

## Expo web

In your Expo app’s web-specific file, import the browser map from the Expo web entry. Use a Maps JavaScript API key and pass your location when available. The portrait map has a route picker for multiple routes and a compact elevation profile with horizontal scrolling from ten stops.

```tsx
import { RouteMap } from "react-route-profile/expo-web";
import "react-route-profile/index.css";

<RouteMap apiKey={mapsJavaScriptKey} routes={routes} userLocation={userLocation} lang="en" />;
```

The web entry accepts a single `route` or a `routes` list. The list uses a built-in picker by default. To supply your own picker, pass `renderRoutePicker` and use the exported `RoutePickerProps` type. Pass `profileBottomInset` in pixels to position the embedded profile above an overlaid navigation bar. Use `onProfileFullscreenChange` to hide that navigation while the profile is fullscreen. Pass `colorScheme="light"` for a light profile, picker, and map controls. To reuse the same fullscreen dialog outside the map, wrap your picker content in the exported `RoutePickerDialog`.

## React Native and Expo

```sh
bunx expo install react-native-maps react-native-svg react-native-safe-area-context
```

Configure the Google Maps SDK keys for iOS and Android in your Expo app, then rebuild your development client. Install `react-route-profile` and import the native component from `react-route-profile/native`.

```tsx
import { RouteMap, type RouteConfig } from "react-route-profile/native";

<RouteMap route={route} lang="en" />;
```

The map opens fullscreen by default with safe-area controls. The [Native guide](NATIVE.md) covers Google Maps setup, route picking, location, elevation profile gestures, and the Expo example.

## Route data and theming

All entry points accept the same RouteConfig. Supply a GeoJSON FeatureCollection with a route LineString and optional Point waypoints. Coordinates use longitude, then latitude. Point properties can include name, first, and last. The elevation chart reads elevationProfile.points from the LineString’s properties. Each sample has lat, lng, distance in meters along the route, and elevation in meters. Surface and named route segments use distances in meters. Supported languages are en, sk, and de.

Pass a PartialTheme to customize colors, marker styles, line styles, and typography. The package exports the default theme as a starting point.

### Precompute elevation

```sh
bunx --bun --package react-route-profile fetch-elevation --in ./route.geojson --out ./route.elevation.json --samples 200 --key "$GOOGLE_MAPS_API_KEY"
```

Enable the Elevation API for the key. You can set GOOGLE_MAPS_API_KEY in the environment and omit --key. Omit --out to write elevationProfile back to the input file.

The repository contains a [Vite example](https://github.com/webinoo/react-route-profile/tree/main/example) and an [Expo example](https://github.com/webinoo/react-route-profile/tree/main/example-native) that use the same route.
