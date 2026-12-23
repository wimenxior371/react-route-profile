import { describe, expect, test } from "bun:test";
import { availableProviders } from "../packages/example-route/providers";
import { hasGoogleMaps } from "../example-native/googleConfig";
import { buildMarkerIcon } from "../packages/react-route-profile/src/components/icons/buildMarkerIcon";
import {
  computeMinMax, computeRoundedDomainAndTicks, findNearestPoint,
  findNearestPointByCoordinates, getMaxDistance, getPointsWithElevation,
  getTicksForDistance, getNearestSampleIndex, isCloseCheck,
} from "../packages/react-route-profile/src/components/RouteMap/ElevationChart/utils";
import { getFeatures, getLinePositions, getRouteLines, getRouteMarkers, toPosition } from "../packages/react-route-profile/src/geojson";
import { prepareRoute } from "../packages/react-route-profile/src/prepareRoute";
import { getProfileDetails } from "../packages/react-route-profile/src/profileDetails";
import { en } from "../packages/react-route-profile/src/i18n/translations/en";
import { clampSegment, formatSegmentLabel, getMarkerAtDistance, getSegmentAtDistance } from "../packages/react-route-profile/src/profileSegments";
import { getResponsiveRouteMapTheme } from "../packages/react-route-profile/src/responsiveTheme";
import { theme } from "../packages/react-route-profile/src/theme";
import { points, route } from "./fixture";

describe("route and elevation data", () => {
  test("reads supported GeoJSON and skips malformed geometry", () => {
    expect(getFeatures({ features: false })).toEqual([]);
    expect(getFeatures({ features: [null, {}] })).toEqual([{}]);
    expect(toPosition(null)).toBeUndefined();
    expect(toPosition([45, Infinity])).toBeUndefined();
    expect(toPosition([45, 20, 30])).toEqual([45, 20]);
    expect(getLinePositions(null)).toEqual([]);
    expect(getRouteLines({ features: [
      { geometry: { type: "MultiLineString", coordinates: [[[20, 10], [21, 11]], [[20, 20]]] } },
      { geometry: { type: "Point", coordinates: [0, 90] } },
    ] })).toEqual([[[20, 10], [21, 11]]]);
    expect(getRouteMarkers({ features: [{ geometry: { type: "Point", coordinates: [] } }] })).toEqual([]);
    expect(getRouteMarkers(route.geoJson).map(({ coordinate, name, first, last }) => [coordinate, name, first, last]))
      .toEqual([
        [{ latitude: 48, longitude: 20 }, "Start", true, false],
        [{ latitude: 49, longitude: 21 }, "Ridge", false, false],
        [{ latitude: 50, longitude: 22 }, "Finish", false, true],
      ]);
  });

  test("sorts elevation samples without modifying the supplied route and ignores invalid samples", () => {
    const input = [points[2], { ...points[1], elevation: NaN }, points[0], points[1]];
    const fromGeoJson = getPointsWithElevation({ geoJson: { features: [
      { geometry: { type: "LineString" }, properties: { elevationProfile: {} } },
      { geometry: { type: "LineString" }, properties: { elevationProfile: { points: input } } },
    ] } });
    expect(input[0]).toBe(points[2]);
    expect(fromGeoJson).toEqual(points);
    expect(getPointsWithElevation({ geoJson: {} })).toEqual([]);
    expect(getMaxDistance(fromGeoJson)).toBe(4000);
    expect(getMaxDistance([])).toBe(0);
  });

  test("calculates elevation padding and axes for empty, flat, and changing terrain", () => {
    expect(computeMinMax([])).toEqual([0, 0]);
    expect(computeMinMax([{ elevation: 42 }])).toEqual([32, 52]);
    expect(computeMinMax(points)).toEqual([395, 820]);
    const [min, max, ticks] = computeRoundedDomainAndTicks([395, 820]);
    expect(min).toBeLessThan(395);
    expect(max).toBeGreaterThan(820);
    expect(ticks[0]).toBe(min);
    expect(ticks[ticks.length - 1]).toBe(max);
    expect(computeRoundedDomainAndTicks([395, 820], true)[0]).toBe(min - 20);
    expect(getTicksForDistance(4100)).toEqual([0, 2000, 4000, 4100]);
    expect(getTicksForDistance(0)).toEqual([0]);
    expect(getTicksForDistance(100, 0)).toEqual([]);
    expect(getTicksForDistance(Infinity)).toEqual([]);
  });

  test("snaps map and chart interactions to the nearest route samples", () => {
    expect(findNearestPoint(points, [49.2, 21.1])).toBe(points[1]);
    expect(findNearestPoint([], [0, 0])).toBeNull();
    expect(findNearestPointByCoordinates(prepareRoute(route.geoJson).lines[0], { lat: 49.2, lng: 21.1 })).toEqual({ lat: 49, lng: 21 });
    expect(findNearestPointByCoordinates([], { lat: 0, lng: 0 })).toBeNull();
    expect(getNearestSampleIndex(points, -1)).toBe(0);
    expect(getNearestSampleIndex(points, 1100)).toBe(1);
    expect(getNearestSampleIndex(points, 2200)).toBe(1);
    expect(getNearestSampleIndex(points, 9999)).toBe(2);
    expect(getNearestSampleIndex([], 1000)).toBeNull();
  });

  test("prepares route lines, samples, and valid waypoints together", () => {
    const { features } = route.geoJson as { features: object[] };
    const prepared = prepareRoute({ features: [
      ...features,
      { geometry: { type: "Point", coordinates: [null, 49] } },
      { geometry: { type: "LineString", coordinates: [[10, 20], [11, 21]] } },
    ] });
    expect(prepared.lines).toEqual([[[20, 48], [21, 49], [22, 50]], [[10, 20], [11, 21]]]);
    expect(prepared.waypoints.map(({ name }) => name)).toEqual(["Start", "Ridge", "Finish"]);
    expect(prepared.points).toEqual(points);
    expect(prepared.maxDistance).toBe(4000);
    expect(prepared.elevationRange).toEqual([395, 820]);
    expect(prepareRoute({ features: features.slice(1) }).markers).toEqual([]);
    expect(prepareRoute({})).toEqual({ lines: [], waypoints: [], points: [], markers: [], maxDistance: 0, elevationRange: [0, 0] });
  });

  test("formats profile details using the selected sample for every field", () => {
    const { markers } = prepareRoute(route.geoJson);
    const details = getProfileDetails(points[1], route, markers, en);
    expect(details).toMatchObject({
      distance: "2 km 200 m",
      elevationLabel: "Elevation",
      elevation: "800 m",
      waypoint: "Ridge",
      surface: { name: "Asphalt", range: "(0 km - 2.4 km)" },
      segment: { id: "A12", range: "(0 km - 4 km)" },
    });
    expect(getProfileDetails({ distance: 1999.6, elevation: 42.8 }, {}, [], en)).toMatchObject({
      distance: "2 km 0 m",
      elevation: "43 m",
      waypoint: undefined,
      surface: undefined,
      segment: undefined,
    });
  });

  test("anchors waypoint labels and segment details to the route", () => {
    const { markers } = prepareRoute(route.geoJson);
    expect(markers.map(({ name }) => name)).toEqual(["Ridge", "Finish"]);
    expect(getMarkerAtDistance(markers, 2500)?.name).toBe("Ridge");
    expect(getMarkerAtDistance(markers, 2501)).toBeUndefined();
    expect(isCloseCheck(markers[0], markers[1])).toBe(false);
    expect(isCloseCheck(markers[0], markers[1], 2000)).toBe(true);
    expect(isCloseCheck(markers[0])).toBeUndefined();
    expect(clampSegment([6000, -10], 4000)).toEqual([0, 4000]);
    expect(clampSegment([5000, 6000], 4000)).toEqual([4000, 4000]);
    expect(getSegmentAtDistance(route.surface, 2000)).toBe(route.surface?.[0]);
    expect(getSegmentAtDistance(route.routes, 7000)).toBeUndefined();
    expect(getSegmentAtDistance(undefined, 7000)).toBeUndefined();
    expect(formatSegmentLabel([2400, 0])).toBe("(0 km - 2.4 km)");
  });
});

