import type mapboxgl from "mapbox-gl";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { DEFAULT_CENTER, DEFAULT_ZOOM_HORIZONTAL, DEFAULT_ZOOM_VERTICAL } from "../../constants";
import { useI18n } from "../../i18n";
import {
  mapboxRouteColor, mapboxShape, mapboxZoom, outdoorsHillshade, outdoorsStyleURL,
  position, publicToken, routeCenterline, routeSourceOptions, terrain3D, type MapboxOptions,
} from "../../mapbox";
import { asphaltPattern, mapboxSurfaceOverlay } from "../../mapboxSurfaces";
import type { PreparedRoute } from "../../prepareRoute";
import type { RouteCoordinate } from "../../profilePath";
import { useTheme } from "../../theme-provider";
import type { RouteConfig } from "../../types";
import { waitForPivot } from "../../useRoutePlayback";
import { PROFILE_MIN_ZOOM, useAutomaticHeading, useRouteCamera } from "../../useRouteCamera";
import Loader from "../Loader";
import { findNearestPointByCoordinates } from "./ElevationChart/utils";
import { MapRotationControl } from "./MapRotationControl";
import { useWaypointStyle } from "./useWaypointStyle";
import { HoverStateChangeSource, useHover, useProfileCenter } from "./HoverContext";

const profileZoomLevel = mapboxZoom(PROFILE_MIN_ZOOM);

function followProfile(map: mapboxgl.Map, point: RouteCoordinate, bearing?: number) {
  map.jumpTo({ center: position(point), ...(bearing != null && { bearing }),
    ...(map.getZoom() < profileZoomLevel && { zoom: profileZoomLevel }) });
}

export interface MapboxProvider extends MapboxOptions {
  fitRoute?: boolean;
  load: () => Promise<{ default: typeof mapboxgl }>;
}

type Props = {
  provider: MapboxProvider;
  styleURL: string;
  routeOnly: boolean;
  colorScheme?: "light" | "dark";
  terrain: boolean;
  textured: boolean;
  hideControls: boolean;
  route: RouteConfig;
  prepared: PreparedRoute;
  isHorizontal: boolean;
  height: string | number;
  userLocation?: RouteCoordinate | null;
  centerRef?: RefObject<((location: RouteCoordinate) => void) | null>;
};

