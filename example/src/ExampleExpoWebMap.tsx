import { exampleRoutes, sampleLocation } from "@rrp/example-route";
import { RouteMap, type PartialTheme } from "react-route-profile/expo-web";

export default function ExampleExpoWebMap({ apiKey, height, theme }: {
  apiKey: string;
  height: string;
  theme: PartialTheme;
}) {
  return <RouteMap apiKey={apiKey} routes={exampleRoutes} userLocation={sampleLocation} height={height} theme={theme} />;
}
