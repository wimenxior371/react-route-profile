import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { act, useEffect, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { document, mount, ResizeObserverStub, window } from "./dom";
import { points, route } from "./fixture";

let mapState = "success";
const setCamera = mock();
const setCenter = mock();
const setZoom = mock();
const addGeoJson = mock();
const removeFeature = mock();
const setMap = mock();
const setPosition = mock();
const setIcon = mock();
const removeListener = mock();
const resizeMap = mock();
let applyFeatureStyle: (feature: object) => { icon: { url: string; zIndex: number }; label: { text: string } };
let mouseMove: (event: object) => void;

mock.module("@googlemaps/react-wrapper", () => ({
  Status: { FAILURE: "failure" },
  Wrapper({ children, render }: { children: ReactNode; render: (status: string) => ReactNode }) {
    return mapState === "success" ? children : render(mapState);
  },
}));

class MapStub {
  data = {
    setStyle(style: typeof applyFeatureStyle) { applyFeatureStyle = style; },
    forEach(fn: (feature: object) => void) { fn({}); },
    remove: removeFeature,
    addGeoJson,
  };
  setOptions = setCamera;
  setCenter = setCenter;
  setZoom = setZoom;
  addListener(_event: string, callback: typeof mouseMove) {
    mouseMove = callback;
    return { remove: removeListener };
  }
}

class MarkerStub {
  setPosition = setPosition;
  setMap = setMap;
  setIcon = setIcon;
}
const google = { maps: {
  Map: MapStub,
  MapTypeId: { SATELLITE: "satellite" },
  MapTypeControlStyle: { HORIZONTAL_BAR: 1 },
  ControlPosition: { TOP_LEFT: 1 },
  SymbolPath: { CIRCLE: 0 },
  CollisionBehavior: { REQUIRED_AND_HIDES_OPTIONAL: "required" },
  event: { trigger: resizeMap },
  Marker: MarkerStub,
  Size: class {},
} };
const { RouteMap, useMapHeader, ThemeProvider, useTheme } = await import("../packages/react-route-profile/src/index");
const { I18nProvider, useI18n } = await import("../packages/react-route-profile/src/i18n");
const { HoverProvider, useHover, HoverStateChangeSource } = await import("../packages/react-route-profile/src/components/RouteMap/HoverContext");
const { prepareRoute } = await import("../packages/react-route-profile/src/prepareRoute");
const { GoogleMapCanvas } = await import("../packages/react-route-profile/src/components/RouteMap/GoogleMapCanvas");
const { ElevationTooltip } = await import("../packages/react-route-profile/src/components/RouteMap/ElevationChart/ElevationTooltip");
const { MarkerShape } = await import("../packages/react-route-profile/src/components/RouteMap/ElevationChart/MarkerShape");
const { useTriggerByXValue } = await import("../packages/react-route-profile/src/components/RouteMap/ElevationChart/useTriggerByXValue");

let view: ReturnType<typeof mount>;
beforeEach(() => {
  mapState = "success";
  Object.assign(window, { google, innerWidth: 1024, innerHeight: 768 });
  Object.assign(document, { fullscreenElement: null });
  for (const fn of [setCamera, setCenter, setZoom, addGeoJson, removeFeature, setMap, setPosition, setIcon, removeListener, resizeMap]) fn.mockClear();
  view = mount();
});

afterEach(async () => {
  await view.unmount();
});

test("localizes loading, missing credentials, and failed map requests", async () => {
  await view.render(<RouteMap route={route} apiKey="" lang="de" height={300} />);
  expect(view.container.textContent).toContain("API-Schlüssel fehlt");
  mapState = "loading";
  await view.render(<RouteMap route={route} apiKey="test" />);
  expect(view.container.textContent).toContain("Loading map");
  mapState = "failure";
  await view.render(<RouteMap route={route} apiKey="test" />);
  expect(view.container.textContent).toContain("Unable to load Google Maps API");
});

test("loads a route, applies point styles, and tracks a map hover", async () => {
  await view.render(<RouteMap route={route} apiKey="test" height={450} />);
  expect(addGeoJson).toHaveBeenCalledWith(route.geoJson);
  expect(removeFeature).toHaveBeenCalledTimes(1);
  expect(setCamera).toHaveBeenCalledWith({ center: route.center, zoom: 14 });
  expect(setCenter).toHaveBeenCalledWith(route.center);
  expect(resizeMap).toHaveBeenCalled();
  expect(setZoom).toHaveBeenCalledWith(14);
  expect(view.container.querySelector("path.recharts-line-curve")).toBeTruthy();

  const properties = (name: string, first: boolean, last: boolean) => ({
    getProperty: (key: string) => ({ name, first, last })[key],
  });
  const start = applyFeatureStyle(properties("Start", true, false));
  const finish = applyFeatureStyle(properties("Finish", false, true));
  const waypoint = applyFeatureStyle(properties("Ridge", false, false));
  expect([start.icon.zIndex, finish.icon.zIndex, waypoint.icon.zIndex]).toEqual([100, 100, 10]);
  expect(new Set([start.icon.url, finish.icon.url, waypoint.icon.url]).size).toBe(3);
  expect(waypoint.label.text).toBe("Ridge");

  await act(async () => mouseMove({}));
  expect(setPosition).not.toHaveBeenCalled();
  await act(async () => mouseMove({ latLng: { lat: () => 49, lng: () => 21 } }));
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 49, lng: 21 });
  await act(async () => mouseMove({ latLng: { lat: () => 50, lng: () => 22 } }));
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
  expect(setIcon).toHaveBeenCalled();

  await act(async () => {
    Object.assign(window, { innerWidth: 420, innerHeight: 900 });
    window.dispatchEvent(new window.Event("resize"));
  });
  expect(setCamera).toHaveBeenLastCalledWith({ center: route.center, zoom: 11 });
  await act(async () => {
    Object.assign(document, { fullscreenElement: view.container.querySelector("div div") });
    document.dispatchEvent(new window.Event("fullscreenchange"));
  });
  expect(view.container.querySelector("button")).toBeTruthy();
  await view.render(null);
  expect(setMap).toHaveBeenLastCalledWith(null);
  expect(removeListener).toHaveBeenCalled();
  expect(ResizeObserverStub.active.size).toBe(0);
});

