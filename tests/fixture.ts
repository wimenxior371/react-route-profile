import { SurfaceType, type RouteConfig } from "../packages/react-route-profile/src/types";

export const points = [
  { lat: 48, lng: 20, distance: 0, elevation: 415 },
  { lat: 49, lng: 21, distance: 2200, elevation: 800 },
  { lat: 50, lng: 22, distance: 4000, elevation: 650 },
];

const line = {
  type: "Feature",
  geometry: { type: "LineString", coordinates: [[20, 48], [21, 49], [22, 50]] },
  properties: { elevationProfile: { points: [points[2], points[0], points[1]] } },
};

export const route: RouteConfig = {
  id: "fixture",
  name: "Ridge",
  center: { lat: 49, lng: 21 },
  zoomHorizontal: 14,
  zoomVertical: 11,
  geoJson: {
    type: "FeatureCollection",
    features: [
      line,
      { geometry: { type: "Point", coordinates: [20, 48] }, properties: { name: "Start", first: true } },
      { geometry: { type: "Point", coordinates: [21, 49] }, properties: { name: "Ridge" } },
      { geometry: { type: "Point", coordinates: [22, 50] }, properties: { name: "Finish", last: true } },
    ],
  },
  surface: [
    { segment: [2400, 0], type: SurfaceType.Asphalt },
    { segment: [2400, 4000], type: SurfaceType.Natural },
  ],
  routes: [{ id: "A12", color: "#ace", segment: [0, 4000] }],
};
