import "react-route-profile/index.css";
import "mapbox-gl/dist/mapbox-gl.css";
import { lazy, Suspense } from "react";
import { type MapType, RouteMap } from "react-route-profile";
import type { PartialTheme } from "react-route-profile";
import styles from "./App.module.css";
import { route01 } from "@rrp/example-route";

const ExpoWebMap = lazy(() => import("./ExampleExpoWebMap"));
const showExpoWeb = new URLSearchParams(window.location.search).get("platform") === "expo-web";

interface ExampleMapProps {
  provider: "google" | import("react-route-profile").MapboxProvider;
  mapType: MapType;
  onMapTypeChange: (type: MapType) => void;
  apiKey: string;
  mapHeight: string;
  theme: PartialTheme;
}

export const ExampleMap = ({ provider, mapType, onMapTypeChange, apiKey, mapHeight, theme }: ExampleMapProps) => {
  return (
    <section className={styles.mapSection}>
      {showExpoWeb ? (
        <Suspense>
          <ExpoWebMap provider={provider} mapType={mapType} onMapTypeChange={onMapTypeChange} apiKey={apiKey} height={mapHeight} theme={theme} />
        </Suspense>
      ) : (
        <RouteMap provider={provider} mapType={mapType} showMapTypeControl={provider === "google" ? undefined : true} onMapTypeChange={onMapTypeChange}
          apiKey={apiKey} route={route01} height={mapHeight} theme={theme} />
      )}
    </section>
  );
};
