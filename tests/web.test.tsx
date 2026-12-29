import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { act, useEffect, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { document, expectDelayedPlayback, mount, ResizeObserverStub, window } from "./dom";
import { points, route } from "./fixture";

let mapState = "success";
const setCamera = mock();
const setCenter = mock();
const setZoom = mock();
const moveCamera = mock();
const addGeoJson = mock();
const removeFeature = mock();
const setMap = mock();
const setPosition = mock();
const setIcon = mock();
const removeListener = mock();
const resizeMap = mock();
let applyFeatureStyle: (feature: object) => { strokeColor: string; icon: { url: string; zIndex: number }; label: { text: string } };
let mouseMove: (event: object) => void;
let googleMapTypeChanged: (event: object) => void;
const getMapTypeId = mock(() => "roadmap");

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
  private center = { lat: 48, lng: 20 };
  private zoom = 11;
  getCenter() { return { lat: () => this.center.lat, lng: () => this.center.lng }; }
  getHeading() { return 350; }
  getZoom() { return this.zoom; }
  getRenderingType() { return "VECTOR"; }
  moveCamera(options: { center: { lat: number; lng: number }; zoom?: number }) {
    this.center = options.center;
    this.zoom = options.zoom ?? this.zoom;
    moveCamera(options);
  }
  setOptions = setCamera;
  setCenter = setCenter;
  setZoom = setZoom;
  getMapTypeId = getMapTypeId;
  addListener(event: string, callback: typeof mouseMove) {
    if (event === "maptypeid_changed") googleMapTypeChanged = callback;
    else mouseMove = callback;
    return { remove: removeListener };
  }
}

class MarkerStub {
  setPosition = setPosition;
  setMap = setMap;
  setIcon = setIcon;
}
const addLine = mock();
const detachLine = mock();
const google = { maps: {
  Polyline: class {
    constructor(options: object) { addLine(options); }
    setMap = detachLine;
  },
  Map: MapStub,
  MapTypeId: { SATELLITE: "satellite" },
  MapTypeControlStyle: { HORIZONTAL_BAR: 1 },
  ControlPosition: { TOP_LEFT: 1 },
  SymbolPath: { CIRCLE: 0 },
  CollisionBehavior: { REQUIRED_AND_HIDES_OPTIONAL: "required" },
  event: { trigger: resizeMap, addListenerOnce(_map: unknown, event: string, callback: () => void) {
    if (event === "idle") callback();
    return { remove() {} };
  } },
  Marker: MarkerStub,
  Size: class {},
} };
const { RouteMap, RouteLineStyle, MapboxMapType, GoogleMapType, useMapHeader, ThemeProvider, useTheme, theme } = await import("../packages/react-route-profile/src/index");
const { RouteMap: ExpoWebRouteMap } = await import("../packages/react-route-profile/src/expo-web");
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
  Object.assign(window, {
    google, innerWidth: 1024, innerHeight: 768,
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  });
  Object.assign(document, { fullscreenElement: null });
  for (const fn of [moveCamera, setCamera, setCenter, setZoom, addGeoJson, removeFeature, setMap, setPosition, setIcon, removeListener, resizeMap]) fn.mockClear();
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

test("both web headers play, pause and visit the route waypoints in order", async () => {
  const button = (title: string) => view.container.querySelector<HTMLButtonElement>('button[title="' + title + '"]')!;
  const press = async (title: string) => act(async () => button(title).click());
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    await view.render(<Map route={route} apiKey="test" />);
    expect(button("Previous route point").disabled).toBe(true);
    await press("Play route");
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });
    expect(moveCamera.mock.calls.at(-1)?.[0].zoom).toBe(15);
    for (const speed of ["1.5×", "2×", "1×"]) {
      await press("Playback speed");
      expect(button("Playback speed").textContent).toBe(speed);
    }
    await press("Pause route");
    await press("Next route point");
    expect(moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { lat: 49, lng: 21 } }));
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 49, lng: 21 });
    await press("Next route point");
    expect(button("Next route point").disabled).toBe(true);
    expect(moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { lat: 50, lng: 22 } }));
    await press("Previous route point");
    expect(moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { lat: 49, lng: 21 } }));
    await press("Play route");
    await view.render(<Map route={{ ...route, id: "other" }} apiKey="test" />);
    expect(button("Play route")).toBeTruthy();
    await view.render(null);
  }
});

test("Google playback moves only the camera and restores the geographic marker on pause", async () => {
  const press = (title: string) => act(async () => view.container.querySelector<HTMLButtonElement>('[title="' + title + '"]')!.click());
  let tick: () => void;
  let now = 0;
  const clock = spyOn(performance, "now").mockImplementation(() => now);
  const timer = spyOn(globalThis, "setInterval").mockImplementation(((callback: () => void) => {
    tick = callback;
    return 42;
  }) as typeof setInterval);
  try {
    await view.render(<RouteMap route={route} apiKey="test" />);
    await press("Play route");
    setPosition.mockClear();
    for (now of [120, 240, 360]) await act(async () => tick());
    const target = moveCamera.mock.calls.at(-1)?.[0].center;
    expect(target.lat).toBeGreaterThan(48);
    expect(view.container.querySelector('[data-tracking="true"]')).toBeTruthy();
    expect(setPosition).not.toHaveBeenCalled();
    await press("Pause route");
    expect(view.container.querySelector('[data-tracking]')).toBeNull();
    expect(setPosition).toHaveBeenLastCalledWith(target);
  } finally {
    timer.mockRestore();
    clock.mockRestore();
  }
});

