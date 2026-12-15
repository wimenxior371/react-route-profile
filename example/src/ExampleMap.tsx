import "react-route-profile/index.css";
import { lazy, Suspense } from "react";
import { RouteMap } from "react-route-profile";
import type { PartialTheme } from "react-route-profile";
import styles from "./App.module.css";
import { route01 } from "@rrp/example-route";

const ExpoWebMap = lazy(() => import("./ExampleExpoWebMap"));
const showExpoWeb = new URLSearchParams(window.location.search).get("platform") === "expo-web";

interface ExampleMapProps {
  apiKey: string;
  mapHeight: string;
  theme: PartialTheme;
}

export const ExampleMap = ({ apiKey, mapHeight, theme }: ExampleMapProps) => {
  return (
    <section className={styles.mapSection}>
      {showExpoWeb ? (
        <Suspense>
          <ExpoWebMap apiKey={apiKey} height={mapHeight} theme={theme} />
        </Suspense>
      ) : (
        <RouteMap apiKey={apiKey} route={route01} height={mapHeight} theme={theme} />
      )}
    </section>
  );
};
