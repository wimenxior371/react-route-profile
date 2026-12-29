import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { act, createContext, forwardRef, useImperativeHandle, useLayoutEffect, type ReactNode } from "react";
import { expectDelayedPlayback, mount } from "./dom";
import { points, route } from "./fixture";
import { previewHeading } from "../packages/react-route-profile/src/useRouteCamera";
import { createProfilePath } from "../packages/react-route-profile/src/profilePath";

let dimensions = { width: 390, height: 820 };
let chartSize = { width: 360, height: 180 };
const setCamera = mock();
const animateCamera = mock();
const setBarStyle = mock();
const setMarkerCoordinates = mock();
let reduceMotion = true;
const scrollTo = mock();
const readCamera = async () => ({
  center: { latitude: 50.2, longitude: 22.1 }, zoom: 16, altitude: 500, heading: 0, pitch: 0,
});
const getCamera = mock(readCamera);
type Coordinate = { latitude: number; longitude: number };
type ResponderEvent = { nativeEvent: { locationX: number; locationY?: number; pageX?: number; pageY?: number } };
type NativeProps = {
  testID?: string;
  children?: ReactNode;
  coordinate?: Coordinate;
  accessibilityLabel?: string;
  accessibilityValue?: { now: number };
  onLayout?: (event: { nativeEvent: { layout: typeof chartSize } }) => void;
  onResponderGrant?: (event: ResponderEvent) => void;
  onResponderMove?: (event: ResponderEvent) => void;
  onResponderRelease?: (event: ResponderEvent) => void;
  onStartShouldSetResponder?: () => boolean;
  onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void;
};
type MapProps = {
  children?: ReactNode;
  initialCamera: { center: Coordinate; zoom: number };
  onMapReady?: () => void;
  provider: string;
  mapType: string;
  mapPadding?: { top: number; left: number; right: number; bottom: number };
  onPress: (event: { nativeEvent: { coordinate: Coordinate } }) => void;
  onTouchStart: () => void;
};
type ScrollEvent = { nativeEvent: { contentOffset: { x: number } } };
type ScrollHandlers = {
  onScrollBeginDrag: () => void;
  onScroll: (event: ScrollEvent) => void;
  onScrollEndDrag: (event: ScrollEvent) => void;
};
let profileScroll: ScrollHandlers;
let controls: NativeProps;
type ChartPressEvent = { nativeEvent: { locationX: number; pageX: number; pageY: number } };
let pressChart: {
  onPressIn?: (event: ChartPressEvent) => void;
  onPressMove?: (event: ChartPressEvent) => void;
  onPress: (event: ChartPressEvent) => void;
};
let camera: MapProps;
let mountedCamera: MapProps["initialCamera"];
let closeModal: () => void;

mock.module("react-native", () => ({
  AppState: { addEventListener: () => ({ remove() {} }) },
  Alert: { alert: mock() },
  Switch: ({ accessibilityLabel, value, onValueChange }: { accessibilityLabel: string; value: boolean; onValueChange: (enabled: boolean) => void }) =>
    <button role="switch" aria-label={accessibilityLabel} aria-checked={value} onClick={() => onValueChange(!value)} />,
  AccessibilityInfo: {
    isReduceMotionEnabled: async () => reduceMotion,
    addEventListener: () => ({ remove() {} }),
  },
  View(props: NativeProps) {
    const { children, accessibilityLabel, accessibilityValue, onLayout, onResponderMove } = props;
    useLayoutEffect(() => { onLayout?.({ nativeEvent: { layout: chartSize } }); }, []);
    if (onResponderMove) controls = props;
    return <div data-testid={props.testID} aria-label={accessibilityLabel} data-distance={accessibilityValue?.now}>{children}</div>;
  },
  Pressable({ children, accessibilityLabel, onAccessibilityAction, ...handlers }: NativeProps & typeof pressChart) {
    if (onAccessibilityAction) pressChart = handlers;
    return (
      <button aria-label={accessibilityLabel} onClick={(event) => handlers.onPress({
        nativeEvent: { locationX: event.nativeEvent.offsetX, pageX: event.pageX, pageY: event.pageY },
      })}>{children}</button>
    );
  },
  ScrollView: forwardRef(({ children, horizontal, bounces, overScrollMode, ...handlers }: NativeProps & ScrollHandlers & {
    horizontal: boolean;
    bounces: boolean;
    overScrollMode: string;
  }, ref) => {
    profileScroll = handlers;
    useImperativeHandle(ref, () => ({ scrollTo }));
    return <div data-horizontal={horizontal} data-bounces={bounces} data-overscroll={overScrollMode}>{children}</div>;
  }),
  StatusBar: Object.assign(({ barStyle }: { barStyle: string }) => <span data-status-style={barStyle} />, {
    setBarStyle,
  }),
  Text({ children }: NativeProps) { return <span>{children}</span>; },
  Modal({ visible, onRequestClose, onShow, children, presentationStyle, statusBarTranslucent, navigationBarTranslucent, supportedOrientations }: NativeProps & {
    visible: boolean; onRequestClose: () => void; onShow: () => void; presentationStyle: string;
    statusBarTranslucent: boolean; navigationBarTranslucent: boolean;
  }) {
    closeModal = onRequestClose;
    useLayoutEffect(() => { if (visible) onShow?.(); }, [visible]);
    return visible ? (
      <div role="dialog" data-presentation={presentationStyle} data-orientations={supportedOrientations.join(",")}
        data-under-status-bar={statusBarTranslucent} data-under-navigation-bar={navigationBarTranslucent}>{children}</div>
    ) : null;
  },
  Platform: { OS: "ios" },
  StyleSheet: { create: (styles: object) => styles, absoluteFill: {} },
  useWindowDimensions: () => dimensions,
}));

mock.module("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: createContext({ top: 24, left: 8, bottom: 0, right: 0 }),
  SafeAreaProvider({ children }: NativeProps) { return <div>{children}</div>; },
  SafeAreaView({ children }: NativeProps) { return <div data-safe-area="true">{children}</div>; },
}));

mock.module("react-native-maps", () => ({
  PROVIDER_GOOGLE: "google",
  default: forwardRef(({ children, ...props }: MapProps, ref) => {
    camera = props;
    useLayoutEffect(() => { mountedCamera = props.initialCamera; }, []);
    useImperativeHandle(ref, () => ({ setCamera, animateCamera, getCamera }), []);
    return <div data-provider={props.provider}>{children}</div>;
  }),
  Marker: forwardRef(({ coordinate, children, title, accessibilityLabel, onPress, tracksViewChanges }: NativeProps & {
    title?: string; onPress: () => void; tracksViewChanges?: boolean;
  }, ref) => {
    useImperativeHandle(ref, () => ({ setCoordinates: setMarkerCoordinates }), []);
    return <div data-track={tracksViewChanges} data-marker={title ?? accessibilityLabel ?? "active"} data-callout={title} data-latitude={coordinate?.latitude} onClick={onPress}>{children}</div>;
  }),
  Polyline({ coordinates, strokeColor, lineDashPattern }: { coordinates: unknown[]; strokeColor: string; lineDashPattern?: number[] }) {
    return <div data-polyline={coordinates.length} data-stroke={strokeColor} data-dash={lineDashPattern?.join(",")} />;
  },
}));

mock.module("react-native-svg", () => ({
  default({ children, width, height }: NativeProps & { width: number; height: number }) {
    return <svg width={width} height={height}>{children}</svg>;
  },
  Path({ d, stroke }: { d: string; stroke?: string }) { return <path d={d} stroke={stroke} />; },
  Rect({ fill, y, height }: { fill: string; y: number; height: number }) { return <rect fill={fill} y={y} height={height} />; },
  Circle({ cx, cy }: { cx: number; cy: number }) { return <circle cx={cx} cy={cy} />; },
  Text({ children, y }: NativeProps & { y?: number }) { return <text y={y}>{children}</text>; },
  Line({ stroke, x1 }: { stroke: string; x1: number }) { return <line stroke={stroke} x1={x1} />; },
  Image() { return <image />; },
  Pattern({ children }: NativeProps) { return <pattern>{children}</pattern>; },
  Defs({ children }: NativeProps) { return <defs>{children}</defs>; },
  G({ children }: NativeProps) { return <g>{children}</g>; },
}));

const nativeProfile = await import("../packages/react-route-profile/src/native");
const {
  theme, SurfaceType, RouteLineStyle, GoogleMapType, MapboxMapType, mapboxOfflinePackOptions,
  downloadMapboxOfflineRegion, downloadMapboxOfflineRegions, getDownloadedMapboxRegions, getMapboxOfflineRegionStatus,
} = nativeProfile;
const { Modal } = await import("react-native");
function RouteMap(props: React.ComponentProps<typeof nativeProfile.RouteMap>) {
  return <nativeProfile.RouteMap OverlayComponent={Modal} {...props} />;
}
mock.module("react-route-profile/native", () => nativeProfile);
const offline = await import("../packages/react-route-profile/src/native/offline");
mock.module("react-route-profile/native/offline", () => offline);
const presets = await import("../packages/react-route-profile/src/mapPresets");
mock.module("react-route-profile/map-types", () => presets);
const { MapStylePicker } = await import("../example-native/MapStylePicker");
const { estimatedSize, useOfflineMap, offlineRegion: savedRegion } = await import("../example-native/OfflineMap");
let view: ReturnType<typeof mount>;

beforeEach(() => {
  setCamera.mockClear();
  animateCamera.mockClear();
  setBarStyle.mockClear();
  setMarkerCoordinates.mockClear();
  reduceMotion = true;
  scrollTo.mockClear();
  getCamera.mockImplementation(readCamera).mockClear();
  dimensions = { width: 390, height: 820 };
  chartSize = { width: 360, height: 180 };
  view = mount();
});

afterEach(async () => { await view.unmount(); });

function profileTouch(x: number) {
  return { nativeEvent: { locationX: x, locationY: 60, pageX: x, pageY: 60 } };
}

async function tapProfile(x: number) {
  await act(async () => {
    controls.onResponderGrant?.(profileTouch(x));
    controls.onResponderRelease?.(profileTouch(x));
  });
}

async function startDrag(x: number) {
  await act(async () => {
    controls.onResponderGrant?.(profileTouch(x - 12));
    controls.onResponderMove?.(profileTouch(x));
  });
}

test("the native import guard gives the correct entry point", async () => {
  await expect(import("../packages/react-route-profile/src/native-import-error")).rejects.toThrow(
    'import { RouteMap } from "react-route-profile/native";',
  );
});

test("Google lines default to blue and toggle surface patterns independently of the profile", async () => {
  const strokes = () => Array.from(view.container.querySelectorAll("[data-polyline]"), line => line.getAttribute("data-stroke"));
  await view.render(<RouteMap route={route} />);
  expect(strokes()).toEqual([theme.colors.primaryMuted]);
  await view.render(<RouteMap route={route} routeLineStyle={RouteLineStyle.Textured} />);
  expect(strokes()).toEqual([theme.tooltip.background, "#050505", "#b49159", "#fff", "#886739"]);
  expect(view.container.querySelector("[data-dash]")).toBeTruthy();
  await view.render(<RouteMap route={{ ...route, surface: undefined }} routeLineStyle={RouteLineStyle.Textured} />);
  expect(strokes()).toEqual([theme.tooltip.background]);
  await view.render(<RouteMap route={route} routeLineStyle={RouteLineStyle.Solid} />);
  expect(strokes()).toEqual([theme.colors.primaryMuted]);
});

test("uses Google Maps, the shared route and textures, and the orientation-specific zoom", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} height={500} />);
  expect(camera.provider).toBe("google");
  expect(camera.initialCamera.zoom).toBe(11);
  expect(camera.mapType).toBe("satellite");
  expect(mountedCamera.center).toEqual({ latitude: 49, longitude: 21 });
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-polyline]")?.getAttribute("data-polyline")).toBe("3");
  expect([...view.container.querySelectorAll("[data-marker]")].map((marker) => marker.getAttribute("data-marker")))
    .toEqual(["Start", "Ridge", "Finish"]);
  expect(view.container.querySelector("[data-marker='Ridge']")?.hasAttribute("data-callout")).toBe(false);
  expect(view.container.querySelector("rect[fill='url(#surface-asphalt)']")).toBeTruthy();
  expect(view.container.textContent).toContain("A12");
  expect(SurfaceType.Natural).toBe("natural");
  expect(theme.chart.lineStrokeWidth).toBeGreaterThan(0);

  dimensions = { width: 820, height: 390 };
  await view.render(<RouteMap route={route} defaultFullscreen={false} mapType="terrain" />);
  expect(camera.mapType).toBe("terrain");
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 }, zoom: 14 });
});

test("native Google map picker maps Roadmap to standard and allows a route without a basemap", async () => {
  const onChange = mock();
  await view.render(<RouteMap route={route} showMapTypeControl onMapTypeChange={onChange} />);
  const tap = async (label: string) => act(async () => {
    view.container.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click();
  });
  await tap("Map style");
  expect(view.container.querySelector("[role='dialog'] [role='dialog']")).toBeNull();
  await tap("Roadmap");
  expect(camera.mapType).toBe("standard");
  expect(onChange).toHaveBeenCalledWith(GoogleMapType.Roadmap);
  await tap("Map style");
  await tap("None (route only)");
  expect(camera.mapType).toBe("none");
  expect(view.container.querySelector("[data-polyline]")).toBeTruthy();
  expect(setCamera).not.toHaveBeenCalled();
});