test("Google vector playback flies to the waypoint and turns across north on the short arc", async () => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  await view.render(<RouteMap route={route} apiKey="test" />);
  const request = globalThis.requestAnimationFrame;
  let frame: FrameRequestCallback;
  const clock = spyOn(performance, "now").mockReturnValue(100);
  globalThis.requestAnimationFrame = callback => { frame = callback; return 1; };
  try {
    await act(async () => view.container.querySelector<HTMLButtonElement>('[title="Next route point"]')!.click());
    frame!(475);
    const halfway = moveCamera.mock.calls.at(-1)?.[0];
    expect(halfway.center).toEqual({ lat: 48.5, lng: 20.5 });
    expect(halfway.heading).toBeGreaterThan(350);
    frame!(850);
    expect(moveCamera.mock.calls.at(-1)?.[0].center).toEqual({ lat: 49, lng: 21 });
  } finally {
    globalThis.requestAnimationFrame = request;
    clock.mockRestore();
  }
});

test("web and Expo web autoPlay from a sample once, including on route changes", async () => {
  const pause = () => view.container.querySelector<HTMLButtonElement>('[title="Pause route"]');
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    const render = (profileDistance?: number, id = route.id, autoPlay = true) =>
      view.render(<Map route={{ ...route, id, profileDistance, autoPlay }} apiKey="test" />);
    await render(2200);
    await expectDelayedPlayback(pause);
    expect(moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { lat: 49, lng: 21 }, zoom: 15 }));
    await act(async () => pause()!.click());
    await render(2200);
    expect(pause()).toBeNull();
    await render(2200, "another");
    await expectDelayedPlayback(pause);
    await render(4000, "another");
    expect(pause()).toBeNull();
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
    await render(1);
    expect(pause()).toBeNull();
    await render(0, route.id, false);
    expect(pause()).toBeNull();
    await render(0);
    await expectDelayedPlayback(pause);
    expect(moveCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { lat: 48, lng: 20 } }));
    await view.render(null);
  }
}, 10000);

test("web maps focus exact profile distances and allow subsequent pointer selections", async () => {
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    const render = (profileDistance: number) =>
      view.render(<Map route={{ ...route, profileDistance }} apiKey="test" />);
    await render(1);
    expect(setCamera).toHaveBeenCalledWith({ center: route.center, zoom: 14 });
    expect(setPosition).not.toHaveBeenCalled();
    await render(0);
    expect(setCamera).toHaveBeenCalledWith({ center: { lat: 48, lng: 20 }, zoom: 14 });
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });
    await render(4000);
    expect(setCenter).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
    await act(async () => mouseMove({ latLng: { lat: () => 49, lng: () => 21 } }));
    await render(4000);
    expect(setPosition).toHaveBeenLastCalledWith({ lat: 49, lng: 21 });
    await view.render(null);
    setCamera.mockClear();
    setPosition.mockClear();
  }
});

test("the profile pivot distinguishes a loop finish from the start at the same coordinates", async () => {
  const loop = { ...route, geoJson: { type: "FeatureCollection", features: [{
    type: "Feature", geometry: { type: "LineString", coordinates: [[20, 48], [21, 49], [20, 48]] },
    properties: { elevationProfile: { points: [points[0], points[1], { ...points[0], distance: 4000 }] } },
  }] } };
  await view.render(<RouteMap route={{ ...loop, profileDistance: 0 }} apiKey="test" />);
  const pivot = () => Number(view.container.querySelector(".recharts-reference-line-line")?.getAttribute("x1"));
  const start = pivot();
  await view.render(<RouteMap route={{ ...loop, profileDistance: 4000 }} apiKey="test" />);
  expect(pivot()).toBeGreaterThan(start);
  await view.render(<RouteMap route={{ ...route, id: "other" }} apiKey="test" />);
  expect(view.container.querySelector(".recharts-reference-line-line")).toBeNull();
  expect(setMap).toHaveBeenLastCalledWith(null);
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<ExpoWebRouteMap route={{ ...loop, profileDistance: 4000 }} apiKey="test" />);
  expect(view.container.textContent).toContain("4 km");
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });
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
  const toggle = view.container.querySelector<HTMLButtonElement>('[title="Expand route profile"]')!;
  const collapse = toggle.previousElementSibling as HTMLButtonElement;
  expect(collapse.title).toBe("Collapse route profile");
  await act(async () => collapse.click());
  expect(collapse.getAttribute("aria-expanded")).toBe("false");
  expect(collapse.title).toBe("Restore route profile");
  expect(view.container.querySelector(".recharts-line-curve")).toBeNull();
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
  const restore = view.container.querySelector<HTMLButtonElement>('[title="Restore route profile"]')!;
  await act(async () => restore.click());
  expect(restore.getAttribute("aria-expanded")).toBe("true");
  expect(view.container.querySelector(".recharts-line-curve")).toBeTruthy();
});

test("keeps the existing web map controls and tooltip on portrait screens", async () => {
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<RouteMap route={route} apiKey="test" />);
  expect(view.container.querySelector('[aria-label="Open route map fullscreen"]')).toBeNull();
  expect(view.container.querySelector(".recharts-tooltip-wrapper")).toBeTruthy();
  expect(setCamera).toHaveBeenCalledWith({ center: route.center, zoom: 11 });
});

function routeWithStops(stopCount: number) {
  const features = (route.geoJson as { features: object[] }).features;
  const moreWaypoints = Array.from({ length: stopCount }, (_, index) => ({
    geometry: { type: "Point", coordinates: [20 + index / stopCount, 48 + index / stopCount] },
    properties: { name: "Waypoint " + index },
  }));
  return {
    ...route,
    geoJson: { features: [
      { ...features[0], properties: { elevationProfile: { points: points.map((point) => ({ ...point, distance: point.distance * 10 })) } } },
      ...moreWaypoints,
    ] },
  };
}

