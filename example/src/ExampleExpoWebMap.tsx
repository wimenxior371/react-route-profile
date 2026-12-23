import { exampleRoutes, sampleLocation } from "@rrp/example-route";
import { type MapType, RouteMap, type PartialTheme } from "react-route-profile/expo-web";

export default function ExampleExpoWebMap({ provider, mapType, onMapTypeChange, apiKey, height, theme }: {
  provider: "google" | import("react-route-profile").MapboxProvider;
  mapType: MapType;
  onMapTypeChange: (type: MapType) => void;
  apiKey: string;
  height: string;
  theme: PartialTheme;
}) {
  return <RouteMap provider={provider} mapType={mapType} showMapTypeControl={provider === "google" ? undefined : true} onMapTypeChange={onMapTypeChange}
    apiKey={apiKey} routes={exampleRoutes} userLocation={sampleLocation} height={height} theme={theme} />;
}