test("recenter uses the latest host location and restores the nearest route point", async () => {
  const centerButton = () => view.container.querySelector<HTMLElement>(
    "button[aria-label='Center on my location']",
  );
  const locationMarker = () => view.container.querySelector("[data-marker='Your location']");
  await view.render(<RouteMap route={route} allowFullscreen={false} />);
  expect(centerButton()).toBeNull();
  expect(locationMarker()).toBeNull();

  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 49, longitude: 21 } } }));
  setCamera.mockClear();
  await view.render(<RouteMap route={route} allowFullscreen={false} userLocation={{ latitude: 49.2, longitude: 21.3 }} />);
  expect(locationMarker()?.getAttribute("data-latitude")).toBe("49.2");
  const nextLocation = { latitude: 47.9, longitude: 19.9 };
  await view.render(<RouteMap route={route} allowFullscreen={false} userLocation={nextLocation} />);
  expect(locationMarker()?.getAttribute("data-latitude")).toBe("47.9");
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("49");

  await act(async () => centerButton()?.click());
  expect(setCamera).toHaveBeenCalledWith({ center: nextLocation });
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("48");
  expect(view.container.textContent).toContain("Elevation: 415 m");
  await view.render(<RouteMap route={route} allowFullscreen={false} userLocation={null} />);
  expect(centerButton()).toBeNull();
  expect(locationMarker()).toBeNull();
});

test("playback follows the route clock, pauses, changes speed, jumps and stops at the finish", async () => {
  const button = (label: string) => view.container.querySelector<HTMLButtonElement>('button[aria-label="' + label + '"]');
  const press = async (label: string) => act(async () => button(label)!.click());
  let now = 0;
  const clock = spyOn(performance, "now").mockImplementation(() => now);
  let tick: (() => void) | undefined;
  const timer = spyOn(globalThis, "setInterval").mockImplementation(((callback: () => void) => {
    tick = callback;
    return 42;
  }) as typeof setInterval);
  const clear = spyOn(globalThis, "clearInterval").mockImplementation(() => { tick = undefined; });
  const advance = async (ms: number) => {
    now += ms;
    await act(async () => { tick!(); });
  };
  const center = () => setCamera.mock.calls.at(-1)?.[0].center;
  const path = createProfilePath([points.map(({ lat, lng }) => ({ latitude: lat, longitude: lng }))])!;
  try {
    await view.render(<RouteMap route={route} defaultFullscreen={false} userLocation={{ latitude: 49, longitude: 21 }} />);
    getCamera.mockResolvedValueOnce({ ...mountedCamera, zoom: 10, altitude: 0, heading: 0, pitch: 0 });
    await press("Play route");
    expect(setCamera.mock.calls.at(-1)?.[0].zoom).toBe(15);
    expect(center()).toEqual({ latitude: 48, longitude: 20 });
    setMarkerCoordinates.mockClear();
    await advance(800);
    expect(center()).toEqual(path.atFraction(400 / 4000).coordinate);
    const pivot = () => view.container.querySelector('[data-testid="playback-pivot"]');
    const ridge = () => view.container.querySelector('[data-marker="Ridge"]');
    expect(pivot()).toBeTruthy();
    expect(view.container.querySelector('[data-marker="active"]')).toBeNull();
    expect(ridge()?.getAttribute("data-track")).toBe("false");
    expect(setMarkerCoordinates).not.toHaveBeenCalled();
    const updates = setCamera.mock.calls.length;
    dimensions = { width: 820, height: 390 };
    await view.render(<RouteMap route={route} defaultFullscreen={false} userLocation={{ latitude: 49, longitude: 21 }} />);
    expect(setCamera).toHaveBeenCalledTimes(updates);
    await press("Pause route");
    expect(tick).toBeUndefined();
    expect(pivot()).toBeNull();
    expect(ridge()?.getAttribute("data-track")).toBe("true");
    expect(Number(view.container.querySelector('[data-marker="active"]')?.getAttribute("data-latitude")))
      .toBeCloseTo(center().latitude);
    now += 15000;
    await press("Play route");
    expect(setCamera.mock.calls.at(-1)?.[0].zoom).toBe(16);
    expect(center()).toEqual(path.atFraction(400 / 4000).coordinate);
    await press("Playback speed");
    expect(button("Playback speed")?.textContent).toBe("1.5×");
    await advance(800);
    expect(center()).toEqual(path.atFraction(1000 / 4000).coordinate);
    await press("Playback speed");
    expect(button("Playback speed")?.textContent).toBe("2×");
    await advance(800);
    expect(center()).toEqual(path.atFraction(1800 / 4000).coordinate);
    await press("Next route point");
    expect(center()).toEqual({ latitude: 49, longitude: 21 });
    await press("Previous route point");
    expect(center()).toEqual({ latitude: 48, longitude: 20 });
    await advance(3999);
    expect(tick).toBeDefined();
    await advance(1);
    expect(tick).toBeUndefined();
    expect(controls.accessibilityValue?.now).toBe(4000);
    expect(button("Play route")).toBeTruthy();
    await press("Playback speed");
    expect(button("Playback speed")?.textContent).toBe("1×");
    await press("Play route");
    expect(controls.accessibilityValue?.now).toBe(0);
    await tapProfile(210);
    expect(tick).toBeUndefined();
    expect(controls.accessibilityValue?.now).toBe(2200);
    await press("Play route");
    // An 8 km profile covers the same 400 meters in 800 ms at 1× as the 4 km profile.
    const longer = points.map(point => ({ ...point, distance: point.distance * 2 }));
    const geoJson = { features: [{
      geometry: { type: "LineString", coordinates: longer.map(point => [point.lng, point.lat]) },
      properties: { elevationProfile: { points: longer } },
    }, ...Array.from({ length: 11 }, (_, index) => ({
      geometry: { type: "Point", coordinates: [20 + index / 5, 48 + index / 5] },
      properties: { name: `Stop ${index + 1}` },
    }))] };
    await view.render(<RouteMap route={{ ...route, id: "other", geoJson }} />);
    expect(tick).toBeUndefined();
    await press("Play route");
    await advance(800);
    expect(center()).toEqual(path.atFraction(400 / 8000).coordinate);
    // The chart scrolls between elevation samples, before the cursor can leave the viewport.
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 3, animated: false });
    await advance(800);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 6, animated: false });
    await press("Pause route");
  } finally {
    clear.mockRestore();
    timer.mockRestore();
    clock.mockRestore();
  }
});

test("autoPlay waits for Google Maps, takes priority over GPS and respects a manual pause", async () => {
  const ready = mock();
  const render = (profileDistance?: number, autoPlay = true) => view.render(
    <RouteMap route={{ ...route, profileDistance, autoPlay }} defaultFullscreen={false}
      onMapReady={ready} userLocation={{ latitude: 50, longitude: 22 }} />
  );
  const pause = () => view.container.querySelector<HTMLButtonElement>('[aria-label="Pause route"]');
  getCamera.mockImplementation(async () => ({ ...await readCamera(), ...setCamera.mock.calls.at(-1)?.[0] }));
  await render(2200);
  expect(mountedCamera.center).toEqual({ latitude: 49, longitude: 21 });
  expect(pause()).toBeNull();
  await act(async () => camera.onMapReady!());
  expect(ready).toHaveBeenCalledTimes(1);
  await expectDelayedPlayback(pause);
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({
    center: { latitude: 49, longitude: 21 }, zoom: 16,
  }));
  await act(async () => pause()!.click());
  await render(2200);
  await act(async () => camera.onMapReady!());
  expect(pause()).toBeNull();
  await render(0);
  await expectDelayedPlayback(pause);
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ center: { latitude: 48, longitude: 20 } }));
  await render(2200);
  await expectDelayedPlayback(pause);
  expect(view.container.textContent).toContain("Elevation: 800 m");
  await render(4000);
  expect(pause()).toBeNull();
  expect(view.container.textContent).toContain("Elevation: 650 m");
  await render(1);
  expect(pause()).toBeNull();
  await render();
  await expectDelayedPlayback(pause);
  expect(view.container.textContent).toContain("Elevation: 415 m");
  await render(undefined, false);
  expect(pause()).toBeNull();
});

test("profileDistance opens at zero ahead of GPS and refocuses a mounted map on demand", async () => {
  const render = (profileDistance?: number) => view.render(
    <RouteMap route={{ ...route, profileDistance }} defaultFullscreen={false}
      userLocation={{ latitude: 49, longitude: 21 }} />
  );
  const active = () => view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude");
  await render(0);
  expect(mountedCamera.center).toEqual({ latitude: 48, longitude: 20 });
  expect(setCamera).not.toHaveBeenCalled();
  expect(active()).toBe("48");
  expect(view.container.textContent).toContain("Elevation: 415 m");

  await render(4000);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 50, longitude: 22 } });
  expect(active()).toBe("50");
  expect(view.container.textContent).toContain("Elevation: 650 m");

  await tapProfile(210);
  setCamera.mockClear();
  await render(4000);
  await render();
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.textContent).toContain("Elevation: 800 m");
  await render(4000);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 50, longitude: 22 } });
  expect(active()).toBe("50");
});

test("a distance between profile samples leaves the initial location behavior intact", async () => {
  await view.render(<RouteMap route={{ ...route, profileDistance: 1 }} defaultFullscreen={false}
    userLocation={{ latitude: 50, longitude: 22 }} />);
  expect(mountedCamera.center).toEqual({ latitude: 50, longitude: 22 });
  expect(view.container.textContent).toContain("Elevation: 650 m");
});

test("starts at the on-route location and merges the location and profile markers", async () => {
  const userLocation = { latitude: 49, longitude: 21 };
  await view.render(<RouteMap route={route} userLocation={userLocation} defaultFullscreen={false} />);

  expect(mountedCamera.center).toEqual(userLocation);
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.textContent).toContain("Elevation: 800 m");
  expect(view.container.querySelectorAll("[data-marker='Your location']")).toHaveLength(1);
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();

  await tapProfile(350);
  expect(view.container.querySelector("[data-marker='Your location']")?.getAttribute("data-latitude")).toBe("49");
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("50");

  await act(async () => view.container.querySelector<HTMLElement>("button[aria-label='Center on my location']")?.click());
  expect(setCamera).toHaveBeenLastCalledWith({ center: userLocation });
  expect(view.container.textContent).toContain("Elevation: 800 m");
  expect(view.container.querySelectorAll("[data-marker='Your location']")).toHaveLength(1);
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();
});

test("a late first location updates the marker without recentering the map", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  await view.render(<RouteMap route={route} defaultFullscreen={false} userLocation={{ latitude: 47.9, longitude: 19.9 }} />);
  expect(camera.initialCamera.center).toEqual({ latitude: 49, longitude: 21 });
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("48");
});

test("starts at the closest route point when the first location fix is off-route", async () => {
  const firstFix = { latitude: 47.9, longitude: 19.9 };
  await view.render(<RouteMap route={route} defaultFullscreen={false} userLocation={firstFix} />);

  expect(mountedCamera.center).toEqual({ latitude: 48, longitude: 20 });
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-marker='Your location']")?.getAttribute("data-latitude")).toBe("47.9");
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("48");

  await view.render(<RouteMap route={route} defaultFullscreen={false} userLocation={{ latitude: 48.1, longitude: 20.3 }} />);
  expect(camera.initialCamera.center).toEqual(mountedCamera.center);
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("48");
});

test("keeps the elevation line above the strips and reserves height only for strips in use", async () => {
  const y = (fill: string) => Number(view.container.querySelector(`rect[fill='${fill}']`)?.getAttribute("y"));
  const maxLineY = () => {
    const path = view.container.querySelector(`path[stroke='${theme.colors.primary}']`)?.getAttribute("d");
    expect(path).toMatch(/^M/);
    return Math.max(...Array.from(path?.matchAll(/[ML][^ ]+ ([^ ]+)/g) ?? [], (match) => Number(match[1])));
  };
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  expect(maxLineY()).toBeLessThan(y("#ace"));
  const bothStripsY = y("#ace");
  expect(y("url(#surface-asphalt)")).toBe(bothStripsY + 16);

  await view.render(<RouteMap route={{ ...route, surface: undefined }} defaultFullscreen={false} />);
  expect(maxLineY()).toBeLessThan(y("#ace"));
  expect(y("#ace")).toBe(bothStripsY + 16);

  await view.render(<RouteMap route={{ ...route, routes: undefined }} defaultFullscreen={false} />);
  expect(maxLineY()).toBeLessThan(y("url(#surface-asphalt)"));
  expect(y("url(#surface-asphalt)")).toBe(bothStripsY + 16);
});