export function MapboxCanvas({ provider, styleURL, routeOnly, colorScheme, terrain, textured, hideControls, route, prepared, isHorizontal, height, userLocation, centerRef }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [instance, setInstance] = useState<mapboxgl.Map>();
  // GL accepts a style object directly. No hosted style or basemap sources are needed.
  const style = useMemo<string | mapboxgl.StyleSpecification>(() => routeOnly ? {
    version: 8, sources: {}, layers: [{
      id: "background", type: "background",
      paint: { "background-color": colorScheme === "light" ? "#f5f5f5" : "#0f172a" },
    }],
  } : styleURL, [routeOnly, colorScheme, styleURL]);
  const [loaded, setLoaded] = useState<{ view: mapboxgl.Map; style: typeof style }>();
  const activeStyle = useRef<typeof style | undefined>(undefined);
  const ready = loaded?.style === style ? loaded.view : undefined;
  const [failed, setFailed] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  useEffect(() => { if (!terrain) setAutomatic(false); }, [terrain]);
  const { routeMap } = useI18n();
  const { colors, dots, map: layout } = useTheme();
  const waypointStyle = useWaypointStyle();
  const markerClass = useRef<typeof mapboxgl.Marker>(null);
  const { hover, setHover, playback } = useHover();
  const frame = hover.frame;
  const tracking = playback.playing && frame?.jump === false;
  const lastFlight = useRef<typeof frame>(undefined);
  useEffect(() => { if (terrain && frame?.jump) setAutomatic(true); }, [terrain, frame]);
  const token = publicToken(provider.accessToken);
  const profileCenter = useProfileCenter(route, prepared, !!ready);
  const { lat, lng } = profileCenter ?? route.center ?? DEFAULT_CENTER;
  const zoom = mapboxZoom(isHorizontal ? route.zoomHorizontal ?? DEFAULT_ZOOM_HORIZONTAL
    : route.zoomVertical ?? DEFAULT_ZOOM_VERTICAL);
  const { path } = prepared;
  const reduceMotion = useRef(true);
  const applyPosition = useCallback((view: mapboxgl.Map, point: RouteCoordinate, center?: RouteCoordinate) => {
    if (center) followProfile(view, center);
    updateDot(view, "cursor", point);
  }, []);
  const { moveTo, cancelPending } = useRouteCamera(map, path, reduceMotion, applyPosition);

  useEffect(() => {
    if (!token || !container.current) return;
    const element = container.current;
    let disposed = false;
    let resize: ResizeObserver | undefined;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const update = () => { reduceMotion.current = motion?.matches ?? true; };
    update();
    motion?.addEventListener("change", update);
    setFailed(false);
    setLoaded(undefined);
    void provider.load().then(({ default: gl }) => {
      if (disposed) return;
      const view = new gl.Map({ container: element, accessToken: token, style, center: [lng, lat], zoom });
      map.current = view;
      markerClass.current = gl.Marker;
      activeStyle.current = style;
      setInstance(view);
      const root = element.closest<HTMLElement>("[data-provider]");
      if (!centerRef && root) view.addControl(new gl.FullscreenControl({ container: root }));
      resize = new ResizeObserver(() => view.resize());
      resize.observe(element);
      view.on("error", (event) => {
        if (!view.isStyleLoaded() && !("sourceId" in event)) setFailed(true);
      });
      view.on("style.load", () => {
        if (!disposed && activeStyle.current) {
          setFailed(false);
          setLoaded({ view, style: activeStyle.current });
        }
      });
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      motion?.removeEventListener("change", update);
      resize?.disconnect();
      map.current?.remove();
      map.current = null;
    };
    // Camera, theme and route changes update the existing map below.
  }, [token, centerRef]);

  // A new base style removes our GeoJSON sources. Wait for style.load before restoring them.
  useEffect(() => {
    if (!instance || instance !== map.current || activeStyle.current === style) return;
    activeStyle.current = style;
    setFailed(false);
    setLoaded(undefined);
    instance.setStyle(style, {
      diff: false, localFontFamily: undefined, localIdeographFontFamily: undefined,
    });
  }, [instance, style]);

  useEffect(() => {
    if (!instance || instance !== map.current) return;
    const bounds = !profileCenter && provider.fitRoute && routeBounds(prepared.lines);
    if (bounds) {
      const { clientHeight, clientWidth } = instance.getContainer();
      const top = centerRef ? 72 : 28;
      const bottom = Math.max(20, Math.min(clientHeight * 0.5, clientWidth <= 767 ? 282 : 312));
      instance.fitBounds(bounds, {
        padding: { top, bottom, left: 28, right: 28 }, maxZoom: zoom, duration: 0, retainPadding: false,
      });
    } else {
      instance.jumpTo({ center: [lng, lat], zoom });
    }
    if (!centerRef) return;
    centerRef.current = (point) => instance.setCenter(position(point));
    return () => { centerRef.current = null; };
  }, [instance, centerRef, lat, lng, zoom, route.id, prepared, provider.fitRoute, profileCenter]);

  // Keep the tilt when switching between 3D styles. Only the DEM source needs reattaching.
  useEffect(() => {
    if (!terrain || !instance || instance !== map.current) return;
    instance.setPitch(terrain3D.pitch);
    return () => {
      if (instance === map.current) instance.jumpTo({ bearing: 0, pitch: 0 });
    };
  }, [instance, terrain]);

  useEffect(() => {
    if (!terrain || !ready || ready !== map.current) return;
    const { id, url, tileSize, maxZoom, exaggeration } = terrain3D;
    const dem = { type: "raster-dem", url, tileSize, maxzoom: maxZoom } as const;
    ready.addSource(id, dem);
    ready.setTerrain({ source: id, exaggeration });
    const shade = styleURL === outdoorsStyleURL ? outdoorsHillshade : undefined;
    if (shade) {
      // A separate source keeps GL JS from downsampling the hillshade to the terrain mesh.
      ready.addSource(shade.source, dem);
      const before = ready.getStyle().layers.find((layer) => layer.type === "symbol" || layer.id === "track");
      ready.addLayer({ id: shade.id, type: "hillshade", source: shade.source, paint: {
        "hillshade-exaggeration": shade.strength,
        "hillshade-illumination-anchor": "map",
        "hillshade-illumination-direction": shade.direction,
        "hillshade-shadow-color": shade.shadow,
        "hillshade-highlight-color": shade.highlight,
      } }, before?.id);
    }
    return () => {
      if (ready !== map.current) return;
      if (shade) {
        ready.removeLayer(shade.id);
        ready.removeSource(shade.source);
      }
      ready.setTerrain(null);
      ready.removeSource(id);
    };
  }, [ready, terrain, styleURL]);

  // DOM markers survive style changes and share Google's SVG and label styling.
  useEffect(() => {
    const Marker = markerClass.current;
    if (!Marker || !instance || instance !== map.current) return;
    const markers = prepared.waypoints.map(({ first, last, name, coordinate }) => {
      const pin = waypointStyle(first, last);
      const element = document.createElement("div");
      element.className = "rrpMapboxPin";
      element.style.zIndex = String(pin.zIndex);
      const icon = document.createElement("img");
      icon.src = pin.url;
      icon.width = icon.height = pin.size;
      icon.alt = "";
      element.append(icon);
      if (name) {
        element.setAttribute("aria-label", name);
        const origin = document.createElement("div");
        const label = document.createElement("span");
        const { className, ...style } = pin.label;
        label.className = className;
        label.textContent = name;
        Object.assign(label.style, style);
        origin.append(label);
        element.append(origin);
      }
      return new Marker({ element, anchor: "bottom" }).setLngLat(position(coordinate)).addTo(instance);
    });
    return () => { markers.forEach((marker) => marker.remove()); };
  }, [instance, prepared.waypoints, waypointStyle]);

  useEffect(() => {
    if (!ready || ready !== map.current) return;
    ready.addSource("route", { type: "geojson", data: mapboxShape(prepared), ...routeSourceOptions });
    ready.addLayer({ id: "track", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: {
      "line-color": mapboxRouteColor(textured, styleURL, colors.primaryMuted, layout.outdoorsRouteColor), "line-width": layout.strokeWeight,
    } });
    if (terrain && textured) {
      ready.addLayer({ id: routeCenterline.id, type: "line", source: "route", layout: { "line-join": "round" }, paint: {
        "line-color": routeCenterline.color, "line-width": routeCenterline.width,
      } });
    }
    for (const id of ["location", "cursor"]) {
      ready.addSource(id, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      ready.addLayer({ id, type: "circle", source: id, paint: {
        "circle-radius": id === "location" ? 7 : layout.hoverMarkerScale,
        "circle-color": id === "location" ? colors.primary : dots.mapActive,
        "circle-stroke-width": 1.5, "circle-stroke-color": "#fff",
      } });
    }
    return () => {
      if (ready !== map.current) return;
      if (terrain && textured) ready.removeLayer(routeCenterline.id);
      for (const id of ["cursor", "location", "track"]) ready.removeLayer(id);
      for (const id of ["cursor", "location", "route"]) ready.removeSource(id);
    };
  }, [ready, styleURL, terrain, textured, prepared, colors, dots, layout]);

  useEffect(() => {
    if (!textured || !ready || ready !== map.current) return;
    const overlay = mapboxSurfaceOverlay(prepared, route.surface, layout.strokeWeight);
    if (!overlay) return;
    let active = true;
    let installed = false;
    const tiles = Object.entries(overlay.images).map(async ([id, { uri }]) => {
      const image = new window.Image();
      image.src = uri;
      await image.decode();
      return { id, image };
    });
    void Promise.all(tiles).then(images => {
      if (!active || ready !== map.current) return;
      for (const { id, image } of images) ready.addImage(id, image);
      ready.addSource("route-surfaces", { type: "geojson", data: overlay.shape, ...routeSourceOptions });
      ready.addLayer({ id: "track-surface", type: "line", source: "route-surfaces", layout: { "line-join": "round" }, paint: {
        "line-pattern": ["get", "pattern"], "line-width": overlay.width,
      } }, "location");
      ready.addLayer({ id: "track-asphalt-center", type: "line", source: "route-surfaces", layout: { "line-join": "round" },
        filter: ["==", ["get", "pattern"], asphaltPattern],
        paint: { "line-color": routeCenterline.color, "line-width": routeCenterline.width },
      }, "location");
      installed = true;
    }, () => { /* Keep the original route if the browser cannot decode the textures. */ });
    return () => {
      active = false;
      if (!installed || ready !== map.current) return;
      ready.removeLayer("track-asphalt-center");
      ready.removeLayer("track-surface");
      ready.removeSource("route-surfaces");
      for (const id of Object.keys(overlay.images)) ready.removeImage(id);
    };
  }, [ready, styleURL, terrain, textured, prepared, route.surface, colors, dots, layout]);

  useEffect(() => {
    if (!ready || ready !== map.current) return;
    const select = ({ lngLat }: mapboxgl.MapMouseEvent) => {
      const point = findNearestPointByCoordinates(prepared.lines[0] ?? [], lngLat);
      if (point) setHover({ lat: point.lat, lng: point.lng, source: HoverStateChangeSource.Map });
    };
    // Moving the pointer to the controls must not steer the map while it is turning.
    if (!automatic && !playback.playing) ready.on("mousemove", select);
    ready.on("click", select);
    return () => {
      if (ready !== map.current) return;
      ready.off("mousemove", select);
      ready.off("click", select);
    };
  }, [ready, prepared, setHover, automatic, playback.playing]);

  useEffect(() => {
    if (ready && ready === map.current) updateDot(ready, "location", userLocation);
  }, [ready, userLocation, prepared, colors, terrain, textured]);

  const point = useMemo(() => hover.lat == null || hover.lng == null
    ? undefined : { latitude: hover.lat, longitude: hover.lng }, [hover.lat, hover.lng]);
  const follow = !!frame || (!!centerRef && hover.source === HoverStateChangeSource.Chart);
  const fraction = (hover.distance ?? 0) / (prepared.maxDistance || 1);
  const needsPosition = follow || automatic;
  const routePosition = useMemo(() => frame?.position ?? (point && needsPosition ? path?.nearest(point, fraction) : undefined),
    [point, needsPosition, path, fraction, frame]);

  // Keep heading independent of centering. Re-centering on a manual turn cancels GL's rotation.
  const autoHeading = useMemo(() => {
    if (!ready || !terrain || !automatic || !path) return;
    if (frame) return frame.heading;
    const target = routePosition ?? (userLocation && path.nearest(userLocation, 0));
    return path.headingAhead(target?.distance);
  }, [ready, terrain, automatic, path, routePosition, userLocation, frame]);
  // Playback sends bearing and center in one flight. A separate rotation would interrupt it.
  useAutomaticHeading(route.id, frame && (frame.duration || playback.playing) ? undefined : autoHeading, (heading) => {
    if (ready && ready === map.current) ready.setBearing(heading);
  });

  const { subscribe } = playback;
  useEffect(() => subscribe(({ position: target, heading }) => {
    if (!ready || ready !== map.current) return;
    followProfile(ready, target.coordinate, heading);
  }), [subscribe, ready]);

  // The camera already follows the point. Avoid re-tiling a moving GeoJSON source.
  useEffect(() => {
    if (tracking && ready && ready === map.current) updateDot(ready, "cursor");
  }, [tracking, ready]);

  const { opening, resume } = playback;
  useEffect(() => {
    if (!opening || !ready) return;
    return waitForPivot(opening, resume, async () => {
      const { lat, lng } = ready.getCenter();
      return { center: { latitude: lat, longitude: lng }, zoom: ready.getZoom() + 1 };
    });
  }, [opening, resume, ready]);

  const followTarget = follow ? routePosition : undefined;
  useEffect(() => {
    if (!ready || ready !== map.current) return;
    if (frame && !frame.jump) {
      if (!playback.playing) updateDot(ready, "cursor", frame.position.coordinate);
      return;
    }
    if (frame?.jump) {
      cancelPending();
      updateDot(ready, "cursor", frame.position.coordinate);
      // Rebuilding the map layers after a style change must not replay the last flight.
      if (lastFlight.current === frame) return;
      lastFlight.current = frame;
      const target = {
        center: position(frame.position.coordinate), bearing: frame.heading,
        zoom: Math.max(ready.getZoom(), profileZoomLevel),
      };
      if (!frame.duration) {
        ready.jumpTo(target);
        return;
      }
      const flight = { ...target, duration: frame.duration };
      if (terrain) ready.easeTo(flight);
      else ready.flyTo(flight);
    } else if (point && follow) {
      moveTo(followTarget ?? { coordinate: point, distance: hover.distance ?? 0 });
    } else {
      cancelPending();
      updateDot(ready, "cursor", point);
    }
  }, [point, follow, followTarget, frame, playback.playing, hover.distance, ready, colors, terrain, textured, prepared, moveTo, cancelPending]);

  if (!token) return <Loader height={height} message={routeMap.mapboxTokenMissing} />;
  return (
    <div style={{ height, position: "relative" }} onPointerDownCapture={() => { playback.pause(); cancelPending(); }}>
      <div ref={container} style={{ position: "absolute", isolation: "isolate", inset: 0 }} />
      {tracking && ready && !failed && (
        <div aria-hidden style={{ position: "absolute", inset: 0,
          display: "grid", placeItems: "center", pointerEvents: "none" }}>
          <div style={{ width: 2 * layout.hoverMarkerScale, height: 2 * layout.hoverMarkerScale,
            borderRadius: "50%", backgroundColor: dots.mapActive, boxShadow: "0 0 0 1.5px #fff" }} />
        </div>
      )}
      {terrain && ready && !failed && !hideControls && (
        <MapRotationControl map={ready} belowToolbar={!!centerRef}
          automatic={automatic} setAutomatic={setAutomatic} />
      )}
      {(!ready || failed) && <div style={{ position: "absolute", inset: 0 }}>
        <Loader height={height} message={failed ? routeMap.mapboxFailure : undefined} />
      </div>}
    </div>
  );
}

function updateDot(map: mapboxgl.Map, id: string, point?: RouteCoordinate | null) {
  map.getSource<mapboxgl.GeoJSONSource>(id)?.setData(point
    ? { type: "Point", coordinates: position(point) }
    : { type: "FeatureCollection", features: [] });
}

function routeBounds(lines: PreparedRoute["lines"]): mapboxgl.LngLatBoundsLike | undefined {
  if (!lines.length) return;
  let west = 180, south = 90, east = -180, north = -90;
  for (const line of lines) {
    for (const [x, y] of line) {
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, y);
      north = Math.max(north, y);
    }
  }
  return [west, south, east, north];
}
