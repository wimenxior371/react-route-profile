import { useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import type Mapbox from "@rnmapbox/maps";
import type { Camera, LatLng, MapViewProps } from "react-native-maps";
import { useI18n } from "../i18n";
import {
  mapboxRouteColor, mapboxShape, mapboxZoom, outdoorsHillshade, outdoorsStyleURL,
  position, publicToken, routeCenterline, routeSourceOptions, terrain3D, type MapboxOptions,
} from "../mapbox";
import { asphaltPattern, mapboxSurfaceOverlay } from "../mapboxSurfaces";
import type { RouteConfig } from "../types";
import { MapboxMapType } from "../mapTypes";
import { distanceBetweenCoordinates } from "../profilePath";
import type { PreparedRoute } from "../prepareRoute";
import { useAutomaticHeading } from "../useRouteCamera";
import { useTheme } from "../theme-provider";
import { mapboxOfflinePackOptions, type MapboxOfflineRegion } from "./offlineRegion";
import { waypointPin } from "./waypointPin";
import type { MapHandle, MarkerHandle } from "./useProfileCamera";

export interface MapboxProvider extends MapboxOptions {
  sdk: typeof Mapbox;
  /** Use the saved style and constrain the camera. Does not change device connectivity. */
  offlineRegion?: MapboxOfflineRegion;
  /** Supply completed packs for the current area to restrict the picker and camera to saved styles. */
  offlineRegions?: readonly MapboxOfflineRegion[];
}

type Props = {
  provider: MapboxProvider;
  mapType?: MapboxMapType;
  styleURL: string;
  terrain: boolean;
  textured: boolean;
  autoHeading?: number;
  tracking: boolean;
  onManualRotation: () => void;
  routeId: string;
  surface?: RouteConfig["surface"];
  prepared: PreparedRoute;
  initialCamera: Camera;
  mapRef: RefObject<MapHandle | null>;
  markerRef: RefObject<MarkerHandle | null>;
  headingRef: RefObject<((heading: number) => void) | null>;
  fullscreen: boolean;
  insets: MapViewProps["mapPadding"];
  onMapReady: MapViewProps["onMapReady"];
  onTouch: () => void;
  onSelect: (point: LatLng) => void;
  location?: LatLng | null;
  cursor?: LatLng;
};

export function MapboxCanvas({ provider, ...props }: Props) {
  const token = publicToken(provider.accessToken);
  const { routeMap } = useI18n();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const sdk = provider.sdk;
  const [failedStyle, setFailedStyle] = useState<string>();
  useEffect(() => { setFailedStyle(undefined); }, [props.styleURL, sdk, token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setStatus("loading");
    void sdk.setAccessToken(token).then(
      () => { if (active) setStatus("ready"); },
      () => { if (active) setStatus("error"); },
    );
    return () => { active = false; };
  }, [sdk, token]);

  if (!token || status === "error" || failedStyle === props.styleURL) return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#fff" }}>{token ? routeMap.mapboxFailure : routeMap.mapboxTokenMissing}</Text>
    </View>
  );
  return status === "ready" ? <LoadedMap {...props} provider={provider} onError={() => setFailedStyle(props.styleURL)} /> : null;
}