test("taps the native surface strip for its label without moving the selected point", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  await tapProfile(350);
  expect(controls.accessibilityValue?.now).toBe(points[2].distance);
  setCamera.mockClear();

  const surfaceY = Number(view.container.querySelector("rect[fill='url(#surface-asphalt)']")?.getAttribute("y"));
  const touch = { nativeEvent: { locationX: 65, locationY: surfaceY + 2, pageX: 65, pageY: surfaceY + 2 } };
  await act(async () => {
    controls.onResponderGrant?.(touch);
    controls.onResponderRelease?.(touch);
  });

  expect(view.container.textContent).toContain("Asphalt (0 km - 2.4 km)");
  expect(controls.accessibilityValue?.now).toBe(points[2].distance);
  expect(setCamera).not.toHaveBeenCalled();
  await act(async () => controls.onResponderGrant?.({ nativeEvent: { locationX: 350, locationY: 60 } }));
  expect(view.container.textContent).not.toContain("Asphalt (0 km - 2.4 km)");
});

test("opens the embedded route picker without a location, fullscreen controls, or a selected profile point", async () => {
  const secondRoute = { ...route, id: "second", name: "Second route" };
  const onRoutePickerDismiss = mock();
  const mapInsets = { top: 30, left: 6, right: 8, bottom: 72 };
  await view.render(<RouteMap routes={[route, secondRoute]} allowFullscreen={false}
    mapInsets={mapInsets} supportedOrientations={["portrait"]} onRoutePickerDismiss={onRoutePickerDismiss}
    appearance={{ modalStatusBarStyle: "dark-content" }}
    renderRoutePicker={({ onDismiss }) => <button onClick={onDismiss}>Dismiss picker</button>} />);

  const open = view.container.querySelector<HTMLElement>("button[aria-label='Choose route']")!;
  expect(open).toBeTruthy();
  expect(camera.mapPadding).toEqual(mapInsets);
  await act(async () => open.click());
  const dialog = view.container.querySelector("[role='dialog']");
  expect(dialog?.getAttribute("data-presentation")).toBe("overFullScreen");
  expect(dialog?.getAttribute("data-orientations")).toBe("portrait");
  expect(setBarStyle).toHaveBeenCalledWith("dark-content");
  await act(async () => closeModal());
  expect(view.container.querySelector("[role='dialog']")).toBeNull();
  expect(onRoutePickerDismiss).toHaveBeenCalledTimes(1);

  await act(async () => open.click());
  await act(async () => view.container.querySelector<HTMLElement>("[role='dialog'] button")?.click());
  expect(onRoutePickerDismiss).toHaveBeenCalledTimes(2);
});

test("synchronizes chart gestures, map taps, and accessible chart actions", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  const active = () => view.container.querySelector("[data-marker='active']")?.getAttribute("data-latitude");
  expect(active()).toBeUndefined();
  expect(controls.onStartShouldSetResponder?.()).toBe(true);
  await tapProfile(210);
  expect(active()).toBe("49");
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 }, zoom: 16 });
  const header = view.container.querySelector("button[aria-label='Expand route profile']")?.parentElement;
  expect(header?.textContent).toContain("2 km 200 m · Elevation: 800 m · Ridge");
  expect(header?.textContent).toContain("Asphalt (0 km - 2.4 km) · A12 (0 km - 4 km)");
  expect(view.container.textContent?.match(/Elevation: 800 m/g)).toHaveLength(1);
  await startDrag(360);
  expect(active()).toBe("50");
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 50, longitude: 22 } });
  expect(view.container.textContent).toContain("Natural");
  await act(async () => { controls.onAccessibilityAction?.({ nativeEvent: { actionName: "decrement" } }); });
  expect(active()).toBe("49");
  await act(async () => { controls.onAccessibilityAction?.({ nativeEvent: { actionName: "increment" } }); });
  expect(active()).toBe("50");
  setCamera.mockClear();
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 48, longitude: 20 } } }));
  expect(active()).toBe("48");
  await act(async () => { view.container.querySelector("[data-marker='Ridge']")?.click(); });
  expect(active()).toBe("49");
  expect(controls.accessibilityValue?.now).toBe(points[1].distance);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 }, zoom: 16 });
  expect(animateCamera).not.toHaveBeenCalled();
});

test("preview bearing ignores jitter across north and responds to accumulated turns", () => {
  expect(previewHeading(undefined, 2)).toBe(2);
  expect(previewHeading(359, 3)).toBe(359);
  expect(previewHeading(3, 359)).toBe(3);
  let heading = 0;
  for (const target of [1, 359, 1, 2, 3, 4, 5]) heading = previewHeading(heading, target);
  expect(heading).toBe(0);
  expect(previewHeading(heading, 6)).toBeCloseTo(1.2);
  expect(previewHeading(heading, 354)).toBeCloseTo(358.8);
  expect(previewHeading(heading, 90)).toBe(90);
  expect(previewHeading(heading, 180)).toBe(180);
});

test("small pivot movements update the marker while the camera waits for accumulated movement", async () => {
  const samples = points.map((point, index) => ({ ...point, lat: 48 + index / 111195, lng: 20 }));
  const shortRoute = { ...route, geoJson: { features: [{
    geometry: { type: "LineString", coordinates: samples.map(({ lng, lat }) => [lng, lat]) },
    properties: { elevationProfile: { points: samples } },
  }] } };
  await view.render(<RouteMap route={shortRoute} defaultFullscreen={false} />);
  await startDrag(60);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 48, longitude: 20 } });
  setCamera.mockClear();
  await act(async () => controls.onResponderMove?.(profileTouch(210)));
  expect(setCamera).not.toHaveBeenCalled();
  expect(setMarkerCoordinates.mock.calls.at(-1)?.[0].latitude).toBeCloseTo(samples[1].lat, 8);
  await act(async () => controls.onResponderMove?.(profileTouch(360)));
  expect(setCamera.mock.calls.at(-1)?.[0].center.latitude).toBeCloseTo(samples[2].lat, 8);
});

test("automatic heading looks 1.5 km along the path and keeps the final approach", () => {
  const degree = 1 / 111195;
  const start = { latitude: 0, longitude: 0 };
  const corner = { latitude: 0, longitude: 750 * degree };
  const end = { latitude: 3000 * degree, longitude: 750 * degree };
  const path = createProfilePath([[start, corner, end]])!;
  expect(path.headingAhead()).toBeCloseTo(45, 3);
  expect(path.headingAhead(path.nearest(corner, 0.2).distance)).toBeCloseTo(0);
  expect(path.headingAhead(path.nearest(end, 1).distance)).toBeCloseTo(0);
  const loop = createProfilePath([[start, corner, start]])!;
  expect(loop.headingAhead()).toBeCloseTo(90);
  expect(loop.headingAhead(loop.nearest(start, 1).distance)).toBeCloseTo(270);
  const acrossDateLine = createProfilePath([[{ ...start, longitude: 179.999 }, { ...start, longitude: -179.98 }]])!;
  expect(acrossDateLine.headingAhead()).toBeCloseTo(90);
});

test("keeps small sideways offsets and corrects larger offsets to 50 meters", () => {
  const path = createProfilePath([[{ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }]])!;
  const position = path.at(0.4);

  const close = path.cameraCenter(position, { latitude: 0.0003, longitude: 0.3 }, 50);
  expect(close.longitude).toBeCloseTo(0.4, 8);
  expect(close.latitude).toBeCloseTo(0.0003, 8);

  const far = path.cameraCenter(position, { latitude: 0.001, longitude: 0.3 }, 50);
  expect(far.longitude).toBeCloseTo(0.4, 8);
  expect(far.latitude * 111_195).toBeCloseTo(50, 2);
});

test("recenters on a sustained turn but keeps tolerance for a short detour", () => {
  const before = { latitude: 0, longitude: 0 };
  const corner = { latitude: 0, longitude: 0.01 };
  const path = createProfilePath([[before, corner, { latitude: 0.01, longitude: 0.01 }]])!;
  const turn = path.at(0.01);
  const previousCenter = { latitude: 0.0003, longitude: 0.0099 };
  expect(path.cameraCenter(turn, previousCenter, 50)).toEqual(turn.coordinate);

  const afterTurn = path.at(0.015);
  const afterCenter = path.cameraCenter(afterTurn, previousCenter, 50);
  expect(afterCenter.latitude).toBeCloseTo(afterTurn.coordinate.latitude, 8);
  expect(afterCenter.longitude).toBeCloseTo(previousCenter.longitude, 8);

  const detour = createProfilePath([[before, corner, { latitude: 0.00005, longitude: 0.01005 },
    { latitude: 0, longitude: 0.0101 }, { latitude: 0, longitude: 0.02 }]])!;
  const shortBend = detour.at(0.01007);
  const detourCenter = detour.cameraCenter(shortBend, previousCenter, 50);
  expect(detourCenter.latitude).toBeCloseTo(previousCenter.latitude, 7);
});

test("moves the marker along the route bend while the camera stays within its lateral tolerance", async () => {
  const originalRequest = globalThis.requestAnimationFrame;
  const originalCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  let frameClock = 0;
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++frameId, callback);
    return frameId;
  };
  globalThis.cancelAnimationFrame = (id) => { frames.delete(id); };

  async function advanceFrame(elapsed: number) {
    const [frame] = frames;
    expect(frame).toBeDefined();
    if (!frame) return;
    frames.delete(frame[0]);
    await act(async () => frame[1](frameClock + elapsed));
  }

  const bend = {
    ...route,
    geoJson: {
      features: [{
        geometry: { type: "LineString", coordinates: [[20, 48], [20, 50], [22, 50]] },
        properties: {
          elevationProfile: { points: [points[0], { ...points[1], lat: 50.2, lng: 20 }, points[2]] },
        },
      }],
    },
  };

  try {
    reduceMotion = false;
    await view.render(<RouteMap route={bend} defaultFullscreen={false} />);
    await startDrag(60);
    setCamera.mockClear();
    await act(async () => controls.onResponderMove?.(profileTouch(210)));
    await act(async () => controls.onResponderMove?.(profileTouch(360)));
    expect(frames.size).toBe(1);
    frameClock = performance.now();

    await advanceFrame(45);
    const first = setCamera.mock.calls.at(-1)?.[0].center;
    expect(first.longitude).toBe(20);
    expect(first.latitude).toBeGreaterThan(48);
    expect(first.latitude).toBeLessThan(50);
    expect(setMarkerCoordinates).toHaveBeenLastCalledWith(first);

    await advanceFrame(90);
    const second = setCamera.mock.calls.at(-1)?.[0].center;
    const secondMarker = setMarkerCoordinates.mock.calls.at(-1)?.[0];
    expect(secondMarker.latitude).toBeCloseTo(50, 8);
    expect(secondMarker.longitude).toBeGreaterThan(20);
    expect(secondMarker.longitude).toBeLessThan(22);
    expect(second.longitude).toBeCloseTo(secondMarker.longitude, 8);
    expect(second.latitude).toBeLessThan(50);
    expect(second.latitude).toBeGreaterThan(49.9995);

    await advanceFrame(130);
    expect(setMarkerCoordinates).toHaveBeenLastCalledWith({ latitude: 50, longitude: 22 });
    expect(setCamera.mock.calls.at(-1)?.[0].center.longitude).toBeCloseTo(22, 8);

    await act(async () => controls.onResponderMove?.(profileTouch(210)));
    frameClock = performance.now();
    await advanceFrame(130);
    expect(setMarkerCoordinates).toHaveBeenLastCalledWith({ latitude: 50, longitude: 20 });
    expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 50, longitude: 20 } });

    await act(async () => controls.onResponderMove?.(profileTouch(360)));
    await act(async () => camera.onTouchStart());
    expect(frames.size).toBe(0);
  } finally {
    globalThis.requestAnimationFrame = originalRequest;
    globalThis.cancelAnimationFrame = originalCancel;
  }
});


