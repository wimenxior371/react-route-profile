import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { act, forwardRef, useImperativeHandle, useLayoutEffect, type ReactNode } from "react";
import { mount } from "./dom";
import { points, route } from "./fixture";
import { createProfilePath } from "../packages/react-route-profile/src/profilePath";

let dimensions = { width: 390, height: 820 };
let chartSize = { width: 360, height: 180 };
const setCamera = mock();
const setBarStyle = mock();
const setMarkerCoordinates = mock();
let reduceMotion = true;
const scrollTo = mock();
const getCamera = mock(async () => ({
  center: { latitude: 50.2, longitude: 22.1 }, zoom: 16, altitude: 500, heading: 0, pitch: 0,
}));
type Coordinate = { latitude: number; longitude: number };
type ResponderEvent = { nativeEvent: { locationX: number; locationY?: number; pageX?: number; pageY?: number } };
type NativeProps = {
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
  AccessibilityInfo: {
    isReduceMotionEnabled: async () => reduceMotion,
    addEventListener: () => ({ remove() {} }),
  },
  View(props: NativeProps) {
    const { children, accessibilityLabel, accessibilityValue, onLayout, onResponderMove } = props;
    useLayoutEffect(() => { onLayout?.({ nativeEvent: { layout: chartSize } }); }, []);
    if (onResponderMove) controls = props;
    return <div aria-label={accessibilityLabel} data-distance={accessibilityValue?.now}>{children}</div>;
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
    useLayoutEffect(() => { if (visible) onShow(); }, [visible]);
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
  SafeAreaProvider({ children }: NativeProps) { return <div>{children}</div>; },
  SafeAreaView({ children }: NativeProps) { return <div data-safe-area="true">{children}</div>; },
}));

mock.module("react-native-maps", () => ({
  PROVIDER_GOOGLE: "google",
  default: forwardRef(({ children, ...props }: MapProps, ref) => {
    camera = props;
    useLayoutEffect(() => { mountedCamera = props.initialCamera; }, []);
    useImperativeHandle(ref, () => ({ setCamera, getCamera }), []);
    return <div data-provider={props.provider}>{children}</div>;
  }),
  Marker: forwardRef(({ coordinate, children, title, accessibilityLabel, onPress }: NativeProps & { title?: string; onPress: () => void }, ref) => {
    useImperativeHandle(ref, () => ({ setCoordinates: setMarkerCoordinates }), []);
    return <div data-marker={title ?? accessibilityLabel ?? "active"} data-callout={title} data-latitude={coordinate?.latitude} onClick={onPress}>{children}</div>;
  }),
  Polyline({ coordinates }: { coordinates: unknown[] }) {
    return <div data-polyline={coordinates.length} />;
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

const { RouteMap, theme, SurfaceType } = await import("../packages/react-route-profile/src/native");
let view: ReturnType<typeof mount>;

beforeEach(() => {
  setCamera.mockClear();
  setBarStyle.mockClear();
  setMarkerCoordinates.mockClear();
  reduceMotion = true;
  scrollTo.mockClear();
  getCamera.mockClear();
  dimensions = { width: 390, height: 820 };
  chartSize = { width: 360, height: 180 };
  view = mount();
});

afterEach(async () => { await view.unmount(); });

test("the native import guard gives the correct entry point", async () => {
  await expect(import("../packages/react-route-profile/src/native-import-error")).rejects.toThrow(
    'import { RouteMap } from "react-route-profile/native";',
  );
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

test("starts at the on-route location and merges the location and profile markers", async () => {
  const userLocation = { latitude: 49, longitude: 21 };
  await view.render(<RouteMap route={route} userLocation={userLocation} defaultFullscreen={false} />);

  expect(mountedCamera.center).toEqual(userLocation);
  expect(setCamera).not.toHaveBeenCalled();
  expect(view.container.textContent).toContain("Elevation: 800 m");
  expect(view.container.querySelectorAll("[data-marker='Your location']")).toHaveLength(1);
  expect(view.container.querySelector("[data-marker='active']")).toBeNull();

  await act(async () => controls.onResponderGrant?.({ nativeEvent: { locationX: 350 } }));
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
  await act(async () => controls.onResponderGrant?.({ nativeEvent: { locationX: 350 } }));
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
  await act(async () => { controls.onResponderGrant?.({ nativeEvent: { locationX: 210 } }); });
  expect(active()).toBe("49");
  expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 49, longitude: 21 } });
  const header = view.container.querySelector("button[aria-label='Expand route profile']")?.parentElement;
  expect(header?.textContent).toContain("2 km 200 m · Elevation: 800 m · Ridge");
  expect(header?.textContent).toContain("Asphalt (0 km - 2.4 km) · A12 (0 km - 4 km)");
  expect(view.container.textContent?.match(/Elevation: 800 m/g)).toHaveLength(1);
  await act(async () => { controls.onResponderMove?.({ nativeEvent: { locationX: 360 } }); });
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
  expect(setCamera).not.toHaveBeenCalled();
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
    await act(async () => controls.onResponderGrant?.({ nativeEvent: { locationX: 60 } }));
    setCamera.mockClear();
    await act(async () => controls.onResponderMove?.({ nativeEvent: { locationX: 210 } }));
    await act(async () => controls.onResponderMove?.({ nativeEvent: { locationX: 360 } }));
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

    await act(async () => controls.onResponderMove?.({ nativeEvent: { locationX: 210 } }));
    frameClock = performance.now();
    await advanceFrame(130);
    expect(setMarkerCoordinates).toHaveBeenLastCalledWith({ latitude: 50, longitude: 20 });
    expect(setCamera).toHaveBeenLastCalledWith({ center: { latitude: 50, longitude: 20 } });

    await act(async () => controls.onResponderMove?.({ nativeEvent: { locationX: 360 } }));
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
  await act(async () => { controls.onResponderGrant?.({ nativeEvent: { locationX: 210 } }); });
  const expand = view.container.querySelector("button[aria-label='Routenprofil erweitern']")!;
  expect(expand.getAttribute("aria-label")).toBe("Routenprofil erweitern");
  await act(async () => expand.click());
  expect(view.container.querySelector("[role='dialog']")?.textContent).toContain("800 m");
  const close = view.container.querySelector("[role='dialog'] button");
  expect(close?.getAttribute("aria-label")).toBe("Routenprofil minimieren");
  await act(async () => close?.click());
  expect(view.container.querySelector("[role='dialog']")).toBeNull();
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
  await act(async () => controls.onResponderGrant?.({ nativeEvent: { locationX: 350 } }));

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
