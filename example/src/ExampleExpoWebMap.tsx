import { exampleRoutes, sampleLocation } from "@rrp/example-route";
import { type MapType, type RouteLineStyle, RouteMap, type PartialTheme } from "react-route-profile/expo-web";

export default function ExampleExpoWebMap({ provider, mapType, routeLineStyle, onMapTypeChange, apiKey, height, theme }: {
  provider: "google" | import("react-route-profile").MapboxProvider;
  mapType: MapType;
  routeLineStyle: RouteLineStyle;
  onMapTypeChange: (type: MapType) => void;
  apiKey: string;
  height: string;
  theme: PartialTheme;
}) {
  return <RouteMap provider={provider} routeLineStyle={routeLineStyle} mapType={mapType} showMapTypeControl={provider === "google" ? undefined : true} onMapTypeChange={onMapTypeChange}
    apiKey={apiKey} routes={exampleRoutes} userLocation={sampleLocation} height={height} theme={theme} />;
}