test("shows portrait profile details and opens the surface tooltip without moving the selected point", async () => {
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<ExpoWebRouteMap route={route} apiKey="test" />);
  setCenter.mockClear();
  await act(async () => mouseMove({ latLng: { lat: () => 50, lng: () => 22 } }));
  expect(view.container.textContent).toContain("650 m");
  expect(view.container.querySelector(".recharts-tooltip-wrapper")).toBeNull();

  expect(setCenter).not.toHaveBeenCalled();
  const positions = setPosition.mock.calls.length;
  const surface = view.container.querySelector('[data-rrp-surface]')!;
  await act(async () => surface.dispatchEvent(new window.MouseEvent("click", { bubbles: true })));
  expect(view.container.querySelector('[role="status"]')?.textContent).toContain("Asphalt");
  expect(setPosition.mock.calls).toHaveLength(positions);
  expect(setCenter).not.toHaveBeenCalled();
  expect(view.container.textContent).toContain("650 m");

  await act(async () => mouseMove({ latLng: { lat: () => 49, lng: () => 21 } }));
  expect(view.container.querySelector('[role="status"]')).toBeNull();
  await act(async () => surface.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  expect(view.container.querySelector('[role="status"]')?.textContent).toContain("Asphalt");
});

test("follows the portrait pivot on the map when dragging a short route", async () => {
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<ExpoWebRouteMap route={routeWithStops(9)} apiKey="test" />);
  const plot = view.container.querySelector(".recharts-wrapper")!;
  expect(view.container.querySelector('[role="region"]')).toBeNull();

  async function dragTo(clientX: number) {
    await act(async () => plot.dispatchEvent(new window.TouchEvent("touchmove", {
      bubbles: true,
      touches: [new window.Touch({ identifier: 1, target: plot, clientX, clientY: 90 })],
    })));
  }

  await dragTo(90);
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });
  expect(moveCamera).toHaveBeenLastCalledWith({ center: { lat: 48, lng: 20 }, zoom: 15 });
  await dragTo(550);
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
  expect(moveCamera).toHaveBeenLastCalledWith({ center: { lat: 50, lng: 22 } });
  expect(view.container.textContent).toContain("40 km");
});

test("scrolls portrait profiles from ten stops and keeps the elevation axis outside the scroll viewport", async () => {
  Object.assign(window, { innerWidth: 390, innerHeight: 820 });
  await view.render(<ExpoWebRouteMap route={routeWithStops(9)} apiKey="test" />);
  expect(view.container.querySelector('[role="region"]')).toBeNull();
  await view.render(<ExpoWebRouteMap route={routeWithStops(10)} apiKey="test" />);
  const viewport = view.container.querySelector<HTMLElement>('[aria-label="Scrollable route profile"]')!;
  expect(viewport).toBeTruthy();
  expect(viewport.previousElementSibling?.querySelector("svg line")).toBeTruthy();

  Object.defineProperty(viewport, "scrollWidth", { value: 800 });
  await act(async () => {
    viewport.scrollLeft = 160;
    viewport.dispatchEvent(new window.Event("scroll"));
  });
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 50, lng: 22 });
  expect(moveCamera).toHaveBeenLastCalledWith({ center: { lat: 50, lng: 22 }, zoom: 15 });
  expect(view.container.textContent).toContain("40 km");
});

test("resumes the Expo web profile after a zero-size layout without a Recharts warning", async () => {
  const warn = spyOn(console, "warn");
  try {
    await view.render(<ExpoWebRouteMap route={route} apiKey="test" />);
    const curve = () => view.container.querySelector(".recharts-line-curve");
    expect(curve()).toBeTruthy();

    const container = view.container.querySelector(".recharts-responsive-container, .recharts-wrapper")!;
    let size = { width: 0, height: 0 };
    Object.defineProperties(container, {
      clientWidth: { get: () => size.width },
      clientHeight: { get: () => size.height },
    });
    await act(async () => {
      for (const observer of ResizeObserverStub.active) observer.notify();
    });
    size = { width: 520, height: 220 };
    await act(async () => {
      for (const observer of ResizeObserverStub.active) observer.notify();
    });
    expect(curve()?.closest("svg")?.getAttribute("width")).toBe("520");
    expect(warn.mock.calls.some(([message]) => String(message).includes("of chart should be greater than 0"))).toBe(false);
  } finally {
    warn.mockRestore();
  }
});

test("reports Expo web profile fullscreen and resets it when closed or unmounted", async () => {
  const onProfileFullscreenChange = mock();
  await view.render(<ExpoWebRouteMap route={route} apiKey="test" onProfileFullscreenChange={onProfileFullscreenChange} />);
  const expand = () => view.container.querySelector<HTMLButtonElement>('[title="Expand route profile"]')!;
  const collapse = expand().previousElementSibling as HTMLButtonElement;
  expect(collapse.title).toBe("Collapse route profile");
  await act(async () => collapse.click());
  expect(collapse.title).toBe("Restore route profile");
  expect(onProfileFullscreenChange).not.toHaveBeenCalled();
  await act(async () => expand().click());
  const close = view.container.querySelector<HTMLButtonElement>('[aria-label="Minimize route profile"]')!;
  expect(close.querySelector("path")?.getAttribute("d")).toBe("M6 6l12 12M18 6L6 18");
  expect(onProfileFullscreenChange.mock.calls).toEqual([[true]]);

  await act(async () => close.click());
  expect(onProfileFullscreenChange.mock.calls).toEqual([[true], [false]]);
  const restore = expand().previousElementSibling as HTMLButtonElement;
  expect(restore.title).toBe("Restore route profile");
  await act(async () => restore.click());
  expect(restore.title).toBe("Collapse route profile");
  await act(async () => expand().click());
  await view.render(null);
  expect(onProfileFullscreenChange.mock.calls).toEqual([[true], [false], [true], [false]]);
});