function LoadedMap({ provider, mapType, styleURL, terrain, textured, routeId, surface, prepared, initialCamera, mapRef, markerRef, headingRef, fullscreen, insets, onMapReady,
  autoHeading, tracking, onManualRotation, onTouch, onSelect, location, cursor, onError }: Props & { onError: () => void }) {
  const SDK = provider.sdk;
  const readyRoute = useRef(routeId);
  const theme = useTheme();
  const { colors, map } = theme;
  const selectRef = useRef(onSelect);
  useLayoutEffect(() => { selectRef.current = onSelect; }, [onSelect]);
  const pins = useMemo(() => prepared.waypoints.map((waypoint) => {
    const pin = waypointPin(waypoint, theme);
    return (
      <SDK.MarkerView key={`${routeId}:${waypoint.id}`} coordinate={position(waypoint.coordinate)}
        anchor={pin.anchor} allowOverlap priority={waypoint.first || waypoint.last ? 2 : 1}>
        <Pressable accessibilityRole="button" accessibilityLabel={waypoint.name}
          onPress={() => selectRef.current(waypoint.coordinate)}>
          {pin.content}
        </Pressable>
      </SDK.MarkerView>
    );
  }), [SDK, routeId, prepared.waypoints, theme]);
  const region = provider.offlineRegions?.length
    ? provider.offlineRegions.find((candidate) => (candidate.mapType ?? MapboxMapType.Outdoors3D) === mapType)
    : provider.offlineRegion;
  const limits = useMemo(() => {
    if (!region) return undefined;
    const pack = mapboxOfflinePackOptions(region);
    if (styleURL !== pack.styleURL || terrain !== !!pack.tilesets) return undefined;
    const [ne, sw] = pack.bounds;
    return { maxBounds: { ne, sw }, minZoomLevel: pack.minZoom, maxZoomLevel: pack.maxZoom };
  }, [region, styleURL, terrain]);
  const camera = useRef<Mapbox.Camera>(null);
  const snapshot = useRef(initialCamera);
  // A second tap can interrupt a 2D flyTo while it is temporarily zoomed out.
  const flightZoom = useRef<number | undefined>(undefined);
  const was3D = useRef(terrain);
  useEffect(() => {
    if (was3D.current === terrain) return;
    was3D.current = terrain;
    flightZoom.current = undefined;
    camera.current?.setCamera(terrain
      ? { pitch: terrain3D.pitch, animationDuration: 0 }
      : { pitch: 0, heading: 0, animationDuration: 0 });
  }, [terrain]);
  const rememberHeading = useAutomaticHeading(routeId, autoHeading, (heading) => {
    camera.current?.setCamera({ heading, animationDuration: 0 });
  });
  const shape = useMemo(() => mapboxShape(prepared), [prepared]);
  const overlay = useMemo(() => textured ? mapboxSurfaceOverlay(prepared, surface, map.strokeWeight) : undefined,
    [textured, prepared, surface, map.strokeWeight]);
  const surfaceAnchor = terrain && textured ? routeCenterline.id : "track";
  // Keep terrain, hillshade and surface layers mounted while the camera advances.
  const layers = useMemo(() => {
    // Key both layers by base style so iOS never updates an outgoing layer.
    const routeLayers = [
      <SDK.LineLayer key={styleURL} id="track" style={{
        lineJoin: "round", lineCap: "round",
        lineColor: mapboxRouteColor(textured, styleURL, colors.primaryMuted, map.outdoorsRouteColor), lineWidth: map.strokeWeight,
      }} />,
    ];
    if (terrain && textured) {
      routeLayers.push(
        <SDK.LineLayer key={`${styleURL}-center`} id={routeCenterline.id} aboveLayerID="track"
          style={{ lineJoin: "round", lineColor: routeCenterline.color, lineWidth: routeCenterline.width }} />,
      );
    }
    const shade = terrain && styleURL === outdoorsStyleURL ? outdoorsHillshade : undefined;
    return (
      <>
        {terrain && (
          <SDK.RasterDemSource id={terrain3D.id} url={terrain3D.url}
            tileSize={terrain3D.tileSize} maxZoomLevel={terrain3D.maxZoom}>
            <SDK.Terrain sourceID={terrain3D.id} style={{ exaggeration: terrain3D.exaggeration }} />
          </SDK.RasterDemSource>
        )}
        <SDK.ShapeSource id="route" shape={shape} {...routeSourceOptions}>{routeLayers}</SDK.ShapeSource>
        {overlay && <SDK.Images key={styleURL} images={overlay.images} />}
        {overlay && (
          <SDK.ShapeSource id="route-surfaces" shape={overlay.shape} {...routeSourceOptions}>
            <SDK.LineLayer key={`${styleURL}-${surfaceAnchor}`} id="track-surface" aboveLayerID={surfaceAnchor}
              style={{ lineJoin: "round", linePattern: ["get", "pattern"], lineWidth: overlay.width }} />
            <SDK.LineLayer key={`${styleURL}-${surfaceAnchor}-asphalt`} id="track-asphalt-center" aboveLayerID="track-surface"
              filter={["==", ["get", "pattern"], asphaltPattern]}
              style={{ lineJoin: "round", lineColor: routeCenterline.color, lineWidth: routeCenterline.width }} />
          </SDK.ShapeSource>
        )}
        {shade && (
          <SDK.RasterDemSource id={shade.source} url={terrain3D.url}
            tileSize={terrain3D.tileSize} maxZoomLevel={terrain3D.maxZoom}>
            <SDK.HillshadeLayer id={shade.id} sourceID={shade.source} belowLayerID="track" style={{
              hillshadeExaggeration: shade.strength,
              hillshadeIlluminationAnchor: "map",
              hillshadeIlluminationDirection: shade.direction,
              hillshadeShadowColor: shade.shadow,
              hillshadeHighlightColor: shade.highlight,
            }} />
          </SDK.RasterDemSource>
        )}
      </>
    );
  }, [SDK, styleURL, textured, colors.primaryMuted, map, terrain, shape, overlay, surfaceAnchor]);
  useImperativeHandle(mapRef, () => ({
    getCamera: async () => snapshot.current,
    // A flight can be interrupted while the camera is temporarily zoomed out.
    profileZoomSnapshot: () => flightZoom.current == null ? snapshot.current.zoom : flightZoom.current + 1,
    animateCamera: ({ center, heading, zoom }, options) => {
      if (!center || !camera.current) return;
      const from = snapshot.current;
      const zoomLevel = Math.max(flightZoom.current ?? mapboxZoom(from.zoom ?? 12), mapboxZoom(zoom ?? 0));
      flightZoom.current = zoomLevel;
      const meters = distanceBetweenCoordinates(from.center, center);
      const turn = heading == null ? 0 : Math.abs((heading - from.heading + 540) % 360 - 180);
      // Allow more time for longer jumps and sharp turns, including turns across north.
      const duration = options?.duration ?? Math.round(Math.min(1500, 400 + Math.max(Math.sqrt(meters) * 10, turn * 5)));
      if (heading != null) rememberHeading(heading);
      camera.current.setCamera({
        // Ease directly to the target zoom in 3D without flyTo's zoom arc.
        centerCoordinate: position(center), heading, zoomLevel,
        animationMode: terrain ? "easeTo" : "flyTo", animationDuration: duration,
        // The patched native bridge holds altitude over ridges for this animation only.
        ...(terrain && { levelFlight: true }),
      });
    },
    setCamera: ({ center, zoom, heading }) => {
      const zoomLevel = zoom == null ? flightZoom.current : mapboxZoom(zoom);
      flightZoom.current = undefined;
      camera.current?.setCamera({
        heading, centerCoordinate: center && position(center), zoomLevel, animationDuration: 0,
        ...(center && heading != null && { animationMode: "none" as const }),
      });
    },
  }), [rememberHeading, terrain]);

  // iOS already positions Mapbox ornaments inside the safe area.
  const safeArea = useContext(SafeAreaInsetsContext);
  const ios = Platform.OS === "ios";
  const margins = fullscreen && !ios ? safeArea : insets;
  const top = (margins?.top ?? 0) + 74;
  const left = (margins?.left ?? 0) + 10;
  // Align the visible glyph just after the wordmark. iOS adds padding inside the button.
  const attributionPosition = ios ? { top: top - 21, left: left + 78 } : { top, left: left + 89 };
  return (
    <View style={StyleSheet.absoluteFill} onTouchStart={onTouch}>
      <SDK.MapView style={StyleSheet.absoluteFill} styleURL={styleURL}
        surfaceView={false} scaleBarEnabled={false} compassEnabled={false}
        logoPosition={{ top, left }} attributionPosition={attributionPosition}
        onDidFinishLoadingMap={() => {
          readyRoute.current = routeId;
          onMapReady?.();
        }}
        onMapIdle={() => {
          flightZoom.current = undefined;
          // A route change reuses the style, so there is no new map-load event.
          if (readyRoute.current === routeId) return;
          readyRoute.current = routeId;
          onMapReady?.();
        }}
        onMapLoadingError={(event) => { if (event?.type === "style") onError(); }}
        onPress={({ geometry }) => {
          if (geometry.type !== "Point") return;
          const [longitude, latitude] = geometry.coordinates;
          onSelect({ longitude, latitude });
        }}
        onCameraChanged={({ properties: { center, zoom, heading, pitch }, gestures }) => {
          if (gestures?.isGestureActive) flightZoom.current = undefined;
          if (autoHeading != null && gestures?.isGestureActive && Math.abs(heading - snapshot.current.heading) > 0.1) {
            onManualRotation();
          }
          headingRef.current?.(heading);
          snapshot.current = { center: { longitude: center[0], latitude: center[1] },
            zoom: zoom + 1, heading, pitch, altitude: 0 };
        }}>
        <SDK.Camera ref={camera} {...limits} defaultSettings={{
          centerCoordinate: position(initialCamera.center), zoomLevel: mapboxZoom(initialCamera.zoom ?? 12),
          heading: autoHeading ?? initialCamera.heading, pitch: terrain ? terrain3D.pitch : initialCamera.pitch,
        }} padding={insets && { paddingTop: insets.top, paddingBottom: insets.bottom,
          paddingLeft: insets.left, paddingRight: insets.right }} />
        {layers}
        {pins}
        {location && <SDK.ShapeSource id="location" shape={{ type: "Point", coordinates: position(location) }}>
          <SDK.CircleLayer id="user" style={{ circleRadius: 7, circleColor: colors.primary, circleStrokeWidth: 2, circleStrokeColor: "#fff" }} />
        </SDK.ShapeSource>}
        {!tracking && <MapCursor sdk={SDK} markerRef={markerRef} cursor={cursor} />}
      </SDK.MapView>
    </View>
  );
}

// Cursor updates should never re-render the terrain or any waypoint views.
function MapCursor({ sdk: SDK, markerRef, cursor }: Pick<Props, "markerRef" | "cursor"> & { sdk: MapboxProvider["sdk"] }) {
  const { map, dots } = useTheme();
  const [highlight, setHighlight] = useState(cursor);
  useLayoutEffect(() => { setHighlight(cursor); }, [cursor]);
  useImperativeHandle(markerRef, () => ({ setCoordinates: setHighlight }), []);
  if (!highlight) return null;
  return (
    <SDK.ShapeSource id="cursor" shape={{ type: "Point", coordinates: position(highlight) }}>
      <SDK.CircleLayer id="highlight" style={{ circleRadius: map.hoverMarkerScale, circleColor: dots.mapActive }} />
    </SDK.ShapeSource>
  );
}