test("keeps longer profiles compact and moves the cursor from start to finish as the chart scrolls", async () => {
  const { features } = route.geoJson as { features: object[] };
  const [line] = features;
  const routeWithStops = (count: number) => ({
    ...route,
    geoJson: {
      features: [line, ...Array.from({ length: count }, (_, index) => ({
        geometry: { type: "Point", coordinates: [20 + index / 5, 48 + index / 5] },
        properties: { name: `Stop ${index + 1}` },
      }))],
    },
  });
  const scrollContainer = () => view.container.querySelector("[data-horizontal='true']");
  const chartWidth = () => Number((scrollContainer() ?? view.container)
    .querySelector("svg[height='180']")?.getAttribute("width"));

  await view.render(<RouteMap route={routeWithStops(10)} defaultFullscreen={false} />);
  expect(scrollContainer()).toBeNull();
  expect(chartWidth()).toBe(360);

  await view.render(<RouteMap route={routeWithStops(11)} defaultFullscreen={false} />);
  expect(scrollContainer()?.getAttribute("data-bounces")).toBe("false");
  expect(scrollContainer()?.getAttribute("data-overscroll")).toBe("never");
  const axis = scrollContainer()?.previousElementSibling;
  expect(axis?.tagName).toBe("svg");
  expect(axis?.textContent).toMatch(/\d+ m/);
  expect(scrollContainer()?.querySelector("svg")?.textContent).not.toMatch(/\d+ m(?![a-z])/);
  const axisWidth = Number(axis?.getAttribute("width"));
  expect(chartWidth() + axisWidth).toBe(423);
  const distanceTick = [...(scrollContainer()?.querySelectorAll("text") ?? [])]
    .find((tick) => tick.textContent === "0 km");
  expect(Number(distanceTick?.getAttribute("y"))).toBe(167);
  const cursorX = () => Number(view.container.querySelector(`line[stroke='${theme.chart.cursorStroke}']`)?.getAttribute("x1"));
  const start = cursorX();
  const scrollEvent = (x: number) => ({ nativeEvent: { contentOffset: { x } } });
  expect(start).toBeGreaterThan(0);
  await act(async () => profileScroll.onScroll(scrollEvent(30)));
  expect(cursorX()).toBe(start);

  await act(async () => {
    profileScroll.onScrollBeginDrag();
    profileScroll.onScroll(scrollEvent(-25));
  });
  expect(cursorX()).toBe(start);
  expect(view.container.textContent).toContain("Elevation: 415 m");

  await act(async () => profileScroll.onScroll(scrollEvent(30)));
  expect(cursorX()).toBeGreaterThan(start);
  expect(view.container.textContent).toContain("Elevation: 800 m");
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 } });

  await act(async () => profileScroll.onScrollEndDrag(scrollEvent(100)));
  expect(cursorX()).toBeGreaterThan(360 - axisWidth);
  expect(scrollContainer()?.previousElementSibling).toBe(axis);
  expect(view.container.textContent).toContain("Elevation: 650 m");
  expect(scrollTo).not.toHaveBeenCalled();

  const chartPressEvent = (pageX: number): ChartPressEvent => ({
    nativeEvent: { locationX: start, pageX, pageY: 100 },
  });
  await act(async () => {
    pressChart.onPressIn?.(chartPressEvent(240));
    pressChart.onPressMove?.(chartPressEvent(120));
    pressChart.onPress(chartPressEvent(240));
  });
  expect(view.container.textContent).toContain("Elevation: 650 m");
  expect(scrollTo).not.toHaveBeenCalled();

  await act(async () => {
    pressChart.onPressIn?.(chartPressEvent(85));
    pressChart.onPress(chartPressEvent(85));
  });
  expect(cursorX()).toBe(start);
  expect(view.container.textContent).toContain("Elevation: 415 m");
  expect(scrollTo).toHaveBeenCalledWith({ x: 0, animated: false });

  await view.render(<RouteMap route={routeWithStops(32)} defaultFullscreen={false} />);
  expect(chartWidth() + axisWidth).toBe(576);
});

test("keeps selection when opening and dismissing the localized expanded chart", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} lang="de" />);
  await tapProfile(210);
  const expand = view.container.querySelector("button[aria-label='Routenprofil erweitern']")!;
  const collapse = expand.previousElementSibling as HTMLButtonElement;
  expect(collapse.getAttribute("aria-label")).toBe("Routenprofil einklappen");
  await act(async () => collapse.click());
  expect(collapse.getAttribute("aria-label")).toBe("Routenprofil wiederherstellen");
  expect(view.container.querySelector(`line[stroke='${theme.chart.cursorStroke}']`)).toBeNull();
  expect(view.container.textContent).toContain("800 m");
  expect(expand.getAttribute("aria-label")).toBe("Routenprofil erweitern");
  await act(async () => expand.click());
  expect(view.container.querySelector("[role='dialog']")?.textContent).toContain("800 m");
  const close = view.container.querySelector("[role='dialog'] button[aria-label='Routenprofil minimieren']");
  expect(close?.getAttribute("aria-label")).toBe("Routenprofil minimieren");
  await act(async () => close?.click());
  expect(view.container.querySelector("[role='dialog']")).toBeNull();
  expect(collapse.getAttribute("aria-label")).toBe("Routenprofil wiederherstellen");
  await act(async () => collapse.click());
  expect(view.container.querySelector(`line[stroke='${theme.chart.cursorStroke}']`)).toBeTruthy();
  await act(async () => expand.click());
  await act(async () => closeModal());
  expect(view.container.querySelector("[role='dialog']")).toBeNull();
});

test("keeps a map without elevation and resets selection for a different route", async () => {
  chartSize = { width: 5, height: 2 };
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  expect(view.container.querySelector("svg[width='5']")).toBeNull();
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 49, longitude: 21 } } }));
  expect(view.container.querySelector("[data-marker='active']")).toBeTruthy();
  await view.render(<RouteMap defaultFullscreen={false} route={{ ...route, id: "empty", geoJson: {} }} />);
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();
  expect(view.container.querySelector("button[aria-label='Expand route profile']")).toBeNull();
  expect(view.container.querySelector("button[aria-label='Open route map fullscreen']")).toBeTruthy();
  expect(view.container.querySelector("[data-provider='google']")).toBeTruthy();
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 49, longitude: 21 } } }));
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();
});

test("opens edge to edge by default with the map controls inside the safe area", async () => {
  await view.render(<RouteMap route={route} />);
  const dialog = view.container.querySelector("[role='dialog']");
  expect(dialog?.getAttribute("data-presentation")).toBe("fullScreen");
  expect(dialog?.getAttribute("data-under-status-bar")).toBe("true");
  expect(dialog?.getAttribute("data-under-navigation-bar")).toBe("true");
  expect(dialog?.querySelector("[data-provider='google']")?.closest("[data-safe-area]")).toBeNull();
  expect(dialog?.querySelector("[data-safe-area] button[aria-label='Exit route map fullscreen']")).toBeTruthy();
  expect(dialog?.querySelector("[data-safe-area] button[aria-label='Expand route profile']")).toBeTruthy();
});

test("can start embedded and keeps the selected point and camera across fullscreen transitions", async () => {
  const button = (name: string) => view.container.querySelector<HTMLElement>("button[aria-label='" + name + "']");
  const dialog = () => view.container.querySelector("[role='dialog']");
  await view.render(<RouteMap route={route} defaultFullscreen={false} height={300} />);
  expect(dialog()).toBeNull();
  expect(view.container.querySelector("[data-status-style]")).toBeNull();
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 49, longitude: 21 } } }));
  getCamera.mockClear();
  await act(async () => button("Open route map fullscreen")!.click());
  expect(dialog()?.getAttribute("data-presentation")).toBe("fullScreen");
  expect(view.container.querySelector("[data-status-style=light-content]")).toBeTruthy();
  expect(dialog()?.querySelector("[data-marker='active']")?.getAttribute("data-latitude")).toBe("49");
  expect(camera.initialCamera.zoom).toBe(16);

  await act(async () => button("Expand route profile")!.click());
  expect(dialog()?.querySelector("[data-safe-area]")?.textContent).toContain("800 m");
  await act(async () => closeModal());
  expect(button("Minimize route profile")).toBeNull();
  expect(button("Exit route map fullscreen")).toBeTruthy();

  await act(async () => button("Exit route map fullscreen")!.click());
  expect(dialog()).toBeNull();
  expect(view.container.querySelector("[data-status-style]")).toBeNull();
  expect(camera.initialCamera.zoom).toBe(16);
  expect(getCamera).toHaveBeenCalledTimes(2);
  expect(button("Open route map fullscreen")).toBeTruthy();
});

test("lets a launcher close the fullscreen map and collapses the profile first on Back", async () => {
  const onClose = mock();
  const button = (name: string) => view.container.querySelector<HTMLElement>(
    `button[aria-label="${name}"]`,
  );
  await view.render(<RouteMap route={route} onClose={onClose} />);

  const mapCloseIcon = button("Close route map")!.innerHTML;
  await act(async () => button("Expand route profile")!.click());
  expect(button("Minimize route profile")!.innerHTML).toBe(mapCloseIcon);
  await act(async () => button("Minimize route profile")!.click());
  expect(onClose).not.toHaveBeenCalled();
  expect(button("Minimize route profile")).toBeNull();

  await act(async () => button("Expand route profile")!.click());
  await act(async () => closeModal());
  expect(onClose).not.toHaveBeenCalled();
  expect(button("Minimize route profile")).toBeNull();

  await act(async () => closeModal());
  expect(onClose).toHaveBeenCalledTimes(1);
  await act(async () => button("Close route map")!.click());
  expect(onClose).toHaveBeenCalledTimes(2);
  expect(getCamera).not.toHaveBeenCalled();
});

test("the host can leave the picker open until the replacement map is ready", async () => {
  const second = { ...route, id: "second", name: "Second route", zoomVertical: 9 };
  const onDismissed = mock();
  let dismiss: () => void;
  await view.render(<RouteMap routes={[route, second]} allowFullscreen={false}
    userLocation={{ latitude: 47.9, longitude: 19.9 }}
    onRoutePickerDismiss={onDismissed} onMapReady={() => dismiss()}
    renderRoutePicker={({ onSelectRoute, onDismiss, selectedRouteId }) => {
      dismiss = onDismiss;
      return <button data-route-id={selectedRouteId} onClick={() => onSelectRoute(second.id, true)}>Switch</button>;
    }} />);

  await act(async () => view.container.querySelector<HTMLElement>("button[aria-label='Choose route']")!.click());
  await act(async () => view.container.querySelector<HTMLElement>("[data-route-id]")!.click());
  expect(view.container.querySelector("[data-route-id]")?.getAttribute("data-route-id")).toBe(second.id);
  expect(mountedCamera.zoom).toBe(9);
  expect(mountedCamera.center).toEqual({ latitude: 48, longitude: 20 });
  expect(setCamera).not.toHaveBeenCalled();
  expect(onDismissed).not.toHaveBeenCalled();
  await act(async () => camera.onMapReady?.());
  expect(view.container.querySelector("[role='dialog']")).toBeNull();
  expect(onDismissed).toHaveBeenCalledTimes(1);
});

test("uses the host picker to switch routes while keeping the fullscreen map open", async () => {
  const secondRoute = { ...route, id: "second", name: "Second route", zoomVertical: 10 };
  const button = (name: string) => view.container.querySelector<HTMLElement>(
    `button[aria-label="${name}"]`,
  )!;
  const onClose = mock();
  await view.render(<RouteMap routes={[route, secondRoute]} onClose={onClose}
    renderRoutePicker={({ routes, selectedRouteId, onSelectRoute, onDismiss }) => (
      <div data-selected-route={selectedRouteId}>
        {routes.map(({ id, name }) => (
          <button key={id} aria-label={name} onClick={() => onSelectRoute(id)}>{name}</button>
        ))}
        <button aria-label="Cancel" onClick={onDismiss}>Cancel</button>
      </div>
    )} />);

  const mapModal = view.container.querySelector("[role='dialog']");
  expect(button("Choose route").textContent).toContain(route.name);
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 49, longitude: 21 } } }));
  await act(async () => button("Choose route").click());
  expect(view.container.querySelector("[data-selected-route]")?.getAttribute("data-selected-route")).toBe(route.id);
  await act(async () => button("Cancel").click());
  expect(view.container.querySelector("[data-marker='active']")).toBeTruthy();
  await act(async () => button("Choose route").click());
  await act(async () => closeModal());
  expect(onClose).not.toHaveBeenCalled();
  expect(view.container.querySelector("[data-selected-route]")).toBeNull();

  await act(async () => button("Choose route").click());
  await act(async () => button(secondRoute.name).click());
  expect(view.container.querySelector("[role='dialog']")).toBe(mapModal);
  expect(view.container.querySelector("[data-selected-route]")).toBeNull();
  expect(camera.initialCamera.zoom).toBe(10);
  expect(button("Choose route").textContent).toContain(secondRoute.name);
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();
});

test("centers and changes routes from the expanded profile", async () => {
  const secondRoute = { ...route, id: "second", name: "Second route" };
  const userLocation = { latitude: 48, longitude: 20 };
  const button = (name: string) => view.container.querySelector<HTMLElement>(`button[aria-label="${name}"]`);
  const profileHeader = () => button("Minimize route profile")?.parentElement;

  await view.render(<RouteMap routes={[route, secondRoute]} userLocation={userLocation}
    renderRoutePicker={({ onSelectRoute }) => (
      <button aria-label="Pick second route" onClick={() => onSelectRoute(secondRoute.id)} />
    )} />);
  await act(async () => button("Expand route profile")?.click());
  await tapProfile(350);

  setCamera.mockClear();
  const center = profileHeader()?.querySelector<HTMLElement>("button[aria-label='Center on my location']");
  expect(center).toBeTruthy();
  await act(async () => center?.click());
  expect(setCamera).toHaveBeenLastCalledWith({ center: userLocation });
  expect(profileHeader()).toBeTruthy();
  expect(view.container.textContent).toContain("Elevation: 415 m");

  const choose = () => profileHeader()?.querySelector<HTMLElement>("button[aria-label='Choose route']");
  expect(choose()).toBeTruthy();
  await act(async () => choose()?.click());
  expect(button("Pick second route")).toBeTruthy();
  await act(async () => closeModal());
  expect(button("Pick second route")).toBeNull();
  expect(profileHeader()).toBeTruthy();

  await act(async () => choose()?.click());
  await act(async () => button("Pick second route")?.click());
  expect(button("Pick second route")).toBeNull();
  expect(choose()?.textContent).toContain(secondRoute.name);
  expect(profileHeader()).toBeTruthy();
});