test.each([[390, 820], [820, 390]])("centers, picks a route and toggles fullscreen at %i × %i", async (innerWidth, innerHeight) => {
  Object.assign(window, { innerWidth, innerHeight });
  const otherRoute = { ...route, id: "valley", name: "Valley" };
  await view.render(<ExpoWebRouteMap routes={[route, otherRoute]} apiKey="test" userLocation={{ latitude: 48, longitude: 20 }} />);
  const button = (name: string) => view.container.querySelector<HTMLButtonElement>('button[aria-label="' + name + '"]')!;
  await act(async () => button("Center on my location").click());
  expect(setCenter).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });
  expect(setPosition).toHaveBeenLastCalledWith({ lat: 48, lng: 20 });

  await act(async () => button("Choose route").click());
  expect(view.container.querySelector("dialog")).toBeNull();
  expect(view.container.querySelector('[role="radiogroup"]')).toBeTruthy();
  expect(view.container.querySelector('[aria-checked="true"]')?.textContent).toBe("Ridge");
  const options = view.container.querySelectorAll<HTMLButtonElement>('[role="radio"]');
  await act(async () => options[1].click());
  expect(view.container.querySelector('[role="radiogroup"]')).toBeNull();
  expect(button("Choose route").textContent).toBe("Valley");
  await act(async () => button("Choose route").click());
  await act(async () => button("Close route picker").click());
  expect(view.container.querySelector('[role="radiogroup"]')).toBeNull();
  await view.render(<ExpoWebRouteMap routes={[route, otherRoute]} apiKey="test"
    renderRoutePicker={({ onDismiss }) => <button aria-label="Close app picker" onClick={onDismiss} />} />);
  await act(async () => button("Choose route").click());
  expect(view.container.querySelector("dialog")).toBeNull();
  await act(async () => button("Close app picker").click());
  expect(button("Close app picker")).toBeNull();

  await act(async () => button("Open route map fullscreen").click());
  expect(button("Exit route map fullscreen")).toBeTruthy();
  await act(async () => button("Exit route map fullscreen").click());
  expect(button("Open route map fullscreen")).toBeTruthy();
});

test("Expo web places custom map styles before fullscreen and keeps selection controlled", async () => {
  Object.assign(window, { innerWidth: 820, innerHeight: 390 });
  const changed = mock();
  const routes = [route, { ...route, id: "valley" }];
  const location = { latitude: 48, longitude: 20 };
  await view.render(<ExpoWebRouteMap routes={routes} userLocation={location} apiKey="test"
    profileBottomInset={72} onMapTypeChange={changed} mapType={GoogleMapType.Terrain}
    excludedMapTypes={[GoogleMapType.Hybrid]}
    renderMapTypePicker={({ options, current, select, onDismiss }) => (
      <div role="dialog" aria-label={current?.label}>
        {options.map(({ id, label }) => <button key={id} onClick={() => select(id)}>{label}</button>)}
        <button onClick={onDismiss}>Cancel</button>
      </div>
    )} />);
  const trigger = view.container.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
  expect(trigger.previousElementSibling?.getAttribute("aria-label")).toBe("Choose route");
  expect(trigger.nextElementSibling?.getAttribute("aria-label")).toBe("Open route map fullscreen");
  expect(view.container.querySelector<HTMLElement>("[data-provider]")?.style.getPropertyValue("--rrp-profile-bottom-inset")).toBe("72px");
  await act(async () => trigger.click());
  const dialog = view.container.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute("aria-label")).toBe("Terrain");
  expect(dialog.textContent).not.toContain("Hybrid");
  await act(async () => dialog.querySelector("button")!.click());
  expect(changed).toHaveBeenCalledWith(GoogleMapType.Satellite);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  await act(async () => trigger.click());
  await act(async () => view.container.querySelector<HTMLButtonElement>('[role="dialog"] button:last-child')!.click());
  expect(changed).toHaveBeenCalledTimes(1);
  await view.render(<ExpoWebRouteMap route={route} apiKey="test" renderMapTypeControl={pause =>
    <button onClick={pause}>App layers</button>} />);
  expect(view.container.textContent).toContain("App layers");
  expect(view.container.querySelector('button[aria-label="Center on my location"]')).toBeNull();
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
  await view.render(<HoverProvider routeId={route.id} prepared={prepareRoute(route.geoJson)}><Controls /><GoogleMapCanvas route={route} prepared={prepareRoute(route.geoJson)} height={300} isHorizontal /></HoverProvider>);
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

test("both web entries toggle Google surface strokes without replacing the route", async () => {
  const color = () => applyFeatureStyle({ getProperty: () => undefined }).strokeColor;
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    addLine.mockClear();
    detachLine.mockClear();
    await view.render(<Map route={route} apiKey="test" />);
    expect(color()).toBe(theme.colors.primaryMuted);
    expect(addLine).not.toHaveBeenCalled();
    const loads = addGeoJson.mock.calls.length;
    await view.render(<Map route={route} apiKey="test" routeLineStyle={RouteLineStyle.Textured} />);
    expect(color()).toBe(theme.tooltip.background);
    expect(addLine).toHaveBeenCalledTimes(4);
    const [asphalt, center, natural, dots] = addLine.mock.calls.map(([options]) => options);
    expect(asphalt.path.at(-1)).toEqual(natural.path[0]);
    expect(center).toMatchObject({ strokeColor: "#fff", strokeWeight: 1, clickable: false });
    expect(dots.icons[0].repeat).toBe("5px");
    await view.render(<Map route={route} apiKey="test" routeLineStyle={RouteLineStyle.Solid} />);
    expect(color()).toBe(theme.colors.primaryMuted);
    expect(detachLine).toHaveBeenCalledTimes(4);
    expect(detachLine).toHaveBeenCalledWith(null);
    expect(addGeoJson).toHaveBeenCalledTimes(loads);
  }
});