test("expands the profile and restores scrolling when Escape is pressed", async () => {
  const features = (route.geoJson as { features: object[] }).features;
  const moreWaypoints = Array.from({ length: 15 }, (_, index) => ({
    geometry: { type: "Point", coordinates: [20 + index / 15, 48 + index / 15] },
    properties: { name: "Waypoint " + index },
  }));
  const longRoute = {
    ...route,
    geoJson: { features: [
      { ...features[0], properties: { elevationProfile: { points: points.map((point) => ({ ...point, distance: point.distance * 10 })) } } },
      ...moreWaypoints,
    ] },
  };
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<RouteMap route={longRoute} apiKey="test" />);
  const toggle = view.container.querySelector("button")!;
  expect(toggle.title).toBe("Expand route profile");
  await act(async () => toggle.click());
  expect(toggle.title).toBe("Minimize route profile");
  expect(view.container.textContent).toContain("Scroll to explore");
  expect(document.body.style.overflow).toBe("hidden");
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab" })); });
  expect(toggle.title).toBe("Minimize route profile");
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })); });
  expect(toggle.title).toBe("Expand route profile");
  expect(document.body.style.overflow).toBe("");
});

test("supports header sizing and scoped theme and language overrides", async () => {
  function Header() {
    const header = useMapHeader();
    const translations = useI18n();
    const theme = useTheme();
    return <header ref={header.refHeader} style={{ color: theme.colors.primary }}>
      {header.mapHeight + " " + translations.tooltip.elevation + " " + theme.markerShape.text.fontSize}
    </header>;
  }
  await view.render(<I18nProvider lang="sk"><ThemeProvider theme={{ colors: { primary: "#045" }, markerShape: { text: { fontSize: 17 } } }}><Header /></ThemeProvider></I18nProvider>);
  expect(view.container.textContent).toContain("calc(100dvh - 70px)");
  expect(view.container.textContent).toContain("17");
  expect(view.container.textContent).toContain("Prevýšenie");
  expect(view.container.querySelector("header")?.style.color).toBe("#045");
});

test("renders the profile tooltip for a sample and hides it when inactive", () => {
  const properties = {
    primary: "#000", accent: "#fff", markers: [{ distance: points[1].distance, name: "Ridge" }],
    surfaces: route.surface,
    routes: route.routes,
  };
  expect(renderToString(<ElevationTooltip {...properties} />)).toBe("");
  expect(renderToString(<ElevationTooltip {...properties} active payload={[]} />)).toBe("");
  const markup = renderToString(<ElevationTooltip {...properties} active label={8000}
    payload={[{ payload: points[1] }]} />);
  for (const part of ["2 km 200 m", "800", "Asphalt", "A12", "Ridge", "0 km - 2.4 km"]) expect(markup).toContain(part);
  expect(renderToString(<ElevationTooltip {...properties} active label={8000} payload={[{}]} />)).not.toContain("A12");
});

test("highlights the selected point and clears it through the hover provider", async () => {
  let hoverControls: ReturnType<typeof useHover>;
  function Controls() {
    hoverControls = useHover();
    return null;
  }
  await view.render(<HoverProvider><Controls /><GoogleMapCanvas route={route} lines={prepareRoute(route.geoJson).lines} height={300} isHorizontal /></HoverProvider>);
  await act(async () => hoverControls.setHover({ lat: 49, lng: 21, source: HoverStateChangeSource.Chart }));
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 49, lng: 21 });
  await act(async () => hoverControls.clearHover());
  expect(setMap).toHaveBeenLastCalledWith(null);
});

test("renders waypoint labels and guides to a sample selected by distance", async () => {
  expect(renderToString(<svg><MarkerShape /></svg>)).toBe("<svg></svg>");
  const markup = renderToString(<svg><MarkerShape cx={30} cy={40} name="Ridge Point" /></svg>);
  expect(markup).toContain("Ridge");
  expect(markup).toContain("Point");
  function Trigger() {
    const { activePoint, triggerByXValue, clearActiveIndex } = useTriggerByXValue(points);
    useEffect(() => { triggerByXValue(2260); }, [triggerByXValue]);
    return <button onClick={clearActiveIndex}>{activePoint?.distance ?? "None"}</button>;
  }
  await view.render(<Trigger />);
  expect(view.container.textContent).toBe("2200");
  await act(async () => view.container.querySelector("button")!.click());
  expect(view.container.textContent).toBe("None");
});