test("can hide the map fullscreen control independently of chart expansion", async () => {
  await view.render(<RouteMap route={route} allowFullscreen={false} />);
  expect(view.container.querySelector("button[aria-label='Open route map fullscreen']")).toBeNull();
  const chartControl = view.container.querySelector<HTMLElement>("button[aria-label='Expand route profile']");
  await act(async () => chartControl!.click());
  expect(view.container.querySelector("[role='dialog']")?.getAttribute("data-presentation")).toBe("fullScreen");
});

test("download estimates are limited to measured styles, bounds and zoom levels", () => {
  expect(estimatedSize(MapboxMapType.Outdoors3D, savedRegion)).toBe("Est. 325 MB");
  expect(estimatedSize(MapboxMapType.Outdoors, savedRegion)).toBe("Est. 108 MB");
  expect(estimatedSize(MapboxMapType.Satellite, savedRegion)).toBe("Size unknown");
  expect(estimatedSize(MapboxMapType.Outdoors3D, { ...savedRegion, minZoom: 5 })).toBe("Size unknown");
});

test("offline mode keeps a saved choice and falls back to 3D Outdoors, then another complete pack", async () => {
  const { provider, manager } = offlineFixture();
  const pack = (mapType: MapboxMapType, percentage = 100, maxZoom = savedRegion.maxZoom) => ({
    name: mapboxOfflinePackOptions({ ...savedRegion, maxZoom, mapType }).name,
    status: async () => ({ percentage, completedResourceSize: 500 }),
  });
  manager.getPacks.mockResolvedValue([
    pack(MapboxMapType.Outdoors), pack(MapboxMapType.SatelliteStreets3D), pack(MapboxMapType.Outdoors3D),
    pack(MapboxMapType.Streets, 50), pack(MapboxMapType.Dark, 100, 10),
  ]);
  let offline: ReturnType<typeof useOfflineMap>;
  function Example({ selected }: { selected: MapboxMapType }) {
    offline = useOfflineMap(provider, selected);
    return <span>{offline.current.label}</span>;
  }
  await view.render(<Example selected={MapboxMapType.Outdoors} />);
  expect(offline!.enabled).toBe(true);
  expect(view.container.textContent).toBe("Outdoors");
  expect(offline!.options.map(({ label }) => label)).toEqual(["3D Outdoors", "3D Satellite Streets", "Outdoors"]);
  await act(async () => offline.option!.onSelect());
  await view.render(<Example selected={MapboxMapType.Streets} />);
  expect(view.container.textContent).toBe("Streets");
  await act(async () => offline.option!.onSelect());
  expect(view.container.textContent).toBe("3D Outdoors");
  await act(async () => offline.download(MapboxMapType.Outdoors3D));
  expect(manager.createPack).not.toHaveBeenCalled();
  expect(manager.getPacks).toHaveBeenCalledTimes(1);
  await act(async () => offline.remove(offline.saved[0]));
  expect(view.container.textContent).toBe("3D Satellite Streets");
  expect(manager.deletePack).toHaveBeenCalledTimes(1);
  expect(offline!.saved.length).toBe(2);
  await view.render(<Example selected={MapboxMapType.Outdoors} />);
  expect(view.container.textContent).toBe("Outdoors");
  expect(manager.getPack).not.toHaveBeenCalled();
});

test("the example shares a download with scripts, displays progress and skips a saved pack", async () => {
  const { provider, manager } = offlineFixture();
  let offline: ReturnType<typeof useOfflineMap>;
  function Example() {
    offline = useOfflineMap(provider, MapboxMapType.Streets);
    return null;
  }
  await view.render(<Example />);
  expect(offline!.enabled).toBe(false);
  expect(manager.createPack).not.toHaveBeenCalled();
  await act(async () => { void offline.download(MapboxMapType.Outdoors3D); void offline.download(MapboxMapType.Outdoors3D); });
  expect(manager.createPack).toHaveBeenCalledTimes(1);
  const [options, progress] = manager.createPack.mock.calls[0];
  expect(options).toEqual(mapboxOfflinePackOptions(savedRegion));
  await act(async () => progress({}, { state: "active", completedResourceCount: 2, requiredResourceCount: 8, completedResourceSize: 512 }));
  const details = { name: options.name, mapType: MapboxMapType.Outdoors3D, state: "downloading", percentage: 25,
    completedResourceCount: 2, requiredResourceCount: 8, bytes: 512, reused: false };
  expect(offline!.progress).toEqual(details);
  const onProgress = mock();
  const script = downloadMapboxOfflineRegion(provider, savedRegion, { onProgress });
  expect(onProgress).toHaveBeenCalledWith(25, details);
  expect(await getMapboxOfflineRegionStatus(provider, savedRegion)).toEqual({ name: options.name, state: "downloading", bytes: 512 });
  await act(async () => progress({}, { state: "complete", percentage: 100, completedResourceSize: 1024,
    completedResourceCount: 8, requiredResourceCount: 8 }));
  expect(await script).toEqual({ name: options.name, bytes: 1024, reused: false });
  expect(onProgress).toHaveBeenLastCalledWith(100, { ...details, state: "complete", percentage: 100, completedResourceCount: 8, bytes: 1024 });
  expect(offline!.enabled).toBe(true);
  expect(offline!.current.id).toBe(MapboxMapType.Outdoors3D);
  await act(async () => offline.download(MapboxMapType.Outdoors3D));
  expect(manager.createPack).toHaveBeenCalledTimes(1);
  expect(manager.deletePack).not.toHaveBeenCalled();
});

test("batch requests select styles, skip duplicates and report overall and per-map progress", async () => {
  const { provider, manager } = offlineFixture();
  const onProgress = mock();
  const { Outdoors, Outdoors3D, SatelliteStreets3D } = MapboxMapType;
  manager.getPack.mockResolvedValueOnce({ status: async () => ({ state: "complete", completedResourceSize: 42 }) });
  const result = downloadMapboxOfflineRegions(provider, savedRegion, [Outdoors, Outdoors, SatelliteStreets3D], { onProgress });
  await act(async () => {});
  expect(manager.createPack).toHaveBeenCalledTimes(1);
  const [options, update] = manager.createPack.mock.calls[0];
  expect(options.tilesets).toEqual(["mapbox://mapbox.mapbox-terrain-dem-v1"]);
  expect(options.styleURL).toContain("satellite-streets");
  expect(onProgress).toHaveBeenCalledWith(50, expect.objectContaining({ mapIndex: 0, reused: true, percentage: 100 }));
  update({}, { state: "active", percentage: 50, completedResourceSize: 2048 });
  expect(onProgress).toHaveBeenLastCalledWith(75, expect.objectContaining({
    mapType: SatelliteStreets3D, mapCount: 2, mapIndex: 1, percentage: 50, bytes: 2048,
  }));
  update({}, { state: "complete", percentage: null });
  expect((await result).map((r) => r.mapType)).toEqual([Outdoors, SatelliteStreets3D]);
  expect(onProgress).toHaveBeenLastCalledWith(100, expect.objectContaining({ state: "complete", bytes: 2048 }));
  const flat = mapboxOfflinePackOptions({ ...savedRegion, mapType: Outdoors });
  const terrain = mapboxOfflinePackOptions({ ...savedRegion, mapType: Outdoors3D });
  expect(terrain).toEqual(mapboxOfflinePackOptions(savedRegion));
  expect(terrain.tilesets).toEqual(options.tilesets);
  expect(flat.tilesets).toBeUndefined();
  expect(flat.name).toEqual("rrp_outdoors-v12_20.2_48.75_20.69_49.06_0_14");
  expect(flat.name).not.toEqual(terrain.name);
  expect(flat.styleURL).toBe(terrain.styleURL);
  expect(await getDownloadedMapboxRegions(provider, savedRegion)).toEqual([]);
});

function offlineFixture() {
  const manager = {
    getPacks: mock(async () => []),
    getPack: mock(async () => undefined),
    createPack: mock(async () => {}),
    subscribe: mock(async () => {}),
    unsubscribe: mock(),
    deletePack: mock(),
  };
  const provider = { type: "mapbox" as const, accessToken: "pk.example",
    sdk: { setAccessToken: mock(async () => null), offlineManager: manager } };
  return { provider, manager, name: mapboxOfflinePackOptions(savedRegion).name };
}

test("the download function passes each caller's bounds, zoom range and map style to Mapbox", async () => {
  const { provider, manager } = offlineFixture();
  const custom = {
    bounds: { west: -123.1, south: 37.5, east: -122.2, north: 37.9 },
    minZoom: 7,
    maxZoom: 13,
    mapType: MapboxMapType.Streets,
  };
  const local = downloadMapboxOfflineRegion(provider, savedRegion);
  const other = downloadMapboxOfflineRegion(provider, custom);
  await act(async () => {});
  expect(manager.createPack).toHaveBeenCalledTimes(2);
  const [[first, finishFirst], [second, finishSecond]] = manager.createPack.mock.calls;
  expect(first.name).not.toBe(second.name);
  expect(second).toMatchObject({
    bounds: [[-122.2, 37.9], [-123.1, 37.5]],
    minZoom: 7,
    maxZoom: 13,
    styleURL: "mapbox://styles/mapbox/streets-v12",
  });
  finishSecond({}, { state: "complete", completedResourceSize: 23 });
  finishFirst({}, { state: "complete", completedResourceSize: 42 });
  expect(await other).toMatchObject({ name: second.name, bytes: 23 });
  expect(await local).toMatchObject({ name: first.name, bytes: 42 });
});

test("a native script reads a saved pack without starting another download", async () => {
  const { provider, manager, name } = offlineFixture();
  manager.getPack.mockResolvedValue({ status: async () => ({ percentage: 100, completedResourceSize: 512 }) });
  expect(await getMapboxOfflineRegionStatus(provider, savedRegion)).toEqual({ name, state: "complete", bytes: 512 });
  const onProgress = mock();
  expect(await downloadMapboxOfflineRegion(provider, savedRegion, { onProgress }))
    .toEqual({ name, bytes: 512, reused: true });
  expect(onProgress).toHaveBeenCalledWith(100, expect.objectContaining({ reused: true, bytes: 512 }));
  expect(manager.createPack).not.toHaveBeenCalled();
  expect(manager.deletePack).not.toHaveBeenCalled();
  expect(manager.unsubscribe).not.toHaveBeenCalled();
});

test("concurrent script calls share progress and wait for completion, not just pack registration", async () => {
  const { provider, manager, name } = offlineFixture();
  const first = mock(), second = mock(), finished = mock();
  const a = downloadMapboxOfflineRegion(provider, savedRegion, { onProgress: first });
  const b = downloadMapboxOfflineRegion({ ...provider }, { ...savedRegion }, { onProgress: second });
  void a.then(finished);
  await act(async () => {});
  expect(manager.getPack).toHaveBeenCalledTimes(1);
  expect(manager.createPack).toHaveBeenCalledTimes(1);
  expect(await getMapboxOfflineRegionStatus(provider, savedRegion)).toMatchObject({ state: "downloading" });
  const [, progress] = manager.createPack.mock.calls[0];
  progress({}, { state: "active", percentage: 23.8 });
  expect(first).toHaveBeenLastCalledWith(23, expect.objectContaining({ percentage: 23 }));
  expect(second).toHaveBeenLastCalledWith(23, expect.objectContaining({ percentage: 23 }));
  expect(finished).not.toHaveBeenCalled();
  progress({}, { state: "complete", percentage: 100, completedResourceSize: 4096 });
  const result = { name, bytes: 4096, reused: false };
  expect(await Promise.all([a, b])).toEqual([result, result]);
  expect(first).toHaveBeenLastCalledWith(100, expect.objectContaining({ percentage: 100 }));
  expect(second).toHaveBeenLastCalledWith(100, expect.objectContaining({ percentage: 100 }));
  expect(manager.unsubscribe).toHaveBeenCalledWith(name);
});

test("a script attaches to an active native pack without restarting it", async () => {
  const { provider, manager, name } = offlineFixture();
  const resume = mock(async () => {});
  manager.getPack.mockResolvedValue({ resume, status: async () => ({ state: "active", percentage: 51 }) });
  const transfer = downloadMapboxOfflineRegion(provider, savedRegion);
  await act(async () => {});
  expect(manager.subscribe).toHaveBeenCalledTimes(1);
  expect(manager.createPack).not.toHaveBeenCalled();
  expect(resume).not.toHaveBeenCalled();
  manager.subscribe.mock.calls[0][1]({}, { state: "complete", percentage: null });
  expect(await transfer).toEqual({ name, bytes: 0, reused: false });
  expect(manager.unsubscribe).toHaveBeenCalledWith(name);
});