test("both web entries let the user switch Google presets or report a controlled change", async () => {
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    const onChange = mock();
    await view.render(<Map route={route} apiKey="test" showMapTypeControl onMapTypeChange={onChange} />);
    const select = view.container.querySelector("select")!;
    expect(select.options.length).toBe(4);
    expect(select.value).toBe(GoogleMapType.Satellite);
    await act(async () => {
      select.value = GoogleMapType.Hybrid;
      select.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(GoogleMapType.Hybrid);
    expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ mapTypeId: "hybrid" }));
    await view.render(<Map route={route} apiKey="test" mapType={GoogleMapType.Terrain} showMapTypeControl />);
    expect(select.value).toBe("terrain");
    await view.render(<Map route={route} apiKey="test" showMapTypeControl
      excludedMapTypes={[GoogleMapType.Hybrid, GoogleMapType.Satellite]} />);
    expect([...select.options].map((item) => item.value)).toEqual(["roadmap", "terrain"]);
    expect(select.value).toBe("roadmap");
    await view.render(null);
  }
});

test("Google uses its original bar by default and supports replacing or hiding it", async () => {
  const onMapTypeChange = mock();
  await view.render(<RouteMap route={route} apiKey="google" onMapTypeChange={onMapTypeChange} />);
  expect(view.container.querySelector("select")).toBeNull();
  expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ mapTypeControl: true, fullscreenControl: true }));
  await act(async () => googleMapTypeChanged({}));
  expect(onMapTypeChange).toHaveBeenCalledWith(GoogleMapType.Roadmap);
  await view.render(<RouteMap route={route} apiKey="google" showMapTypeControl />);
  expect(view.container.querySelector("select")?.value).toBe("roadmap");
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ mapTypeControl: false, fullscreenControl: true }));
  await view.render(<RouteMap route={route} apiKey="google" showMapTypeControl={false} />);
  expect(view.container.querySelector("select")).toBeNull();
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ mapTypeControl: false, fullscreenControl: true }));
});

test("controls Google map types on both web entries without replacing the route", async () => {
  for (const Map of [RouteMap, ExpoWebRouteMap]) {
    await view.render(<Map route={route} apiKey="google" mapType="roadmap" />);
    expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ mapTypeId: "roadmap", mapTypeControl: true }));
    const count = addGeoJson.mock.calls.length;
    for (const type of ["hybrid", "terrain", "satellite"] as const) {
      await view.render(<Map route={route} apiKey="google" mapType={type} />);
      expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ mapTypeId: type, mapTypeControl: true }));
    }
    expect(addGeoJson.mock.calls.length).toBe(count);
    await view.render(null);
    setCamera.mockClear();
  }
});

