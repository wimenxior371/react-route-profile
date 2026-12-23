import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type Mapbox from "@rnmapbox/maps";
import type { Camera, LatLng, MapViewProps } from "react-native-maps";
import { useI18n } from "../i18n";
import {
  mapboxRouteColor, mapboxShape, mapboxZoom, outdoorsHillshade, outdoorsStyleURL,
  position, publicToken, terrain3D, type MapboxOptions,
} from "../mapbox";
import { MapboxMapType } from "../mapTypes";
import type { PreparedRoute } from "../prepareRoute";
import { useTheme } from "../theme-provider";
import type { OfflineMapOption } from "./MapTypePicker";
import { mapboxOfflinePackOptions, type MapboxOfflineRegion } from "./offlineRegion";
import { waypointPin } from "./waypointPin";
import type { MapHandle, MarkerHandle } from "./useProfileCamera";

export interface MapboxProvider extends MapboxOptions {
  sdk: typeof Mapbox;
  /** Use the saved style and constrain the camera. Does not change device connectivity. */
  offlineRegion?: MapboxOfflineRegion;
  /** Supply completed packs for the current area to restrict the picker and camera to saved styles. */
  offlineRegions?: readonly MapboxOfflineRegion[];
  /** Optional saved map entry in the native layers menu. */
  offlineOption?: OfflineMapOption;
}

type Props = {
  provider: MapboxProvider;
  mapType?: MapboxMapType;
  styleURL: string;
  terrain: boolean;
  autoHeading?: number;
  onManualRotation: () => void;
  routeId: string;
  prepared: PreparedRoute;
  initialCamera: Camera;
  mapRef: RefObject<MapHandle | null>;
  markerRef: RefObject<MarkerHandle | null>;
  headingRef: RefObject<((heading: number) => void) | null>;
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

function LoadedMap({ provider, mapType, styleURL, terrain, routeId, prepared, initialCamera, mapRef, markerRef, headingRef, insets, onMapReady,
  autoHeading, onManualRotation, onTouch, onSelect, location, cursor, onError }: Props & { onError: () => void }) {
  const SDK = provider.sdk;
  const readyRoute = useRef(routeId);
  const theme = useTheme();
  const { colors, map, dots } = theme;
  // Camera animation updates the cursor on each frame. Keep the waypoint views stable.
  const pins = useMemo(() => prepared.waypoints.map((waypoint) => {
    const pin = waypointPin(waypoint, theme);
    return (
      <SDK.MarkerView key={`${routeId}:${waypoint.id}`} coordinate={position(waypoint.coordinate)}
        anchor={pin.anchor} allowOverlap priority={waypoint.first || waypoint.last ? 2 : 1}>
        <Pressable accessibilityRole="button" accessibilityLabel={waypoint.name}
          onPress={() => onSelect(waypoint.coordinate)}>
          {pin.content}
        </Pressable>
      </SDK.MarkerView>
    );
  }), [SDK, routeId, prepared.waypoints, theme, onSelect]);
  const shade = terrain && styleURL === outdoorsStyleURL ? outdoorsHillshade : undefined;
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
  const was3D = useRef(terrain);
  useEffect(() => {
    if (was3D.current === terrain) return;
    was3D.current = terrain;
    camera.current?.setCamera(terrain
      ? { pitch: terrain3D.pitch, animationDuration: 0 }
      : { pitch: 0, heading: 0, animationDuration: 0 });
  }, [terrain]);
  useEffect(() => {
    if (autoHeading != null) camera.current?.setCamera({ heading: autoHeading, animationDuration: 0 });
  }, [autoHeading]);
  const shape = useMemo(() => mapboxShape(prepared), [prepared]);
  const [highlight, setHighlight] = useState(cursor);
  useEffect(() => { setHighlight(cursor); }, [cursor]);
  useImperativeHandle(markerRef, () => ({ setCoordinates: setHighlight }), []);
  useImperativeHandle(mapRef, () => ({
    getCamera: async () => snapshot.current,
    setCamera: ({ center, zoom, heading }) => camera.current?.setCamera({
      heading,
      centerCoordinate: center && position(center),
      zoomLevel: zoom == null ? undefined : mapboxZoom(zoom),
      animationDuration: 0,
    }),
  }), []);

  const top = (insets?.top ?? 0) + 64;
  const left = (insets?.left ?? 0) + 10;
  return (
    <View style={StyleSheet.absoluteFill} onTouchStart={onTouch}>
      <SDK.MapView style={StyleSheet.absoluteFill} styleURL={styleURL}
        surfaceView={false} scaleBarEnabled={false} compassEnabled={false}
        logoPosition={{ top, left }} attributionPosition={{ top, left: left + 100 }}
        onDidFinishLoadingMap={() => {
          readyRoute.current = routeId;
          onMapReady?.();
        }}
        onMapIdle={() => {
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
        {terrain && (
          <SDK.RasterDemSource id={terrain3D.id} url={terrain3D.url}
            tileSize={terrain3D.tileSize} maxZoomLevel={terrain3D.maxZoom}>
            <SDK.Terrain sourceID={terrain3D.id} style={{ exaggeration: terrain3D.exaggeration }} />
          </SDK.RasterDemSource>
        )}
        <SDK.ShapeSource id="route" shape={shape}>
          {/* Recreate the line on a new base style so iOS never updates the outgoing layer. */}
          <SDK.LineLayer key={styleURL} id="track" style={{ lineColor: mapboxRouteColor(styleURL, colors.primaryMuted, map.outdoorsRouteColor), lineWidth: map.strokeWeight }} />
        </SDK.ShapeSource>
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
        {pins}
        {location && <SDK.ShapeSource id="location" shape={{ type: "Point", coordinates: position(location) }}>
          <SDK.CircleLayer id="user" style={{ circleRadius: 7, circleColor: colors.primary, circleStrokeWidth: 2, circleStrokeColor: "#fff" }} />
        </SDK.ShapeSource>}
        {highlight && <SDK.ShapeSource id="cursor" shape={{ type: "Point", coordinates: position(highlight) }}>
          <SDK.CircleLayer id="highlight" style={{ circleRadius: map.hoverMarkerScale, circleColor: dots.mapActive }} />
        </SDK.ShapeSource>}
      </SDK.MapView>
    </View>
  );
}