test("an interrupted pack resumes without deletion and a failed transfer can be retried", async () => {
  const { provider, manager } = offlineFixture();
  const resume = mock(async () => {});
  manager.getPack.mockResolvedValue({ resume, status: async () => ({
    requiredResourceCount: 40, completedResourceCount: 19, completedResourceSize: 64,
  }) });
  const attempt = downloadMapboxOfflineRegion(provider, savedRegion);
  await act(async () => {});
  expect(resume).toHaveBeenCalledTimes(1);
  manager.subscribe.mock.calls[0][2]({}, { message: "Connection lost" });
  await expect(attempt).rejects.toThrow("Connection lost");
  expect(manager.unsubscribe).toHaveBeenCalledTimes(1);
  const retry = downloadMapboxOfflineRegion(provider, savedRegion);
  await act(async () => {});
  expect(resume).toHaveBeenCalledTimes(2);
  manager.subscribe.mock.calls[1][1]({}, { state: "complete", percentage: 100, completedResourceSize: 128 });
  expect(await retry).toMatchObject({ bytes: 128, reused: false });
  expect(manager.createPack).not.toHaveBeenCalled();
  expect(manager.deletePack).not.toHaveBeenCalled();
});

test("Android retries partial terrain packs with the DEM tileset and preserves complete packs", async () => {
  const { Platform } = await import("react-native");
  const original = Platform.OS;
  try {
    Object.assign(Platform, { OS: "android" });
    const { provider, manager, name } = offlineFixture();
    const resume = mock();
    manager.getPack.mockResolvedValueOnce({ resume, status: async () => ({
      requiredResourceCount: 64, completedResourceCount: 20, completedResourceSize: 10,
    }) });
    const job = downloadMapboxOfflineRegion(provider, savedRegion);
    await act(async () => {});
    expect(manager.deletePack).toHaveBeenCalledWith(name);
    expect(resume).not.toHaveBeenCalled();
    const [options, finish] = manager.createPack.mock.calls[0];
    expect(options.tilesets).toEqual(["mapbox://mapbox.mapbox-terrain-dem-v1"]);
    finish({}, { state: "complete", completedResourceSize: 512 });
    await job;
    manager.getPack.mockResolvedValueOnce({ status: async () => ({ percentage: 100, completedResourceSize: 512 }) });
    expect((await downloadMapboxOfflineRegion(provider, savedRegion)).reused).toBe(true);
    expect(manager.deletePack).toHaveBeenCalledTimes(1);
  } finally {
    Object.assign(Platform, { OS: original });
  }
});

test("standalone offline imports share the native helpers and exclude browser-only styles", () => {
  expect(offline.downloadMapboxOfflineRegion).toBe(downloadMapboxOfflineRegion);
  expect(nativeProfile.mapboxMapTypes).toBe(presets.nativeMapboxMapTypes);
  expect(presets.mapboxMapTypes.map(({ id }) => id)).toContain(MapboxMapType.RouteOnly);
  expect(nativeProfile.mapboxMapTypes.map(({ id }) => id)).not.toContain(MapboxMapType.RouteOnly);
  expect(() => offline.mapboxOfflinePackOptions({ ...savedRegion, mapType: MapboxMapType.RouteOnly })).toThrow(RangeError);
});

test("the script leaves unknown packs untouched and rejects invalid credentials or bounds", async () => {
  const { provider, manager } = offlineFixture();
  await expect(downloadMapboxOfflineRegion({ ...provider, accessToken: "sk.invalid" }, savedRegion)).rejects.toThrow("public");
  await expect(downloadMapboxOfflineRegion(provider, { ...savedRegion, minZoom: 20 })).rejects.toThrow(RangeError);
  await expect(downloadMapboxOfflineRegion(provider, { ...savedRegion, mapType: "invalid" })).rejects.toThrow("Unknown Mapbox style");
  expect(provider.sdk.setAccessToken).not.toHaveBeenCalled();
  manager.getPack.mockResolvedValue({ status: async () => ({}) });
  await expect(downloadMapboxOfflineRegion(provider, savedRegion)).rejects.toThrow("status unavailable");
  expect(manager.deletePack).not.toHaveBeenCalled();
  expect(manager.createPack).not.toHaveBeenCalled();
});

const offlineRegion = {
  mapType: MapboxMapType.Outdoors,
  bounds: { west: 19, south: 47, east: 23, north: 51 },
  minZoom: 10,
  maxZoom: 14,
};

test("offline packs use Mapbox coordinate order, style and distinct region identities", () => {
  const pack = mapboxOfflinePackOptions(offlineRegion);
  expect(pack).toMatchObject({
    bounds: [[23, 51], [19, 47]], minZoom: 10, maxZoom: 14,
    styleURL: "mapbox://styles/mapbox/outdoors-v12",
  });
  expect(mapboxOfflinePackOptions({ ...offlineRegion }).name).toBe(pack.name);
  for (const change of [{ minZoom: 8 }, { mapType: MapboxMapType.Streets }, { bounds: { ...offlineRegion.bounds, west: 18 } }]) {
    expect(mapboxOfflinePackOptions({ ...offlineRegion, ...change }).name).not.toBe(pack.name);
  }
  for (const change of [{ maxZoom: 9 }, { minZoom: 10.5 }, { maxZoom: 23 },
    { bounds: { ...offlineRegion.bounds, west: "19" } },
    { bounds: { ...offlineRegion.bounds, south: -89 } }, { bounds: { ...offlineRegion.bounds, west: 24 } }]) {
    expect(() => mapboxOfflinePackOptions({ ...offlineRegion, ...change })).toThrow(RangeError);
  }
});

