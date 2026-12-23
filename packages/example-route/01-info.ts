import type { RouteConfig, SurfaceType } from "react-route-profile";
import geoJson from "./01-gpx.json";
import { route03, route20 } from "./additional-routes";

export { availableProviders } from "./providers";
export { nativeTutorial, tutorial } from "./tutorial";

export const route01: RouteConfig = {
  id: "01",
  name: "Small Loop into Slovak Paradise",
  center: { lat: 48.9378005, lng: 20.516344004276277 },
  zoomHorizontal: 14,
  zoomVertical: 13,
  geoJson,
  surface: [
    { segment: [0, 2700], type: "asphalt" as SurfaceType },
    { segment: [2700, 4200], type: "compacted" as SurfaceType },
    { segment: [4200, 8500], type: "penetrated" as SurfaceType },
    { segment: [8500, 11000], type: "compacted" as SurfaceType },
    { segment: [11000, 14100], type: "asphalt" as SurfaceType },
    { segment: [14100, 17000], type: "natural" as SurfaceType },
    { segment: [17000, 18800], type: "asphalt" as SurfaceType },
  ],
  routes: [
    {
      id: "8854", color: "#ffed00", segment: [0, 900]
    },
    {
      id: "2711", color: "#009fe2", segment: [900, 5100]
    },
    {
      id: "5705", color: "#009640", segment: [5100, 12200]
    },
    {
      id: "014", color: "#e30212", segment: [12200, 17900]
    },
    {
      id: "2711", color: "#009fe2", segment: [17900, 18800]
    }
  ]
};
export { route03, route20 };
export const exampleRoutes = [route01, route03, route20] as const;

export const sampleLocation = { latitude: 48.93426, longitude: 20.520014 };
