import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Platform, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View,
  type ModalProps, type StatusBarStyle,
  type LayoutChangeEvent, type StyleProp, type ViewStyle,
} from "react-native";
import MapView, {
  Marker, Polyline, PROVIDER_GOOGLE, type Camera, type LatLng, type MapType as NativeMapType, type MapViewProps,
} from "react-native-maps";
import Svg, { Circle, Path } from "react-native-svg";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { waypointPin } from "./waypointPin";
import { findNearestPoint } from "../components/RouteMap/ElevationChart/utils";
import type { ElevationPoint } from "../components/RouteMap/ElevationChart/types";
import { DEFAULT_CENTER, DEFAULT_ZOOM_HORIZONTAL, DEFAULT_ZOOM_VERTICAL } from "../constants";
import { I18nProvider, useI18n, type RouteMapLang } from "../i18n";
import { GoogleMapType, MapboxMapType, useMapType, type MapTypeProps } from "../mapTypes";
import { MapRotationControl } from "./MapRotationControl";
import { MapTypeMenu, type MapTypePickerProps } from "./MapTypePicker";
import { googleSurfaceRuns, routeLineColor } from "../routeSurfaces";
import { prepareRoute, type PreparedRoute } from "../prepareRoute";
import { getResponsiveRouteMapTheme } from "../responsiveTheme";
import { type PartialTheme } from "../theme";
import { ThemeProvider, useTheme } from "../theme-provider";
import type { RouteConfig } from "../types";
import { ElevationChart, type ChartSelection } from "./ElevationChart";
import { ProfileDetails } from "./ProfileDetails";
import { createProfilePath, distanceBetweenCoordinates } from "../profilePath";
import { MapboxCanvas, type MapboxProvider } from "./MapboxCanvas";
import { useProfileCamera, type MapHandle, type MarkerHandle } from "./useProfileCamera";

const MERGED_LOCATION_DISTANCE_METERS = 10;

export type { MapTypePickerProps } from "./MapTypePicker";
export { mapboxOfflinePackOptions, type MapboxOfflineArea, type MapboxOfflineRegion } from "./offlineRegion";
export {
  downloadMapboxOfflineRegion, downloadMapboxOfflineRegions, getDownloadedMapboxRegions,
  getMapboxOfflineRegionStatus, type MapboxOfflineDownload, type MapboxOfflineProgress,
} from "./offlineDownload";
export type { MapboxProvider } from "./MapboxCanvas";
export { MapboxMapType, GoogleMapType, RouteLineStyle, mapboxMapTypes, nativeGoogleMapTypes as googleMapTypes, type MapType } from "../mapTypes";
export type { RouteMapLang } from "../i18n";
export { theme } from "../theme";
export type { PartialTheme, Theme } from "../theme";
export { SurfaceType, type RouteConfig } from "../types";

export interface RoutePickerProps {
  routes: readonly RouteConfig[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string, keepPickerOpen?: boolean) => void;
  onDismiss: () => void;
}

type NativeAppearance = {
  controlBackgroundColor?: string;
  controlTextColor?: string;
  profileBackgroundColor?: string;
  profileFullscreenBackgroundColor?: string;
  profileAccentColor?: string;
  profileHeaderAccentColor?: string;
  modalStatusBarStyle?: StatusBarStyle;
};

type Provider = "google" | MapboxProvider;

interface RouteMapOptions<P extends Provider = Provider> extends MapTypeProps<P, GoogleMapType, NativeMapType> {
  /** Render an app-owned picker when the layers button is pressed. */
  renderMapTypePicker?: (props: MapTypePickerProps) => ReactNode;
  /** Optional host for fullscreen content. Pass React Native's Modal for window-level presentation. */
  OverlayComponent?: ComponentType<ModalProps>;
  mapInsets?: MapViewProps["mapPadding"];
  supportedOrientations?: ModalProps["supportedOrientations"];
  routePickerBackgroundColor?: ViewStyle["backgroundColor"];
  onRoutePickerDismiss?: () => void;
  appearance?: NativeAppearance;
  height?: number;
  style?: StyleProp<ViewStyle>;
  theme?: PartialTheme;
  lang?: RouteMapLang;
  userLocation?: LatLng | null;
  allowFullscreen?: boolean;
  defaultFullscreen?: boolean;
  onClose?: () => void;
  onMapReady?: MapViewProps["onMapReady"];
}