test("Mapbox shares the native chart, camera, route points and fullscreen state", async () => {
  let mapbox: {
    styleURL: string;
    logoPosition: { top: number; left: number };
    attributionPosition: { top: number; left: number };
    onDidFinishLoadingMap: () => void;
    onMapIdle: () => void;
    onCameraChanged: (event: object) => void;
    onPress: (event: object) => void;
    onMapLoadingError: (event: object) => void;
  };
  const setAccessToken = mock(async () => null);
  const onReady = mock();
  const sdk = {
    setAccessToken,
    MapView({ children, ...handlers }: typeof mapbox & NativeProps) {
      mapbox = handlers;
      return <div data-provider="mapbox">{children}</div>;
    },
    Camera: forwardRef(({ defaultSettings, ...limits }: { defaultSettings: { zoomLevel: number } }, ref) => {
      useImperativeHandle(ref, () => ({ setCamera }));
      return <span data-zoom={defaultSettings.zoomLevel} data-limits={JSON.stringify(limits)} />;
    }),
    RasterDemSource: ({ id, url, children }: NativeProps & { id: string; url: string }) =>
      <div data-dem={id} data-url={url}>{children}</div>,
    HillshadeLayer: ({ sourceID, belowLayerID, style }: { sourceID: string; belowLayerID: string; style: object }) =>
      <span data-shade={sourceID} data-below={belowLayerID} data-style={JSON.stringify(style)} />,
    Terrain: ({ sourceID, style }: { sourceID: string; style: { exaggeration: number } }) =>
      <span data-source={sourceID} data-exaggeration={style.exaggeration} />,
    ShapeSource: ({ id, children }: NativeProps & { id: string }) => <div data-shape={id}>{children}</div>,
    Images: ({ images }: { images: Record<string, { uri: string }> }) =>
      <span data-images={Object.keys(images).filter(id => images[id].uri).join(",")} />,
    LineLayer: ({ id, aboveLayerID, style, filter }: {
      id: string; aboveLayerID?: string; filter?: unknown[]; style: { lineColor?: string; lineWidth: number; linePattern?: string[] };
    }) => <div data-line={id} data-above={aboveLayerID} data-filter={JSON.stringify(filter)} data-track-color={style.lineColor}
      data-width={style.lineWidth} data-pattern={style.linePattern?.join(",")} />,
    MarkerView: ({ children, coordinate }: { children: ReactNode; coordinate: number[] }) =>
      <div data-pin={coordinate.join(",")}>{children}</div>,
    CircleLayer: () => null,
  };
  const provider = { type: "mapbox" as const, accessToken: "pk.native", sdk };
  await view.render(<RouteMap route={route} provider={{ ...provider, accessToken: "sk.invalid" }} />);
  expect(setAccessToken).not.toHaveBeenCalled();
  expect(view.container.textContent).toContain("public access token");
  await view.render(<RouteMap route={route} provider={provider} onMapReady={onReady} />);
  expect(setAccessToken).toHaveBeenCalledWith("pk.native");
  // iOS supplies its own safe area and pads the glyph within a larger button.
  expect(mapbox.logoPosition).toEqual({ top: 74, left: 10 });
  expect(mapbox.attributionPosition).toEqual({ top: 53, left: 88 });
  const trackColor = () => view.container.querySelector('[data-line="track"]')?.getAttribute("data-track-color");
  const centerline = () => view.container.querySelector('[data-shape="route"] [data-line="track-center"]');
  expect(trackColor()).toBe(theme.tooltip.background);
  expect(view.container.querySelector("[data-dem]")).toBeTruthy();
  await view.render(<RouteMap route={route} provider={provider} routeLineStyle={RouteLineStyle.Solid} />);
  expect(trackColor()).toBe(theme.colors.primaryMuted);
  expect(view.container.querySelector("[data-dem]")).toBeTruthy();
  expect(centerline()).toBeNull();
  expect(view.container.querySelector("[data-images], [data-pattern]")).toBeNull();
  await view.render(<RouteMap route={route} provider={provider} mapType={MapboxMapType.Streets} />);
  expect(trackColor()).toBe(theme.tooltip.background);
  const cameraLimits = () => JSON.parse(view.container.querySelector("[data-limits]")!.getAttribute("data-limits")!);
  const offlineRegions = [offlineRegion, { ...offlineRegion, mapType: MapboxMapType.Outdoors3D, maxZoom: 12 }];
  await view.render(<RouteMap route={route} provider={{ ...provider, offlineRegions }}
    mapType={MapboxMapType.Outdoors} showMapTypeControl />);
  expect(view.container.querySelector("[data-dem]")).toBeNull();
  expect(centerline()).toBeNull();
  expect(view.container.querySelector("[data-images]")?.getAttribute("data-images")).toBe("rrp-surface-asphalt,rrp-surface-natural");
  expect(view.container.querySelector("[data-pattern]")?.getAttribute("data-above")).toBe("track");
  const asphalt = view.container.querySelector('[data-line="track-asphalt-center"]');
  expect(asphalt?.getAttribute("data-above")).toBe("track-surface");
  expect(asphalt?.getAttribute("data-filter")).toBe(JSON.stringify(["==", ["get", "pattern"], "rrp-surface-asphalt"]));
  expect(asphalt?.getAttribute("data-width")).toBe("1");
  expect(asphalt?.getAttribute("data-track-color")).toBe("#fff");
  expect(cameraLimits().maxZoomLevel).toBe(14);
  await view.render(<RouteMap route={route} provider={{ ...provider, offlineRegions }}
    mapType={MapboxMapType.Light} showMapTypeControl />);
  expect(view.container.querySelector("[data-dem]")).toBeTruthy();
  expect(cameraLimits().maxZoomLevel).toBe(12);
  const choose = mock();
  await view.render(<RouteMap route={route} provider={{ ...provider, offlineRegions }}
    excludedMapTypes={[MapboxMapType.Outdoors3D]} showMapTypeControl onMapTypeChange={choose}
    renderMapTypePicker={({ options, select, current }) => (
      <button data-custom-picker onClick={() => select(options[0].id)}>{current?.label} ({options.length})</button>
    )} />);
  await act(async () => view.container.querySelector<HTMLElement>('button[aria-label="Map style"]')!.click());
  const custom = view.container.querySelector<HTMLElement>("[data-custom-picker]")!;
  expect(custom.textContent).toBe("Outdoors (1)");
  await act(async () => custom.click());
  expect(choose).toHaveBeenCalledWith(MapboxMapType.Outdoors);
  expect(view.container.querySelector("[data-custom-picker]")).toBeNull();
  await view.render(<RouteMap route={route} provider={{ ...provider, offlineRegions }}
    excludedMapTypes={[MapboxMapType.Outdoors3D]} showMapTypeControl />);
  expect(view.container.querySelector("[data-dem]")).toBeNull();
  await act(async () => view.container.querySelector<HTMLElement>('button[aria-label="Map style"]')!.click());
  expect(view.container.querySelector('[aria-label="Outdoors"]')).toBeTruthy();
  expect(view.container.querySelector('[aria-label="3D Outdoors"]')).toBeNull();
  expect(view.container.querySelector('[aria-label="Streets"]')).toBeNull();
  await view.render(<RouteMap route={route} provider="google"
    excludedMapTypes={[GoogleMapType.Hybrid]} showMapTypeControl />);
  expect(view.container.querySelector('[aria-label="Roadmap"]')).toBeTruthy();
  expect(view.container.querySelector('[aria-label="Hybrid"]')).toBeNull();
  await act(async () => view.container.querySelector<HTMLElement>('button[aria-label="Map style"]')!.click());
  const selectStyle = mock();
  await view.render(<RouteMap route={route} provider={{ ...provider, offlineRegion }}
    theme={{ colors: { primaryMuted: "#dc2626" }, map: { outdoorsRouteColor: "#7c3aed" } }}
    onMapTypeChange={selectStyle} showMapTypeControl />);
  expect(trackColor()).toBe("#7c3aed");
  expect(mapbox.styleURL).toBe(mapboxOfflinePackOptions(offlineRegion).styleURL);
  expect(cameraLimits()).toMatchObject({
    maxBounds: { ne: [23, 51], sw: [19, 47] }, minZoomLevel: 10, maxZoomLevel: 14,
  });
  const tap = async (label: string) => act(async () => {
    view.container.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click();
  });
  await tap("Map style");
  expect(view.container.querySelector("[aria-label='Outdoors']")?.textContent).toContain("✓");
  expect(view.container.querySelector("[aria-label='3D Outdoors']")?.textContent).not.toContain("✓");
  expect(view.container.querySelector("[role='dialog'] [role='dialog']")).toBeNull();
  expect(view.container.querySelector('[aria-label="Reset north up"]')).toBeNull();
  await tap("3D Outdoors");
  expect(selectStyle).toHaveBeenCalledWith(MapboxMapType.Outdoors3D);
  expect(mapbox.styleURL).toBe(mapboxOfflinePackOptions(offlineRegion).styleURL);
  expect(cameraLimits().maxBounds).toBeUndefined();
  expect(trackColor()).toBe("#7c3aed");
  expect(view.container.querySelector("[data-dem]")).toBeTruthy();
  expect(view.container.querySelector("[data-images]")?.getAttribute("data-images")).toBe("rrp-surface-asphalt,rrp-surface-natural");
  const texture = view.container.querySelector('[data-shape="route-surfaces"] [data-line="track-surface"]');
  expect(texture?.getAttribute("data-above")).toBe("track-center");
  expect(texture?.getAttribute("data-pattern")).toBe("get,pattern");
  expect(texture?.getAttribute("data-width")).toBe("6");
  expect(centerline()?.getAttribute("data-above")).toBe("track");
  expect(centerline()?.getAttribute("data-track-color")).toBe("#fff");
  expect(centerline()?.getAttribute("data-width")).toBe("1");
  const shade = view.container.querySelector('[data-shade="rrp-hillshade-dem"]');
  expect(shade?.getAttribute("data-below")).toBe("track");
  expect(JSON.parse(shade!.getAttribute("data-style")!)).toMatchObject({
    hillshadeExaggeration: 1,
    hillshadeIlluminationDirection: 315,
    hillshadeShadowColor: "#071321",
    hillshadeHighlightColor: "rgba(255, 247, 214, 0.55)",
  });
  await tap("Automatic route heading");
  expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeGreaterThan(25);
  expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeLessThan(40);
  await tap("Automatic route heading");
  await tap("Rotate left");
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ heading: 330 }));
  await act(async () => mapbox.onCameraChanged({ properties: { center: [20, 48], zoom: 13, heading: 350, pitch: 55 } }));
  await tap("Rotate right");
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ heading: 20 }));
  await tap("Map style");
  await tap("3D Satellite Streets");
  expect(selectStyle).toHaveBeenCalledWith(MapboxMapType.SatelliteStreets3D);
  expect(mapbox.styleURL).toBe("mapbox://styles/mapbox/satellite-streets-v12");
  expect(cameraLimits().maxBounds).toBeUndefined();
  expect(view.container.querySelector("[data-shade]")).toBeNull();
  expect(view.container.querySelector("[data-pattern]")).toBeTruthy();
  expect(centerline()?.getAttribute("data-width")).toBe("1");
  const dem = view.container.querySelector('[data-dem="rrp-terrain-dem"]');
  expect(dem?.getAttribute("data-url")).toBe("mapbox://mapbox.mapbox-terrain-dem-v1");
  expect(dem?.querySelector('[data-source="rrp-terrain-dem"]')?.getAttribute("data-exaggeration")).toBe("1.5");
  expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ pitch: 55 }));
  await tap("Automatic route heading");
  const initial = setCamera.mock.calls.at(-1)?.[0].heading;
  expect(initial).toBeGreaterThan(25);
  setCamera.mockClear();
  await act(async () => mapbox.onPress({ geometry: { type: "Point", coordinates: [22, 50] } }));
  // Reduced motion recenters immediately. A half-degree turn stays inside the dead band.
  expect(setCamera).toHaveBeenCalledTimes(1);
  expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ centerCoordinate: [22, 50], animationDuration: 0 }));
  await tap("Automatic route heading");
  await tap("Automatic route heading");
  expect(setCamera.mock.calls.at(-1)?.[0].heading).not.toBe(initial);
  await tap("Reset north up");
  expect(setCamera).toHaveBeenLastCalledWith({ heading: 0, animationDuration: 0 });
  await tap("Map style");
  await tap("Streets");
  expect(view.container.querySelector("[data-dem]")).toBeNull();
  expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ pitch: 0, heading: 0 }));
  expect(view.container.querySelector('[aria-label="Rotate left"]')).toBeNull();
  expect(selectStyle).toHaveBeenCalledWith(MapboxMapType.Streets);
  expect(cameraLimits().maxBounds).toBeUndefined();
  expect(mapbox.styleURL).toBe("mapbox://styles/mapbox/streets-v12");
  expect(centerline()).toBeNull();
  expect(view.container.querySelector("[data-pattern]")?.getAttribute("data-above")).toBe("track");
  expect(trackColor()).toBe("#dc2626");
  expect(view.container.querySelector("button[aria-label='Map style']")).toBeTruthy();
  await view.render(<RouteMap route={route} provider={provider} mapType={MapboxMapType.Outdoors}
    theme={{ colors: { primaryMuted: "#dc2626" } }} />);
  expect(trackColor()).toBe("#dc2626");
  const styleURL = "mapbox://styles/mapbox/outdoors-v12";
  await view.render(<RouteMap route={route} provider={provider} mapType={MapboxMapType.Outdoors} onMapReady={onReady} />);
  expect(mapbox.styleURL).toBe(styleURL);
  expect(trackColor()).toBe(theme.tooltip.background);
  expect(setAccessToken).toHaveBeenCalledTimes(2);
  expect(view.container.querySelector("[data-zoom='10']")).toBeTruthy();
  expect(view.container.querySelector("[data-shape='route']")).toBeTruthy();
  expect([...view.container.querySelectorAll("[data-pin]")].map((pin) => pin.textContent))
    .toEqual(["Start", "Ridge", "Finish"]);
  const pin = view.container.querySelector<HTMLButtonElement>('[data-pin="21,49"] button')!;
  await act(async () => pin.click());
  expect(view.container.querySelector("[data-shape='cursor']")).toBeTruthy();
  expect(view.container.textContent).toContain("A12");
  await act(async () => mapbox.onDidFinishLoadingMap());
  expect(onReady).toHaveBeenCalledTimes(1);
  await act(async () => mapbox.onPress({ geometry: { type: "Point", coordinates: [20, 48] } }));
  expect(view.container.querySelector("[data-shape='cursor']")).toBeTruthy();
  await tapProfile(350);
  expect(setCamera).toHaveBeenCalledWith(expect.objectContaining({ centerCoordinate: [22, 50] }));
  await act(async () => mapbox.onCameraChanged({ properties: { center: [20, 48], zoom: 13, heading: 0, pitch: 0 } }));
  await act(async () => closeModal());
  expect(view.container.querySelector("[data-zoom='13']")).toBeTruthy();
  await act(async () => mapbox.onMapLoadingError({ type: "style" }));
  expect(view.container.textContent).toContain("Could not load Mapbox");
  await view.render(<RouteMap route={route} provider="google" />);
  expect(view.container.querySelector("[data-provider='google']")).toBeTruthy();

  const next = { ...route, id: "second", center: { lat: 48, lng: 20 }, zoomVertical: 13 };
  const ready = mock();
  await view.render(<RouteMap routes={[route, next]} provider={{ ...provider, offlineRegion }}
    showMapTypeControl onMapReady={ready} renderRoutePicker={({ onSelectRoute }) =>
      <button aria-label="Next" onClick={() => onSelectRoute(next.id)}>Next</button>} />);
  const mapView = view.container.querySelector("[data-provider='mapbox']");
  const firstPin = view.container.querySelector("[data-pin]");
  await act(async () => mapbox.onDidFinishLoadingMap());
  await tap("Choose route");
  await tap("Next");
  expect(view.container.querySelector("[data-provider='mapbox']")).toBe(mapView);
  expect(view.container.querySelector("[data-pin]")).not.toBe(firstPin);
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ centerCoordinate: [20, 48], zoomLevel: 12 }));
  await act(async () => { mapbox.onMapIdle(); mapbox.onMapIdle(); });
  expect(ready).toHaveBeenCalledTimes(2);
  await view.render(<RouteMap routes={[route, { ...next, profileDistance: 4000 }]}
    provider={{ ...provider, offlineRegion }} />);
  expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({ centerCoordinate: [22, 50] }));
  expect(view.container.textContent).toContain("Elevation: 650 m");

  const { Platform } = await import("react-native");
  const original = Platform.OS;
  try {
    Object.assign(Platform, { OS: "android" });
    await view.render(<RouteMap key="fullscreen" route={route} provider={provider} />);
    expect(mapbox.logoPosition).toEqual({ top: 98, left: 18 });
    expect(mapbox.attributionPosition).toEqual({ top: 98, left: 107 });
    await view.render(<RouteMap key="embedded" route={route} provider={provider} defaultFullscreen={false}
      mapInsets={{ top: 12, left: 4, bottom: 0, right: 0 }} />);
    expect(mapbox.logoPosition).toEqual({ top: 86, left: 14 });
    expect(mapbox.attributionPosition).toEqual({ top: 86, left: 103 });
  } finally {
    Object.assign(Platform, { OS: original });
  }
});


test("standalone native maps keep a functional inline picker without a modal host", async () => {
  expect("MapTypePicker" in nativeProfile).toBe(false);
  expect("OfflineModeSwitch" in nativeProfile).toBe(false);
  await view.render(<nativeProfile.RouteMap route={route} showMapTypeControl />);
  await act(async () => view.container.querySelector<HTMLElement>('[aria-label="Map style"]')!.click());
  expect(view.container.querySelector('[role="dialog"]')).toBeNull();
  await act(async () => view.container.querySelector<HTMLElement>('[aria-label="Terrain"]')!.click());
  expect(camera.mapType).toBe("terrain");
});

test("the example presents, dismisses and selects styles in its own modal", async () => {
  const choose = mock();
  const changeLine = mock();
  await view.render(<RouteMap route={route} defaultFullscreen={false} showMapTypeControl onMapTypeChange={choose}
    renderMapTypePicker={(props) => <MapStylePicker {...props} routeLineStyle={RouteLineStyle.Solid} onLineStyleChange={changeLine} providerSwitch={<span>App providers</span>} />} />);
  const tap = (label: string) => act(async () => {
    view.container.querySelector<HTMLElement>(`[aria-label="${label}"]`)!.click();
  });
  await tap("Map style");
  expect(view.container.querySelector('[role="dialog"]')?.textContent).toContain("App providers");
  await tap("Surface textures");
  expect(changeLine).toHaveBeenCalledWith(RouteLineStyle.Textured);
  expect(view.container.querySelector('[aria-label="None (route only)"]')).toBeNull();
  for (const label of ["Satellite", "Roadmap", "Hybrid", "Terrain"]) {
    expect(view.container.querySelector(`[role="dialog"] [aria-label="${label}"]`)).toBeTruthy();
  }
  expect(view.container.querySelector('[aria-label="Manage offline maps"]')).toBeNull();
  await tap("Cancel");
  expect(choose).not.toHaveBeenCalled();
  expect(view.container.querySelector('[role="dialog"]')).toBeNull();
  await tap("Map style");
  await tap("Hybrid");
  expect(choose).toHaveBeenCalledWith(GoogleMapType.Hybrid);
  expect(camera.mapType).toBe("hybrid");
  expect(view.container.querySelector('[role="dialog"]')).toBeNull();
});

test("the Mapbox style picker opens offline maps before the first download and returns to the same picker", async () => {
  const { provider, manager, name } = offlineFixture();
  const dismiss = mock();
  const select = mock();
  function Example() {
    const offline = useOfflineMap(provider, MapboxMapType.Outdoors3D);
    return <MapStylePicker routeLineStyle={RouteLineStyle.Textured} onLineStyleChange={mock()} options={offline.options} current={offline.current} select={select}
      providerSwitch={null} offline={offline} onDismiss={dismiss} />;
  }
  const button = (label: string) => view.container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
  const tap = (label: string) => act(async () => button(label)!.click());
  await view.render(<Example />);
  expect(view.container.textContent).not.toContain("Offline mode");
  await tap("Manage offline maps");
  expect(view.container.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  expect(button("Download 3D Outdoors")).toBeTruthy();
  expect(button("Manage offline maps")).toBeNull();
  await tap("Close offline maps");
  expect(button("3D Outdoors")?.textContent).toContain("✓");

  manager.getPacks.mockResolvedValue([{ name, status: async () => ({ percentage: 100, completedResourceSize: 500 }) }]);
  await tap("Manage offline maps");
  expect(button("Remove 3D Outdoors")).toBeTruthy();
  await act(async () => closeModal());
  expect(view.container.textContent).toContain("Offline mode");
  expect(button("Manage offline maps")).toBeTruthy();
  expect(button("3D Outdoors")?.textContent).toContain("✓");
  expect(manager.createPack).not.toHaveBeenCalled();
  expect(manager.deletePack).not.toHaveBeenCalled();
  expect(select).not.toHaveBeenCalled();
  expect(dismiss).not.toHaveBeenCalled();
  await tap("Cancel");
  expect(dismiss).toHaveBeenCalledTimes(1);
});

test("dragging reads zoom once, raises the overview to playback zoom and keeps closer taps", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  getCamera.mockResolvedValueOnce({ ...await readCamera(), zoom: 11 });
  await startDrag(210);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 }, zoom: 15 });
  await startDrag(350);
  expect(getCamera).toHaveBeenCalledTimes(1);
  await tapProfile(60);
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 48, longitude: 20 }, zoom: 16 });
});