test("Mapbox validates public tokens, renders route geometry, and releases the map when switching back", async () => {
  const remove = mock();
  const setData = mock();
  const addLayer = mock();
  const removeLayer = mock();
  const addImage = mock();
  const removeImage = mock();
  const centerline = {
    id: "track-center", source: "route", type: "line", layout: { "line-join": "round" }, paint: { "line-color": "#fff", "line-width": 1 },
  };
  const trackColor = () => addLayer.mock.calls.filter(([layer]) => layer.id === "track").at(-1)?.[0].paint["line-color"];
  const addSource = mock();
  const jumpTo = mock();
  const easeTo = mock();
  const flyTo = mock();
  const options = mock();
  const fitBounds = mock();
  const setStyle = mock();
  const setTerrain = mock();
  const setPitch = mock();
  let bearing = 0;
  const rotateTo = mock((heading: number) => {
    bearing = heading;
    listeners.get("rotate")?.({});
  });
  const removeSource = mock();
  const listeners = new Map<string, (event: unknown) => void>();
  class MapboxStub {
    constructor(input: unknown) { options(input); }
    addSource = addSource;
    addLayer = addLayer;
    addImage = addImage;
    removeImage = removeImage;
    addControl() {}
    getSource() { return { setData }; }
    getStyle() { return { layers: [{ id: "labels", type: "symbol" }] }; }
    removeSource = removeSource;
    setTerrain = setTerrain;
    setPitch = setPitch;
    rotateTo = rotateTo;
    setBearing = (heading: number) => {
      bearing = heading;
      listeners.get("rotate")?.({});
    };
    getBearing() { return bearing; }
    getZoom() { return jumpTo.mock.calls.at(-1)?.[0]?.zoom ?? 12; }
    getCenter() {
      const [lng, lat] = jumpTo.mock.calls.at(-1)?.[0]?.center ?? [20, 48];
      return { lat, lng };
    }
    removeLayer = removeLayer;
    remove = remove;
    jumpTo = jumpTo;
    easeTo = easeTo;
    flyTo = flyTo;
    getContainer() { return { clientWidth: 390, clientHeight: 700 }; }
    fitBounds = fitBounds;
    setCenter = setCenter;
    resize() {}
    isStyleLoaded() { return false; }
    on(name: string, callback: (e: unknown) => void) { listeners.set(name, callback); }
    off(name: string) { listeners.delete(name); }
    setStyle = setStyle;
  }
  const pins = new Set<HTMLElement>();
  class MarkerStub {
    constructor(private options: { element: HTMLElement; anchor: string }) {}
    setLngLat(coordinate: number[]) {
      this.options.element.dataset.coordinate = coordinate.join(",");
      return this;
    }
    addTo() { pins.add(this.options.element); return this; }
    remove() { pins.delete(this.options.element); }
  }
  const load = mock(async () => ({ default: { Map: MapboxStub, Marker: MarkerStub, FullscreenControl: class {} } }));
  const provider = { type: "mapbox" as const, accessToken: "pk.example", load };
  await view.render(<RouteMap route={route} provider={{ ...provider, accessToken: "sk.invalid" }} />);
  // The first Mapbox render loads its adapter asynchronously.
  await act(async () => { await import("../packages/react-route-profile/src/components/RouteMap/MapboxCanvas"); });
  expect(view.container.textContent).toContain("public access token");
  expect(load).not.toHaveBeenCalled();

  await view.render(<RouteMap route={route} provider={provider} mapType={MapboxMapType.SatelliteStreets} showMapTypeControl />);
  const picker = view.container.querySelector("select")!;
  expect(picker.value).toBe(MapboxMapType.SatelliteStreets);
  expect([...picker.options].slice(0, 2).map((item) => item.textContent)).toEqual(["3D Outdoors", "3D Satellite Streets"]);
  expect(options).toHaveBeenCalledWith(expect.objectContaining({
    center: [21, 49], zoom: 13, accessToken: "pk.example",
  }));
  expect(addGeoJson).not.toHaveBeenCalled();
  expect(addSource).not.toHaveBeenCalled();
  await act(async () => listeners.get("style.load")!({}));
  expect(trackColor()).toBe(theme.tooltip.background);
  const data = addSource.mock.calls[0][1].data;
  expect(data.features[0].geometry.type).toBe("MultiLineString");
  expect(data.features).toHaveLength(1);
  expect([...pins].map((pin) => pin.dataset.coordinate)).toEqual(["20,48", "21,49", "22,50"]);
  expect([...pins].map((pin) => pin.querySelector(".rrpMarkerLabel")?.textContent)).toEqual(["Start", "Ridge", "Finish"]);
  const icons = [...pins].map((pin) => pin.querySelector("img")?.src);
  expect(new Set(icons).size).toBe(3);
  expect(JSON.stringify(data)).not.toContain("elevationProfile");
  const flatLayers = ["track", "location", "cursor", "track-surface", "track-asphalt-center"];
  expect(addLayer.mock.calls.map(([layer]) => layer.id)).toEqual(flatLayers);
  expect(addImage).toHaveBeenCalledWith("rrp-surface-asphalt", expect.anything());
  expect(addLayer).toHaveBeenCalledWith({
    id: "track-asphalt-center", type: "line", source: "route-surfaces", layout: { "line-join": "round" },
    filter: ["==", ["get", "pattern"], "rrp-surface-asphalt"],
    paint: { "line-color": "#fff", "line-width": 1 },
  }, "location");
  expect(addImage).toHaveBeenCalledWith("rrp-surface-natural", expect.anything());
  await act(async () => listeners.get("mousemove")!({ lngLat: { lng: 22, lat: 50 } }));
  expect(setData).toHaveBeenCalledWith({ type: "Point", coordinates: [22, 50] });

  await view.render(<RouteMap route={{ ...route, id: "second", center: { lat: 48, lng: 20 } }} provider={provider} mapType={MapboxMapType.SatelliteStreets} />);
  expect(jumpTo).toHaveBeenLastCalledWith({ center: [20, 48], zoom: 13 });
  await view.render(<RouteMap route={{ ...route, profileDistance: 4000 }}
    provider={{ ...provider, fitRoute: true }} mapType={MapboxMapType.SatelliteStreets} />);
  expect(fitBounds).not.toHaveBeenCalled();
  expect(jumpTo).toHaveBeenLastCalledWith({ center: [22, 50], zoom: 13 });
  await view.render(<RouteMap route={route} provider={{ ...provider, fitRoute: true }} mapType={MapboxMapType.SatelliteStreets} />);
  expect(fitBounds).toHaveBeenCalledWith([20, 48, 22, 50], expect.objectContaining({ maxZoom: 13 }));
  expect(load).toHaveBeenCalledTimes(1);
  const rotate = async (label: string) => act(async () => {
    view.container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
  });
  const compass = () => view.container.querySelector<SVGElement>('button[aria-label="Reset north up"] svg');
  expect(compass()).toBeNull();
  expect(setTerrain).not.toHaveBeenCalled();
  const fitProvider = { ...provider, fitRoute: true };
  await view.render(<RouteMap route={route} provider={fitProvider} mapType={MapboxMapType.SatelliteStreets3D} showMapTypeControl />);
  expect(view.container.querySelector("select")?.selectedOptions[0].textContent).toBe("3D Satellite Streets");
  expect(setStyle).not.toHaveBeenCalled();
  expect(addSource).toHaveBeenCalledWith("rrp-terrain-dem", {
    type: "raster-dem", url: "mapbox://mapbox.mapbox-terrain-dem-v1", tileSize: 512, maxzoom: 14,
  });
  expect(setTerrain).toHaveBeenLastCalledWith({ source: "rrp-terrain-dem", exaggeration: 1.5 });
  expect(setPitch).toHaveBeenLastCalledWith(55);
  expect(addLayer.mock.calls.some(([layer]) => layer.type === "hillshade")).toBe(false);
  expect(trackColor()).toBe(theme.tooltip.background);
  expect(addLayer.mock.calls.slice(-6).map(([layer]) => layer.id)).toEqual([
    "track", "track-center", "location", "cursor", "track-surface", "track-asphalt-center",
  ]);
  expect(addImage).toHaveBeenCalledWith("rrp-surface-natural", expect.anything());
  expect(addLayer).toHaveBeenCalledWith({
    id: "track-surface", type: "line", source: "route-surfaces", layout: { "line-join": "round" },
    paint: { "line-pattern": ["get", "pattern"], "line-width": 6 },
  }, "location");
  expect(addLayer).toHaveBeenCalledWith(centerline);
  const auto = () => view.container.querySelector<HTMLButtonElement>('[aria-label="Automatic route heading"]')!;
  expect(auto().getAttribute("aria-pressed")).toBe("false");
  const sources = addSource.mock.calls.length;
  await rotate("Automatic route heading");
  expect(auto().getAttribute("aria-pressed")).toBe("true");
  expect(bearing).toBeGreaterThan(25);
  expect(bearing).toBeLessThan(40);
  expect(listeners.has("mousemove")).toBe(false);
  const firstHeading = bearing;
  await act(async () => listeners.get("click")!({ lngLat: { lng: 20, lat: 48 } }));
  expect(bearing).toBe(firstHeading);
  expect(setData).toHaveBeenCalledWith({ type: "Point", coordinates: [20, 48] });
  await rotate("Automatic route heading");
  await rotate("Automatic route heading");
  expect(bearing).not.toBe(firstHeading);
  expect(addSource).toHaveBeenCalledTimes(sources);
  await rotate("Reset north up");
  expect(auto().getAttribute("aria-pressed")).toBe("false");
  expect(listeners.has("mousemove")).toBe(true);
  await rotate("Rotate left");
  expect(rotateTo).toHaveBeenLastCalledWith(330, { duration: 200 });
  bearing = -15;
  await act(async () => listeners.get("rotate")!({}));
  expect(compass()?.style.transform).toBe("rotate(15deg)");
  await rotate("Rotate right");
  expect(bearing).toBe(15);
  await rotate("Reset north up");
  expect(bearing).toBe(0);
  expect(setPitch).toHaveBeenCalledTimes(1);
  await view.render(<RouteMap route={route} provider={fitProvider} mapType={MapboxMapType.SatelliteStreets} />);
  expect(setTerrain).toHaveBeenLastCalledWith(null);
  expect(removeSource).toHaveBeenCalledWith("rrp-terrain-dem");
  expect(removeLayer).toHaveBeenCalledWith("track-center");
  expect(removeLayer).toHaveBeenCalledWith("track-asphalt-center");
  expect(removeLayer).toHaveBeenCalledWith("track-surface");
  expect(removeSource).toHaveBeenCalledWith("route-surfaces");
  expect(removeImage).toHaveBeenCalledWith("rrp-surface-natural");
  expect(addLayer.mock.calls.slice(-flatLayers.length).map(([layer]) => layer.id)).toEqual(flatLayers);
  addLayer.mockClear();
  expect(compass()).toBeNull();
  expect(listeners.has("rotate")).toBe(false);
  expect(jumpTo).toHaveBeenLastCalledWith({ bearing: 0, pitch: 0 });
  expect(setStyle).not.toHaveBeenCalled();
  const styleURL = "mapbox://styles/mapbox/outdoors-v12";
  const fitted = { ...provider, fitRoute: true, styleURL: "mapbox://styles/custom/test" };
  await view.render(<RouteMap route={route} provider={fitted} mapType={MapboxMapType.Outdoors} showMapTypeControl />);
  expect(setStyle).toHaveBeenCalledWith(styleURL, expect.objectContaining({ diff: false }));
  expect(view.container.querySelector("select")?.options.length).toBe(15);
  expect(view.container.querySelector('option[value="route-only"]')?.textContent).toBe("None (route only)");
  expect(view.container.querySelector("select")?.value).toBe(MapboxMapType.Outdoors);
  await act(async () => listeners.get("style.load")!({}));
  expect(addSource.mock.calls.filter(([id]) => id === "route").length).toBeGreaterThan(1);
  expect(fitBounds).toHaveBeenCalledTimes(1);
  expect(trackColor()).toBe(theme.tooltip.background);
  await view.render(<RouteMap route={route} provider={fitted} mapType={MapboxMapType.Outdoors3D} showMapTypeControl />);
  expect(view.container.querySelector("select")?.selectedOptions[0].textContent).toBe("3D Outdoors");
  expect(compass()).toBeTruthy();
  await rotate("Automatic route heading");
  await act(async () => listeners.get("rotate")!({ originalEvent: {} }));
  expect(auto().getAttribute("aria-pressed")).toBe("false");
  expect(setStyle).toHaveBeenCalledTimes(1);
  expect(setPitch).toHaveBeenLastCalledWith(55);
  expect(setTerrain).toHaveBeenLastCalledWith({ source: "rrp-terrain-dem", exaggeration: 1.5 });
  expect(trackColor()).toBe(theme.tooltip.background);
  expect(addLayer).toHaveBeenCalledWith(centerline);
  expect(addLayer).toHaveBeenCalledWith(expect.objectContaining({
    type: "hillshade", source: "rrp-hillshade-dem",
    paint: expect.objectContaining({
      "hillshade-exaggeration": 1,
      "hillshade-illumination-direction": 315,
      "hillshade-shadow-color": "#071321",
      "hillshade-highlight-color": "rgba(255, 247, 214, 0.55)",
    }),
  }), "labels");
  const outdoorsTheme = { map: { outdoorsRouteColor: "#7c3aed" } };
  await view.render(<RouteMap route={route} provider={fitted} mapType={MapboxMapType.Outdoors} theme={outdoorsTheme} />);
  expect(trackColor()).toBe("#7c3aed");
  expect(setTerrain).toHaveBeenLastCalledWith(null);
  expect(jumpTo).toHaveBeenLastCalledWith({ bearing: 0, pitch: 0 });
  expect(removeSource).toHaveBeenCalledWith("rrp-hillshade-dem");
  expect(pins.size).toBe(3);
  expect(remove).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledTimes(1);
  await view.render(<RouteMap route={route} provider={fitted} theme={outdoorsTheme} />);
  expect(setStyle).toHaveBeenLastCalledWith(fitted.styleURL, expect.anything());
  await act(async () => listeners.get("style.load")!({}));
  expect(trackColor()).toBe(theme.tooltip.background);
  expect(addLayer.mock.calls.slice(-flatLayers.length).map(([layer]) => layer.id)).toEqual(flatLayers);
  await act(async () => listeners.get("error")!({ error: new Error("style failed") }));
  expect(view.container.textContent).toContain("Could not load Mapbox");
  await view.render(<RouteMap route={route} apiKey="google" />);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(pins.size).toBe(0);
  expect(addGeoJson).toHaveBeenCalledWith(route.geoJson);
  for (const [index, name] of ["Start", "Ridge", "Finish"].entries()) {
    const google = applyFeatureStyle({ getProperty: (key: string) =>
      ({ name, first: index === 0, last: index === 2 })[key] });
    expect(icons[index]).toBe(google.icon.url);
  }

  window.innerWidth = 390;
  window.innerHeight = 820;
  await view.render(<ExpoWebRouteMap route={route} provider={provider} showMapTypeControl excludedMapTypes={[MapboxMapType.Streets]}
    userLocation={{ latitude: 48, longitude: 20 }} />);
  expect(options).toHaveBeenLastCalledWith(expect.objectContaining({ style: styleURL }));
  expect(view.container.querySelector("select")?.value).toBe(MapboxMapType.Outdoors3D);
  expect(view.container.querySelector("option[value=streets]")).toBeNull();
  await act(async () => listeners.get("style.load")!({}));
  expect(setData).toHaveBeenCalledWith({ type: "Point", coordinates: [20, 48] });
  expect(trackColor()).toBe(theme.tooltip.background);
  const layers = addLayer.mock.calls.length;
  await view.render(<ExpoWebRouteMap route={route} provider={provider} routeLineStyle={RouteLineStyle.Solid} />);
  expect(trackColor()).toBe(theme.colors.primaryMuted);
  expect(addLayer.mock.calls.slice(layers).map(([layer]) => layer.id)).toEqual(["track", "location", "cursor"]);
  expect(removeLayer).toHaveBeenCalledWith("track-center");
  expect(removeLayer).toHaveBeenCalledWith("track-surface");
  expect(compass()).toBeTruthy();
  await rotate("Play route");
  expect(jumpTo).toHaveBeenLastCalledWith(expect.objectContaining({ zoom: 14 }));
  expect(view.container.querySelector('[aria-label="Automatic route heading"]')?.getAttribute("aria-pressed")).toBe("true");
  await rotate("Next route point");
  expect(jumpTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [21, 49], zoom: 14 }));
  await rotate("Pause route");
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  await rotate("Previous route point");
  expect(easeTo).toHaveBeenLastCalledWith(expect.objectContaining({
    center: [20, 48], bearing: expect.any(Number), duration: 750,
  }));
  await rotate("Next route point");
  expect(easeTo).toHaveBeenLastCalledWith(expect.objectContaining({
    center: [21, 49], bearing: expect.any(Number), duration: 750,
  }));
  await view.render(<ExpoWebRouteMap route={route} provider={provider} mapType={MapboxMapType.Outdoors}
    theme={outdoorsTheme} userLocation={{ latitude: 48, longitude: 20 }} />);
  expect(trackColor()).toBe("#7c3aed");
  expect(flyTo).not.toHaveBeenCalled();
  await rotate("Previous route point");
  expect(flyTo).toHaveBeenLastCalledWith(expect.objectContaining({
    center: [20, 48], bearing: expect.any(Number), duration: 750,
  }));
  const center = view.container.querySelector("button[aria-label*='location']");
  expect(center).toBeTruthy();
  await act(async () => center!.click());
  expect(setCenter).toHaveBeenCalledWith([20, 48]);

  await view.render(<ExpoWebRouteMap route={route} provider={provider} mapType={MapboxMapType.RouteOnly}
    colorScheme="light" showMapTypeControl profileBottomInset={72} />);
  expect(setStyle).toHaveBeenLastCalledWith({
    version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#f5f5f5" } }],
  }, expect.anything());
  await act(async () => listeners.get("style.load")!({}));
  expect(view.container.querySelector("select")?.value).toBe("route-only");
  expect(trackColor()).toBe(theme.colors.primaryMuted);
  expect(compass()).toBeFalsy();

  await view.render(null);
  Object.assign(window, { matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) });
  const preview = { ...route, profileDistance: 2200, autoPlay: true };
  await view.render(<RouteMap route={preview} provider={provider} />);
  expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
  await act(async () => listeners.get("style.load")!({}));
  expect(jumpTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [21, 49], zoom: 14 }));
  await expectDelayedPlayback(() => view.container.querySelector('[aria-label="Pause route"]'));
  await rotate("Pause route");
  await view.render(<RouteMap route={preview} provider={provider} mapType={MapboxMapType.SatelliteStreets} />);
  await act(async () => listeners.get("style.load")!({}));
  expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
});

test("handles a failed Mapbox SDK import", async () => {
  await view.render(<RouteMap route={route} provider={{
    type: "mapbox", accessToken: "pk.example", load: async () => { throw new Error("offline"); },
  }} />);
  expect(view.container.textContent).toContain("Could not load Mapbox");
});
