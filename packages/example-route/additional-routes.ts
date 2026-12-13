import type { RouteConfig, SurfaceType } from "react-route-profile";
import geoJson03 from "./03-gpx.json";
import geoJson20 from "./20-gpx.json";

export const route03: RouteConfig = {
  id: "03",
  name: "Around Slovak Paradise",
  center: { lat: 48.906572, lng: 20.4258075 },
  zoomHorizontal: 12,
  zoomVertical: 11,
  geoJson: geoJson03,
  surface: [
    { segment: [0, 1600], type: "asphalt" as SurfaceType },
    { segment: [1600, 4600], type: "natural" as SurfaceType },
    { segment: [4600, 42000], type: "asphalt" as SurfaceType },
    { segment: [42000, 42900], type: "compacted" as SurfaceType },
    { segment: [42900, 50000], type: "asphalt" as SurfaceType },
    { segment: [50000, 52800], type: "penetrated" as SurfaceType },
    { segment: [52800, 56000], type: "compacted" as SurfaceType },
    { segment: [56000, 56800], type: "penetrated" as SurfaceType },
    { segment: [56800, 63200], type: "compacted" as SurfaceType },
    { segment: [63200, 77800], type: "asphalt" as SurfaceType },
    { segment: [77800, 78500], type: "natural" as SurfaceType },
    { segment: [78500, 79500], type: "compacted" as SurfaceType },
    { segment: [79500, 83400], type: "asphalt" as SurfaceType },
  ],
  routes: [
    {
      id: "2711",
      color: "#009fe2",
      segment: [0, 900],
    },
    {
      id: "014",
      color: "#e30212",
      segment: [900, 15700],
    },
    {
      id: "2703",
      color: "#009fe2",
      segment: [15700, 36300],
    },
    {
      id: "5702",
      color: "#009640",
      segment: [36300, 42500],
    },
    {
      id: "2712",
      color: "#009fe2",
      segment: [42500, 45500],
    },
    {
      id: "021",
      color: "#e30212",
      segment: [45500, 56600],
    },
    {
      id: "2852",
      color: "#009fe2",
      segment: [56600, 64700],
    },
    {
      id: "2855",
      color: "#009640",
      segment: [64700, 69300],
    },
    {
      id: "2711",
      color: "#6f6f6f",
      segment: [69300, 74300],
    },
    {
      id: "2711",
      color: "#009fe2",
      segment: [74300, 83500],
    },
  ],
};

export const route20: RouteConfig = {
  id: "20",
  name: "Sans Souci",
  center: { lat: 48.95993207425918, lng: 20.575 },
  zoomHorizontal: 13,
  zoomVertical: 13,
  geoJson: geoJson20,
  surface: [
    { segment: [0, 3100], type: "asphalt" as SurfaceType },
    { segment: [3100, 5200], type: "concrete" as SurfaceType },
    { segment: [5200, 7000], type: "asphalt" as SurfaceType },
    { segment: [7000, 12200], type: "concrete" as SurfaceType },
    { segment: [12200, 14000], type: "compacted" as SurfaceType },
    { segment: [14000, 16000], type: "concrete" as SurfaceType },
    { segment: [16000, 16300], type: "compacted" as SurfaceType },
    { segment: [16300, 16700], type: "concrete" as SurfaceType },
    { segment: [16700, 16900], type: "penetrated" as SurfaceType },
    { segment: [16900, 20100], type: "asphalt" as SurfaceType },
  ],
  routes: [
    {
      id: "014",
      color: "#e30212",
      segment: [0, 2000],
    },
    {
      id: "8854",
      color: "#ffed00",
      segment: [2000, 3100],
    },
    {
      id: "5705",
      color: "#009640",
      segment: [3100, 11000],
    },
    {
      id: "2711",
      color: "#009fe2",
      segment: [11000, 16700],
    },
    {
      id: "",
      color: "white",
      segment: [16700, 18700],
    },
    {
      id: "5705",
      color: "#009640",
      segment: [18700, 19300],
    },
    {
      id: "014",
      color: "#e30212",
      segment: [19300, 20100],
    },
  ],
};