test("a late zoom read cannot move the camera after the user interrupts a drag", async () => {
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  const pending = Promise.withResolvers<Awaited<ReturnType<typeof readCamera>>>();
  getCamera.mockReturnValueOnce(pending.promise);
  await startDrag(210);
  await act(async () => camera.onTouchStart());
  await act(async () => pending.resolve({ ...await readCamera(), zoom: 11 }));
  expect(setCamera).not.toHaveBeenCalled();
});

test("native taps fly once on release, while drags and surface labels do not launch flights", async () => {
  reduceMotion = false;
  await view.render(<RouteMap route={route} defaultFullscreen={false} />);
  await act(async () => controls.onResponderGrant?.(profileTouch(60)));
  await act(async () => controls.onResponderMove?.(profileTouch(63)));
  expect(setCamera).not.toHaveBeenCalled();
  expect(animateCamera).not.toHaveBeenCalled();
  await act(async () => controls.onResponderRelease?.(profileTouch(63)));
  expect(animateCamera).toHaveBeenCalledTimes(1);
  expect(animateCamera).toHaveBeenCalledWith(expect.objectContaining({ center: { latitude: 48, longitude: 20 } }),
    { duration: 750 });
  expect(controls.accessibilityValue?.now).toBe(0);
  await tapProfile(60);
  await startDrag(210);
  await act(async () => controls.onResponderRelease?.(profileTouch(210)));
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 } });
  const surface = profileTouch(300);
  surface.nativeEvent.locationY = Number(view.container.querySelector("rect[fill='url(#surface-asphalt)']")?.getAttribute("y")) + 2;
  await act(async () => {
    controls.onResponderGrant?.(surface);
    controls.onResponderRelease?.(surface);
  });
  expect(animateCamera).toHaveBeenCalledTimes(1);
  await act(async () => camera.onPress({ nativeEvent: { coordinate: { latitude: 50, longitude: 22 } } }));
  await act(async () => view.container.querySelector<HTMLElement>("[data-marker='Ridge']")!.click());
  expect(animateCamera).toHaveBeenCalledTimes(3);
});

function pivotFlightFixture(autoPlay = false) {
  reduceMotion = false;
  const drawCursor = mock((_coordinate: number[]) => {});
  const drawTerrain = mock(() => null);
  const pathPoints = points.map((p, i) => ({ ...p, lat: i === 2 ? 48.02 : 48, lng: i === 0 ? 20 : 20.04 }));
  const bend = { ...route, geoJson: { features: [{
    geometry: { type: "LineString", coordinates: pathPoints.map(p => [p.lng, p.lat]) },
    properties: { elevationProfile: { points: pathPoints } },
  }] } };
  let mapbox: { onCameraChanged: (event: object) => void; onMapIdle: () => void; onDidFinishLoadingMap: () => void };
  const sdk = {
    setAccessToken: mock(async () => null),
    MapView({ children, ...handlers }: NativeProps & typeof mapbox) {
      mapbox = handlers;
      return <div>{children}</div>;
    },
    Camera: forwardRef((_, ref) => {
      useImperativeHandle(ref, () => ({ setCamera }));
      return null;
    }),
    ShapeSource({ id, shape }: { id: string; shape: { coordinates: number[] } }) {
      if (id === "cursor") drawCursor(shape.coordinates);
      return null;
    },
    RasterDemSource: drawTerrain, Images: () => null,
    Terrain: () => null, LineLayer: () => null, CircleLayer: () => null, HillshadeLayer: () => null,
  };
  const provider = { type: "mapbox" as const, accessToken: "pk.native", sdk };
  return {
    drawCursor, drawTerrain,
    render: (type = MapboxMapType.Outdoors3D, samples = pathPoints) => {
      const feature = bend.geoJson.features[0];
      const geoJson = { features: [{ ...feature, properties: { elevationProfile: { points: samples } } }] };
      return view.render(<RouteMap route={{ ...bend, geoJson, autoPlay, profileDistance: autoPlay ? 2200 : undefined }} provider={provider} mapType={type} />);
    },
    pathPoints,
    change: (heading: number, zoom = 12, center = [20.04, 48.001], isGestureActive = false) =>
      act(async () => mapbox.onCameraChanged({
        properties: { center, zoom, heading, pitch: 42 }, gestures: { isGestureActive },
      })),
    ready: () => act(async () => mapbox.onDidFinishLoadingMap()),
    idle: () => act(async () => mapbox.onMapIdle()),
  };
}

test("Mapbox autoPlay flies from the requested waypoint after the native map is ready", async () => {
  const { render, ready, change } = pivotFlightFixture(true);
  await render();
  expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
  let now = 0;
  let tick: FrameRequestCallback;
  const clock = spyOn(performance, "now").mockImplementation(() => now);
  const timer = spyOn(globalThis, "requestAnimationFrame").mockImplementation(callback => {
    tick = callback;
    return 42;
  });
  try {
    await change(180, 12, [20, 48]);
    await ready();
    expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
    await act(async () => tick(now));
    expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({
      centerCoordinate: [20.04, 48], animationDuration: 0, heading: expect.any(Number), zoomLevel: 14,
    }));
    await change(setCamera.mock.calls.at(-1)?.[0].heading, 14, [20.04, 48]);
    await act(async () => { await Bun.sleep(120); });
    expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
    now = 650;
    await act(async () => { await Bun.sleep(120); });
    expect(view.container.querySelector('[aria-label="Pause route"]')).toBeTruthy();
    now = 950;
    await act(async () => tick(now));
    expect(view.container.querySelector('[data-testid="playback-pivot"]')).toBeTruthy();
    expect(setCamera.mock.calls.at(-1)?.[0].centerCoordinate[1]).toBeGreaterThan(48);
    await act(async () => view.container.querySelector<HTMLButtonElement>('[aria-label="Pause route"]')!.click());
    await ready();
    expect(view.container.querySelector('[aria-label="Pause route"]')).toBeNull();
  } finally {
    timer.mockRestore();
    clock.mockRestore();
  }
});

test("Play and both waypoint buttons fly with automatic heading before the clock continues", async () => {
  const { render, drawCursor, drawTerrain } = pivotFlightFixture();
  await render();
  expect(drawTerrain).toHaveBeenCalled();
  drawTerrain.mockClear();
  const press = (label: string) => act(async () => {
    view.container.querySelector<HTMLElement>('[aria-label="' + label + '"]')!.click();
  });
  let now = 0;
  let tick: FrameRequestCallback;
  const clock = spyOn(performance, "now").mockImplementation(() => now);
  const timer = spyOn(globalThis, "requestAnimationFrame").mockImplementation(callback => {
    tick = callback;
    return 42;
  });
  const flight = (centerCoordinate: number[]) => expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({
    animationMode: "easeTo", animationDuration: 750, levelFlight: true, centerCoordinate, heading: expect.any(Number),
  }));
  try {
    await press("Play route");
    flight([20, 48]);
    expect(setCamera.mock.calls.at(-1)?.[0].zoomLevel).toBe(14);
    expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeCloseTo(90);
    now = 720;
    await act(async () => tick(now));
    expect(setCamera).toHaveBeenCalledTimes(1);
    now = 870;
    await act(async () => tick(now));
    expect(setCamera).toHaveBeenLastCalledWith(expect.objectContaining({
      animationDuration: 0, animationMode: "none", heading: expect.any(Number),
    }));
    const cursorX = () => Number(view.container.querySelector(`line[stroke='${theme.chart.cursorStroke}']`)?.getAttribute("x1"));
    const firstX = cursorX();
    const first = setCamera.mock.calls.at(-1)?.[0].centerCoordinate;
    const pivot = () => view.container.querySelector('[data-testid="playback-pivot"]');
    expect(pivot()).toBeTruthy();
    drawCursor.mockClear();
    now += 16;
    await act(async () => tick(now));
    const second = setCamera.mock.calls.at(-1)?.[0];
    expect(drawCursor).not.toHaveBeenCalled();
    expect(drawTerrain).not.toHaveBeenCalled();
    expect(second.levelFlight).toBeUndefined();
    expect(second.centerCoordinate[0]).toBeGreaterThan(first[0]);
    expect(second.centerCoordinate[1]).toBeCloseTo(48);
    const secondX = cursorX();
    expect(secondX).toBeGreaterThan(firstX);
    await press("Pause route");
    expect(cursorX()).toBe(secondX);
    expect(pivot()).toBeNull();
    expect(drawCursor).toHaveBeenLastCalledWith(second.centerCoordinate);
    await press("Next route point");
    flight([20.04, 48.02]);
    expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeCloseTo(0);
    await press("Automatic route heading");
    await press("Previous route point");
    flight([20, 48]);
    expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeCloseTo(90);
  } finally {
    timer.mockRestore();
    clock.mockRestore();
  }
});

test("Mapbox flies to the pivot and automatically rotates in the same camera command", async () => {
  const { render, change: atCorner } = pivotFlightFixture();
  await render();
  const toggle = () => act(async () => {
    view.container.querySelector<HTMLElement>('[aria-label="Automatic route heading"]')!.click();
  });
  await toggle();
  expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeCloseTo(90);
  await atCorner(175);
  setCamera.mockClear();
  await tapProfile(210);
  expect(setCamera).toHaveBeenCalledTimes(1);
  const flight = setCamera.mock.calls[0][0];
  expect(flight.animationMode).toBe("easeTo");
  expect(flight.levelFlight).toBe(true);
  expect(flight.zoomLevel).toBe(14);
  expect(flight.heading).toBeCloseTo(0);
  expect(flight.centerCoordinate).toEqual([20.04, 48]);
  expect(flight.pitch).toBeUndefined();
  expect(flight.animationDuration).toBeGreaterThan(1000);
  await atCorner(359);
  await tapProfile(60);
  await tapProfile(210);
  expect(setCamera).toHaveBeenCalledTimes(3);
  expect(setCamera.mock.calls.at(-1)?.[0].animationDuration).toBeLessThan(600);
  await toggle();
  await tapProfile(350);
  expect(setCamera.mock.calls.at(-1)?.[0].heading).toBeUndefined();
  expect(setCamera.mock.calls.at(-1)?.[0].animationMode).toBe("easeTo");
  expect(setCamera.mock.calls.at(-1)?.[0].zoomLevel).toBe(14);
});

test("3D glides ignore all route elevations, including both endpoints", async () => {
  const { render, change, pathPoints, idle } = pivotFlightFixture();
  async function glide(start: number, ridge: number, finish: number) {
    const samples = pathPoints.map((p, i) => ({ ...p, elevation: [start, ridge, finish][i] }));
    await render(MapboxMapType.SatelliteStreets3D, samples);
    await tapProfile(60);
    await idle();
    await change(0, 14, [20, 48]);
    setCamera.mockClear();
    await tapProfile(350);
    expect(setCamera).toHaveBeenCalledTimes(1);
    return setCamera.mock.calls[0][0];
  }
  const flat = await glide(400, 400, 400);
  expect(flat).toMatchObject({ animationMode: "easeTo", levelFlight: true, zoomLevel: 14, centerCoordinate: [20.04, 48.02] });
  expect(await glide(400, 3000, 400)).toEqual(flat);
  expect(await glide(400, 400, 2200)).toEqual(flat);
  expect(await glide(2200, 400, 400)).toEqual(flat);
});

test("interrupted Mapbox flights restore zoom but honor subsequent idle and gesture zooms", async () => {
  const { render, change, idle } = pivotFlightFixture();
  await render(MapboxMapType.Outdoors);
  await change(0, 15);
  await tapProfile(60);
  await change(0, 11);
  await tapProfile(210);
  expect(setCamera.mock.calls.at(-1)?.[0]).toMatchObject({ animationMode: "flyTo", zoomLevel: 15 });
  expect(setCamera.mock.calls.at(-1)?.[0].levelFlight).toBeUndefined();
  await change(0, 10);
  await startDrag(350);
  expect(setCamera.mock.calls.at(-1)?.[0]).toMatchObject({ animationDuration: 0, zoomLevel: 15 });
  expect(setCamera.mock.calls.at(-1)?.[0].levelFlight).toBeUndefined();
  await change(0, 13);
  await tapProfile(60);
  expect(setCamera.mock.calls.at(-1)?.[0].zoomLevel).toBe(14);
  await idle();
  await change(0, 14);
  await tapProfile(210);
  expect(setCamera.mock.calls.at(-1)?.[0].zoomLevel).toBe(14);
  await change(0, 16, [20, 48], true);
  await tapProfile(350);
  expect(setCamera.mock.calls.at(-1)?.[0].zoomLevel).toBe(16);
});