export type RouteMapProps<P extends Provider = Provider> = RouteMapOptions<P> & (
  | { route: RouteConfig; routes?: never; renderRoutePicker?: never }
  | { routes: readonly RouteConfig[]; renderRoutePicker: (props: RoutePickerProps) => ReactNode; route?: never }
);

export function RouteMap<P extends Provider = "google">({ lang, theme, route, routes, renderRoutePicker, ...options }: RouteMapProps<P>) {
  const { width, height } = useWindowDimensions();
  const [selectedRouteId, setSelectedRouteId] = useState<string>();
  const selectedRoute = route ?? routes?.find(({ id }) => id === selectedRouteId) ?? routes?.[0];
  const responsiveTheme = getResponsiveRouteMapTheme({
    width, height, isHorizontal: width > height, theme: theme ?? {},
  });

  if (!selectedRoute) return null;

  return (
    <I18nProvider lang={lang}>
      <ThemeProvider theme={responsiveTheme}>
        <RouteMapContent key={route?.id} {...options} route={selectedRoute} isHorizontal={width > height}
          picker={routes && routes.length > 1
            ? { routes, renderRoutePicker, setSelectedRouteId }
            : undefined} />
      </ThemeProvider>
    </I18nProvider>
  );
}

function InlineOverlay({ visible, children }: ModalProps) {
  return visible ? <View style={StyleSheet.absoluteFill}>{children}</View> : null;
}