test("uses shared marker artwork and scales theme labels across orientations", () => {
  const marker = decodeURIComponent(buildMarkerIcon("#222", "white"));
  expect(marker).toStartWith("data:image/svg+xml,<svg");
  expect(marker).toContain('fill="#222"');
  expect(marker).toContain('fill="white"');

  const custom = { map: { markerLabelFontSize: 30 }, markerShape: { text: { fontSize: 20 } } };
  const wide = getResponsiveRouteMapTheme({ isHorizontal: true, width: 1600, height: 900, theme: custom });
  const narrow = getResponsiveRouteMapTheme({ isHorizontal: false, width: 360, height: 640, theme: custom });
  expect(wide.map.markerLabelFontSize).toBe(30);
  expect(wide.map.markerLabelFontWeight).toBe(theme.map.markerLabelFontWeight);
  expect(narrow.map.markerLabelFontSize).toBeLessThan(30);
  expect(narrow.map.markerLabelFontWeight).toBe("400");
  expect(narrow.markerShape.text.fontSize).toBeLessThan(20);
  expect(narrow.chart.yAxisWidth).toBeGreaterThanOrEqual(48);
});

test("examples use configured map providers and respect the current native platform", () => {
  const ids = (mapbox: boolean, google: boolean) => availableProviders(mapbox, google).map((p) => p.id);
  expect(ids(false, false)).toEqual([]);
  expect(ids(true, false)).toEqual(["mapbox"]);
  expect(ids(false, true)).toEqual(["google"]);
  expect(ids(true, true)).toEqual(["mapbox", "google"]);
  const config = { plugins: ["@rnmapbox/maps", ["react-native-maps", { iosGoogleMapsApiKey: "ios", androidGoogleMapsApiKey: " " }]] };
  expect(hasGoogleMaps(config, "ios")).toBe(true);
  expect(hasGoogleMaps(JSON.stringify(config), "android")).toBe(false);
  expect(hasGoogleMaps(JSON.stringify({ plugins: [["react-native-maps", { androidGoogleMapsApiKey: "android" }]] }), "android")).toBe(true);
  expect(hasGoogleMaps(undefined, "ios")).toBe(false);
  expect(hasGoogleMaps("bad", "android")).toBe(false);
});