function RouteMapContent({
  route, height, style, isHorizontal, provider = "google", OverlayComponent = InlineOverlay, renderMapTypePicker, mapType, routeLineStyle, excludedMapTypes, showMapTypeControl, onMapTypeChange,
  allowFullscreen = true, defaultFullscreen = true, userLocation, onClose, onMapReady, picker,
  mapInsets, supportedOrientations, routePickerBackgroundColor, appearance, onRoutePickerDismiss,
}: RouteMapOptions & {
  route: RouteConfig;
  isHorizontal: boolean;
  picker?: {
    routes: readonly RouteConfig[];
    renderRoutePicker: (props: RoutePickerProps) => ReactNode;
    setSelectedRouteId: (routeId: string) => void;
  };
}) {
  const theme = useTheme();
  const { routeMap } = useI18n();
  const legacyType = mapType === "mutedStandard" || mapType === "satelliteFlyover" || mapType === "hybridFlyover";
  const types = useMapType(provider, {
    mapType: legacyType ? undefined : mapType === "standard"
      ? (provider === "google" ? GoogleMapType.Roadmap : MapboxMapType.Standard) : mapType,
    routeLineStyle, excludedMapTypes, showMapTypeControl, onMapTypeChange,
  }, true);
  const controlTextColor = appearance?.controlTextColor ?? styles.routeSelectText.color;
  const controlBackgroundColor = appearance?.controlBackgroundColor ?? styles.mapControlButton.backgroundColor;
  const profileFullscreenBackgroundColor = appearance?.profileFullscreenBackgroundColor ?? styles.modal.backgroundColor;
  const modalStatusBarStyle = appearance?.modalStatusBarStyle;
  const map = useRef<MapHandle>(null);
  const headingRef = useRef<((heading: number) => void) | null>(null);
  const [automatic, setAutomatic] = useState(false);
  useEffect(() => { if (!types.terrain) setAutomatic(false); }, [types.terrain]);
  const movingMarker = useRef<MarkerHandle>(null);
  const geoJson = route.geoJson;
  const prepared = useMemo(() => prepareRoute(geoJson), [geoJson]);
  const { lines: routeLines, maxDistance, points, waypoints } = prepared;
  const lines = useMemo(() => routeLines.map((routeLine) =>
    routeLine.map(([longitude, latitude]) => ({ latitude, longitude }))
  ), [routeLines]);
  const profilePath = useMemo(() => createProfilePath(lines), [lines]);
  const profileCamera = useProfileCamera(map, movingMarker, profilePath);
  const [focus, setFocus] = useState<{ routeId: string; distance?: number }>();
  const locationHandledForRoute = useRef<string>(undefined);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [fullscreen, setFullscreen] = useState<{ active: boolean; camera?: Camera; routeId?: string; presented?: boolean }>({
    active: defaultFullscreen,
  });
  const fullscreenTransition = useRef(false);
  const isFullscreen = allowFullscreen && fullscreen.active;
  const showPicker = pickerOpen && picker;
  const hideMapAccessibility = (isFullscreen && expanded) || Boolean(showPicker);
  const currentFocus = focus?.routeId === route.id ? focus : undefined;
  const selected = points.find((point) => point.distance === currentFocus?.distance);
  const routeMarker = currentFocus && profileCamera.markerCoordinate;
  const autoHeading = useMemo(() => {
    if (!types.terrain || !automatic || !profilePath) return;
    const coordinate = selected ? { latitude: selected.lat, longitude: selected.lng } : userLocation;
    const position = coordinate && profilePath.nearest(coordinate, (selected?.distance ?? 0) / (maxDistance || 1));
    return profilePath.headingAhead(position?.distance);
  }, [types.terrain, automatic, profilePath, selected, userLocation, maxDistance]);
  const mergedLocation = Boolean(userLocation && routeMarker &&
    distanceBetweenCoordinates(userLocation, routeMarker) <= MERGED_LOCATION_DISTANCE_METERS);

  const { lat, lng } = route.center ?? DEFAULT_CENTER;
  const zoom = isHorizontal ? route.zoomHorizontal ?? DEFAULT_ZOOM_HORIZONTAL
    : route.zoomVertical ?? DEFAULT_ZOOM_VERTICAL;

  const { scale } = useWindowDimensions();
  const googleTextures = provider === "google" && types.textured;
  const textureLines = useMemo(() => {
    if (!googleTextures) return [];
    // Google iOS measures dashes in meters, Android in physical pixels.
    const unit = Platform.OS === "ios" ? 156543.03392 * Math.cos(lat * Math.PI / 180) / 2 ** zoom : scale;
    return googleSurfaceRuns(prepared, route.surface, theme.map.strokeWeight).map(({ coordinates, dash, ...style }) => ({
      ...style, dash: dash?.map(length => length * unit),
      coordinates: coordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
    }));
  }, [googleTextures, prepared, route.surface, theme.map.strokeWeight, lat, zoom, scale]);

  // Snapshot the opening position for each route before the first native frame.
  const openingCenter = useMemo(() => {
    if (userLocation) return profilePath?.nearest(userLocation, 0)?.coordinate ?? userLocation;
    return { latitude: lat, longitude: lng };
  }, [route.id]);

  // Reuse the Mapbox view between routes so it never loads a temporary camera outside the saved area.
  const previousCamera = useRef({ routeId: route.id, lat, lng, zoom });
  useEffect(() => {
    const previous = previousCamera.current;
    previousCamera.current = { routeId: route.id, lat, lng, zoom };
    if (previous.routeId !== route.id) {
      if (provider !== "google") map.current?.setCamera({ center: openingCenter, zoom });
    } else if (previous.lat !== lat || previous.lng !== lng || previous.zoom !== zoom) {
      map.current?.setCamera({ center: { latitude: lat, longitude: lng }, zoom });
    }
  }, [route.id, lat, lng, zoom, provider, openingCenter]);

  const focusOnLocation = useCallback((location: LatLng) => {
    locationHandledForRoute.current = route.id;
    const position = profilePath?.nearest(location, 0);
    if (!position) return;

    const { coordinate } = position;
    const sample = findNearestPoint(points, [coordinate.latitude, coordinate.longitude]);
    setFocus({ routeId: route.id, distance: sample?.distance });
    profileCamera.showMarker(coordinate);
  }, [points, profileCamera.showMarker, profilePath, route.id]);

  useEffect(() => {
    if (!userLocation || locationHandledForRoute.current === route.id) return;
    focusOnLocation(userLocation);
  }, [focusOnLocation, route.id, userLocation]);

  function positionOnRoute(point: ElevationPoint) {
    const coordinate = { latitude: point.lat, longitude: point.lng };
    return profilePath?.nearest(coordinate, point.distance / (maxDistance || 1))
      ?? { distance: point.distance, coordinate };
  }

  const selectChartPoint: ChartSelection = (point, interaction) => {
    const position = positionOnRoute(point);
    locationHandledForRoute.current = route.id;
    setFocus({ routeId: route.id, distance: point.distance });
    if (interaction === "tap") {
      const heading = types.terrain && automatic ? profilePath?.headingAhead(position.distance) : undefined;
      profileCamera.flyTo(position, heading);
    } else {
      profileCamera.moveTo(position);
    }
  };

  function selectCoordinate({ latitude, longitude }: { latitude: number; longitude: number }) {
    locationHandledForRoute.current = route.id;
    const point = findNearestPoint(points, [latitude, longitude]);
    if (point && point !== selected) selectChartPoint(point, "tap");
  }

  async function changeFullscreen(active: boolean) {
    if (fullscreenTransition.current) return;
    fullscreenTransition.current = true;
    profileCamera.cancelPending();
    try {
      const camera = await map.current?.getCamera().catch(() => undefined);
      setFullscreen({ active, camera, routeId: route.id });
    } finally {
      fullscreenTransition.current = false;
    }
  }

  function closeFullscreen() {
    if (onClose) onClose();
    else void changeFullscreen(false);
  }

  function dismissRoutePicker() {
    setPickerOpen(false);
    onRoutePickerDismiss?.();
  }

  function closeOverlay() {
    if (styleOpen) setStyleOpen(false);
    else if (showPicker) dismissRoutePicker();
    else if (expanded) setExpanded(false);
    else closeFullscreen();
  }

  function chooseRoute(routeId: string, keepPickerOpen = false) {
    if (!picker?.routes.some(({ id }) => id === routeId)) return;
    if (routeId !== route.id) {
      profileCamera.cancelPending();
      setFocus(undefined);
      setFullscreen((state) => ({ ...state, camera: undefined, routeId: undefined }));
      picker.setSelectedRouteId(routeId);
    }
    if (!keepPickerOpen) setPickerOpen(false);
  }

  function renderTopControls(view: "map" | "profile") {
    const inProfile = view === "profile";
    if (!inProfile && !allowFullscreen && !userLocation && !picker && !types.control) return null;

    const closeButton = inProfile
      ? { close: true, label: routeMap.minimizeRouteProfile, onPress: () => setExpanded(false) }
      : allowFullscreen ? {
        close: isFullscreen,
        label: isFullscreen
          ? (onClose ? routeMap.closeMap : routeMap.exitFullscreen)
          : routeMap.enterFullscreen,
        onPress: isFullscreen ? closeFullscreen : () => void changeFullscreen(true),
      } : undefined;

    return (
      <View pointerEvents="box-none" style={[
        styles.topControls,
        !inProfile && !isFullscreen && mapInsets && {
          top: 10 + mapInsets.top,
          left: 10 + mapInsets.left,
          right: 10 + mapInsets.right,
        },
      ]}>
        {userLocation && (
          <Pressable accessibilityRole="button" accessibilityLabel={routeMap.centerOnLocation}
            onPress={() => {
              focusOnLocation(userLocation);
              map.current?.setCamera({ center: userLocation });
            }}
            style={[styles.mapControlButton, styles.locationControl, { backgroundColor: controlBackgroundColor }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Circle cx={12} cy={12} r={7} stroke={controlTextColor} strokeWidth={1.5} fill="none" />
              <Circle cx={12} cy={12} r={2.5} fill={controlTextColor} />
              <Path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke={controlTextColor} strokeWidth={1.5} />
            </Svg>
          </Pressable>
        )}
        {picker && (
          <Pressable accessibilityRole="button" accessibilityLabel={routeMap.chooseRoute}
            accessibilityValue={{ text: route.name }} accessibilityState={{ expanded: pickerOpen }}
            onPress={() => { setStyleOpen(false); setPickerOpen(true); }} style={[styles.routeSelect, { backgroundColor: controlBackgroundColor }]}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.routeSelectText, { color: controlTextColor }]}>{route.name}</Text>
            <Svg width={16} height={16} viewBox="0 0 16 16">
              <Path d="m4 6 4 4 4-4" stroke={controlTextColor} strokeWidth={1.5} fill="none" />
            </Svg>
          </Pressable>
        )}
        {!inProfile && types.control && (
          <Pressable accessibilityRole="button" accessibilityLabel={routeMap.chooseMapType}
            accessibilityValue={{ text: types.control.current?.label ?? routeMap.customMapType }}
            accessibilityState={{ expanded: styleOpen }} onPress={() => setStyleOpen((value) => !value)}
            style={[styles.mapControlButton, { backgroundColor: controlBackgroundColor }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d="M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5" stroke={controlTextColor} strokeWidth={1.6} fill="none" />
            </Svg>
          </Pressable>
        )}
        {closeButton && (
          <FullscreenButton {...closeButton} controlBackgroundColor={controlBackgroundColor} controlTextColor={controlTextColor} />
        )}
      </View>
    );
  }

  const initialCamera = (fullscreen.routeId === route.id ? fullscreen.camera : undefined) ?? {
    center: openingCenter, zoom, altitude: 0, heading: 0, pitch: 0,
  };
  const stylePicker: MapTypePickerProps | undefined = styleOpen && types.control ? {
    ...types.control,
    select(id) {
      types.control?.select(id);
      setStyleOpen(false);
    },
    onDismiss: () => setStyleOpen(false),
  } : undefined;
  const mapControls = (
    <>
      {renderTopControls("map")}
      {provider !== "google" && types.terrain && (
        <MapRotationControl headingRef={headingRef} initialHeading={initialCamera.heading}
          insets={isFullscreen ? undefined : mapInsets} backgroundColor={controlBackgroundColor} color={controlTextColor}
          automatic={automatic} onToggleAutomatic={() => setAutomatic((value) => !value)}
          onRotate={(heading) => {
            setAutomatic(false);
            onMapTouch();
            map.current?.setCamera({ heading });
          }} />
      )}
      {points.length > 0 && (
        <View style={[
          styles.chart,
          collapsed && styles.collapsedChart,
          appearance?.profileBackgroundColor && { backgroundColor: appearance.profileBackgroundColor },
          isHorizontal && styles.landscapeChart,
          !isFullscreen && mapInsets && {
            bottom: 10 + mapInsets.bottom,
            left: 10 + mapInsets.left,
            ...(!isHorizontal && { right: 10 + mapInsets.right }),
          },
        ]}>
          <ChartPanel route={route} prepared={prepared} selected={selected} onSelect={selectChartPoint}
            controlTextColor={controlTextColor} profileAccentColor={appearance?.profileAccentColor}
            profileHeaderAccentColor={appearance?.profileHeaderAccentColor}
            expand={{ label: routeMap.expandRouteProfile, onPress: () => setExpanded(true),
              collapsed, onToggle: () => setCollapsed((value) => !value) }} />
        </View>
      )}
      {stylePicker && (renderMapTypePicker ? renderMapTypePicker(stylePicker) : (
        <MapTypeMenu {...stylePicker} backgroundColor={controlBackgroundColor} color={controlTextColor}
          top={62 + (isFullscreen ? 0 : mapInsets?.top ?? 0)} right={10 + (isFullscreen ? 0 : mapInsets?.right ?? 0)} />
      ))}
    </>
  );

  const googleMap = useCallback((instance: MapView | null) => { map.current = instance; }, []);
  const googleMarker = useCallback((instance: MarkerHandle | null) => { movingMarker.current = instance; }, []);
  function onMapTouch() {
    locationHandledForRoute.current = route.id;
    profileCamera.cancelPending();
  }

  const mapContent = (
    <View style={styles.mapContent}
      accessibilityElementsHidden={hideMapAccessibility}
      importantForAccessibility={hideMapAccessibility ? "no-hide-descendants" : "auto"}>
      {provider !== "google" ? (
        <MapboxCanvas textured={types.textured} fullscreen={isFullscreen} routeId={route.id} surface={route.surface} provider={provider} mapType={types.mapboxType} styleURL={types.styleURL} terrain={types.terrain} prepared={prepared} initialCamera={initialCamera}
          mapRef={map} markerRef={movingMarker} headingRef={headingRef} onMapReady={onMapReady}
          autoHeading={autoHeading} onManualRotation={() => setAutomatic(false)}
          insets={isFullscreen ? undefined : mapInsets} onTouch={onMapTouch} onSelect={selectCoordinate}
          location={mergedLocation ? undefined : userLocation} cursor={routeMarker} />
      ) : (
        <MapView
          key={route.id}
          ref={googleMap}
          style={StyleSheet.absoluteFill}
          provider={PROVIDER_GOOGLE}
          mapType={legacyType ? mapType : types.nativeType}
          initialCamera={initialCamera}
          onMapReady={onMapReady}
          onTouchStart={onMapTouch}
          onPress={({ nativeEvent }) => selectCoordinate(nativeEvent.coordinate)}
          toolbarEnabled={false}
          mapPadding={isFullscreen ? undefined : mapInsets}
        >
          {lines.map((coordinates) => (
            <Polyline key={JSON.stringify([coordinates[0], coordinates[coordinates.length - 1], coordinates.length])}
              coordinates={coordinates}
              strokeColor={routeLineColor(types.textured, theme.colors.primaryMuted)} strokeWidth={theme.map.strokeWeight} />
          ))}
          {textureLines.map(({ coordinates, fill, width }, i) => (
            <Polyline key={"surface-" + i} coordinates={coordinates} strokeColor={fill} strokeWidth={width} zIndex={1} />
          ))}
          {textureLines.map(({ coordinates, mark, dash }, i) => mark && (
            <Polyline key={"mark-" + i + mark} coordinates={coordinates} strokeColor={mark} strokeWidth={dash ? 2 : 1}
              lineCap="butt" lineDashPattern={dash} zIndex={2} />
          ))}
          {waypoints.map((waypoint) => {
            const pin = waypointPin(waypoint, theme);
            return (
              <Marker key={waypoint.id} coordinate={waypoint.coordinate} accessibilityLabel={waypoint.name}
                zIndex={waypoint.first || waypoint.last ? 2 : 1}
                anchor={pin.anchor}
                stopPropagation onPress={() => selectCoordinate(waypoint.coordinate)}>
                {pin.content}
              </Marker>
            );
          })}
          {userLocation && !mergedLocation && (
            <Marker coordinate={userLocation} title={routeMap.userLocation} stopPropagation
              anchor={{ x: 0.5, y: 0.5 }} zIndex={4}>
              <View style={[styles.userLocationDot, { backgroundColor: theme.colors.primary }]} />
            </Marker>
          )}
          {routeMarker && (
            <Marker ref={googleMarker} coordinate={routeMarker} accessibilityLabel={mergedLocation ? routeMap.userLocation : undefined}
              stopPropagation={mergedLocation} anchor={{ x: 0.5, y: 0.5 }} zIndex={mergedLocation ? 4 : 3}>
              <View style={mergedLocation
                ? [styles.userLocationDot, { backgroundColor: theme.dots.mapActive }]
                : {
                  backgroundColor: theme.dots.mapActive, width: theme.map.hoverMarkerScale * 2,
                  height: theme.map.hoverMarkerScale * 2, borderRadius: theme.map.hoverMarkerScale,
                }} />
            </Marker>
          )}
        </MapView>
      )}
      {isFullscreen ? (
        <SafeAreaView pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View pointerEvents="box-none" style={styles.mapContent}>{mapControls}</View>
        </SafeAreaView>
      ) : mapControls}
    </View>
  );

  return (
    <View style={[styles.container, height === undefined ? styles.defaultSize : { height }, style]}>
      {isFullscreen && (OverlayComponent === InlineOverlay || Platform.OS !== "ios" || fullscreen.presented) && <StatusBar barStyle="light-content" />}
      {!isFullscreen && mapContent}
      <OverlayComponent visible={expanded || isFullscreen || Boolean(showPicker)} onRequestClose={closeOverlay}
        // Keep the embedded iOS map attached while the picker waits for onMapReady.
        presentationStyle={isFullscreen || expanded ? "fullScreen" : "overFullScreen"}
        statusBarTranslucent navigationBarTranslucent
        onShow={() => {
          // iOS captures the current status-bar appearance when presenting a modal.
          if (isFullscreen && Platform.OS === "ios") {
            setFullscreen((state) => ({ ...state, presented: true }));
          }
          if ((expanded || showPicker) && modalStatusBarStyle) {
            StatusBar.setBarStyle(modalStatusBarStyle);
          }
        }}
        supportedOrientations={supportedOrientations ?? ["portrait", "portrait-upside-down", "landscape"]}>
        <SafeAreaProvider style={styles.modal}>
          {(expanded || showPicker) && modalStatusBarStyle && <StatusBar barStyle={modalStatusBarStyle} />}
          {isFullscreen && mapContent}
          {expanded && (
            <SafeAreaView style={[styles.modal, { backgroundColor: profileFullscreenBackgroundColor },
              isFullscreen && StyleSheet.absoluteFill]}
              accessibilityViewIsModal={!showPicker} accessibilityElementsHidden={Boolean(showPicker)}
              importantForAccessibility={showPicker ? "no-hide-descendants" : "auto"}>
              <View style={styles.mapContent}>
                <View style={[styles.expandedChart, { backgroundColor: profileFullscreenBackgroundColor }]}>
                  <ChartPanel route={route} prepared={prepared} selected={selected} onSelect={selectChartPoint}
                    controlTextColor={controlTextColor} profileAccentColor={appearance?.profileAccentColor} />
                </View>
                {renderTopControls("profile")}
              </View>
            </SafeAreaView>
          )}
          {showPicker && (
            <SafeAreaView style={[styles.modal, StyleSheet.absoluteFill, {
              backgroundColor: routePickerBackgroundColor ?? styles.modal.backgroundColor,
            }]} accessibilityViewIsModal>
              {showPicker.renderRoutePicker({
                routes: showPicker.routes,
                selectedRouteId: route.id,
                onDismiss: dismissRoutePicker,
                onSelectRoute: chooseRoute,
              })}
            </SafeAreaView>
          )}
        </SafeAreaProvider>
      </OverlayComponent>
    </View>
  );
}

function FullscreenButton({ label, onPress, close, controlBackgroundColor, controlTextColor }: {
  label: string;
  onPress: () => void;
  close: boolean;
  controlBackgroundColor: string;
  controlTextColor: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[styles.mapControlButton, { backgroundColor: controlBackgroundColor }]}>
      {close ? (
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d="M6 6l12 12M18 6L6 18" stroke={controlTextColor} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      ) : <ExpandIcon color={controlTextColor} />}
    </Pressable>
  );
}

function ExpandIcon({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path fill={color}
        d="M5 19h5v-2H7v-3H5zm0-9h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z" />
    </Svg>
  );
}

function ChartPanel({
  expand, route, prepared, selected, onSelect, controlTextColor, profileAccentColor, profileHeaderAccentColor,
}: {
  route: RouteConfig;
  prepared: PreparedRoute;
  selected?: ElevationPoint;
  onSelect: ChartSelection;
  expand?: { label: string; onPress: () => void; collapsed: boolean; onToggle: () => void };
  controlTextColor: string;
  profileAccentColor?: string;
  profileHeaderAccentColor?: string;
}) {
  const { tooltip } = useTheme();
  const { routeMap } = useI18n();
  const [layout, setLayout] = useState({ width: 0, height: 0 });

  function measure(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setLayout({ width, height });
  }

  return (
    <>
      {expand && (
        <View style={[styles.chartHeader, { backgroundColor: tooltip.background }]}>
          {selected && <ProfileDetails route={route} selected={selected} markers={prepared.markers} compact
            profileAccentColor={profileAccentColor} profileHeaderAccentColor={profileHeaderAccentColor} />}
          {expand.collapsed && !selected && (
            <Text style={{ flex: 1, marginLeft: 6, color: tooltip.textColor }}>{routeMap.profileTitle}</Text>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: !expand.collapsed }}
            accessibilityLabel={expand.collapsed ? routeMap.restoreProfile : routeMap.collapseProfile}
            onPress={expand.onToggle} style={styles.toggle}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d={expand.collapsed ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"}
                stroke={controlTextColor} strokeWidth={2} fill="none" />
            </Svg>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={expand.label}
            onPress={expand.onPress} style={styles.toggle}>
            <ExpandIcon color={controlTextColor} />
          </Pressable>
        </View>
      )}
      {!expand?.collapsed && (
        <View style={[styles.chartBody, expand && styles.compactChartBody]} onLayout={measure}>
          <ElevationChart key={route.id} route={route} prepared={prepared}
            selected={selected} onSelect={onSelect} bottomInset={expand ? 5 : 16}
            profileAccentColor={profileAccentColor} {...layout} />
          {!expand && selected && <ProfileDetails route={route} selected={selected} markers={prepared.markers}
            profileAccentColor={profileAccentColor} />}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { position: "relative", overflow: "hidden" },
  defaultSize: { minHeight: 320, flex: 1 },
  mapContent: { flex: 1 },
  modal: { flex: 1, backgroundColor: "#020617" },
  topControls: {
    position: "absolute", top: 10, left: 10, right: 10,
    flexDirection: "row", justifyContent: "flex-end", gap: 8,
  },
  routeSelect: {
    minHeight: 44, flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, borderRadius: 10, backgroundColor: "rgba(15, 23, 42, 0.85)",
  },
  routeSelectText: { color: "#e2e8f0", fontSize: 15, fontWeight: "600", flex: 1 },
  locationControl: { marginEnd: "auto" },
  mapControlButton: {
    width: 44, height: 44,
    borderRadius: 10, backgroundColor: "rgba(15, 23, 42, 0.85)",
    alignItems: "center", justifyContent: "center",
  },
  chart: {
    position: "absolute", left: 10, right: 10, bottom: 10, height: 220,
    overflow: "hidden", borderRadius: 12, backgroundColor: "rgba(15, 23, 42, 0.85)",
  },
  collapsedChart: { height: "auto" },
  landscapeChart: { right: "45%" },
  expandedChart: { flex: 1, backgroundColor: "#020617", paddingHorizontal: 16, paddingTop: 64 },
  chartHeader: { minHeight: 44, paddingHorizontal: 5, flexDirection: "row", alignItems: "center", justifyContent: "flex-end" },
  toggle: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  chartBody: { flex: 1 },
  compactChartBody: { marginHorizontal: 5 },
  userLocationDot: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 3, borderColor: "#f8fafc",
  },
});
