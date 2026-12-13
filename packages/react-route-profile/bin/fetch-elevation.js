#!/usr/bin/env node
/**
 * Fetch elevation samples for a LineString in a GeoJSON file and persist them
 * into the GeoJSON (properties.elevationProfile).
 *
 * Usage:
 *   fetch-elevation --in path/to/route.geojson --out path/to/out.geojson --samples 128 --key YOUR_GOOGLE_API_KEY
 *
 * - --in: input GeoJSON file containing a FeatureCollection with a LineString route
 * - --out: output path (defaults to overwriting the input file)
 * - --samples: number of samples along the path (default 128)
 * - --key: Google Maps API key (or set GOOGLE_MAPS_API_KEY env var)
 */

import { realpathSync } from "node:fs";
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import process from "node:process";

const toRad = (deg) => (deg * Math.PI) / 180;

const haversineMeters = (a, b) => {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const la1 = toRad(a.lat);
  const la2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(la1) * Math.cos(la2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

const parseArgs = (args) => {
  const out = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    const val = args[i + 1];
    if (!key?.startsWith("--")) continue;
    out[key.slice(2)] = val;
  }
  return out;
};

const validateGeoJson = (geoJson) => {
  if (!geoJson || geoJson.type !== "FeatureCollection") {
    throw new Error("GeoJSON must be a FeatureCollection");
  }
  if (!Array.isArray(geoJson.features)) {
    throw new Error("GeoJSON FeatureCollection must have a features array");
  }
  const features = geoJson.features.filter(Boolean);
  if (!features.length) {
    throw new Error("GeoJSON has no features");
  }
  return features;
};

const extractPath = (geoJson) => {
  const features = validateGeoJson(geoJson);
  const line = features.find(
    (f) =>
      f?.geometry?.type === "LineString" &&
      Array.isArray(f.geometry.coordinates)
  );
  if (!line) {
    throw new Error("No LineString geometry found in GeoJSON");
  }
  const coords = line.geometry.coordinates || [];
  const path = coords
    .map((c) => ({ lng: Number(c[0]), lat: Number(c[1]) }))
    .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
  if (path.length < 2) {
    throw new Error("LineString must contain at least two valid coordinates");
  }
  return { path, lineFeature: line };
};

const downsamplePath = (points, maxPoints = 250) => {
  if (points.length <= maxPoints) return points;
  const stride = Math.ceil(points.length / maxPoints);
  return points.filter((_, idx) => idx % stride === 0 || idx === points.length - 1);
};

const buildUrl = (apiKey, pathPoints, samples) => {
  const pathParam = pathPoints.map((p) => `${p.lat},${p.lng}`).join("|");
  const encodedPath = encodeURIComponent(pathParam);
  return `https://maps.googleapis.com/maps/api/elevation/json?path=${encodedPath}&samples=${samples}&key=${apiKey}`;
};

const computePathDistance = (pathPoints) => {
  let total = 0;
  for (let i = 1; i < pathPoints.length; i += 1) {
    total += haversineMeters(pathPoints[i - 1], pathPoints[i]);
  }
  return total;
};

const toElevationPoints = (results, totalDistance) => {
  const points = [];
  results.forEach((r, idx) => {
    if (!r?.location) return;
    const ratio = (results.length - 1) > 0 ? idx / (results.length - 1) : 0;
    const cumulative = Math.round(totalDistance * ratio);
    points.push({
      lat: r.location.lat,
      lng: r.location.lng,
      distance: cumulative,
      elevation: r.elevation,
    });
  });
  return points;
};

export async function fetchElevation(argv, { request = globalThis.fetch, env = process.env, log = console.log } = {}) {
  const args = parseArgs(argv);
  const inputPath = args.in || args.input;
  if (!inputPath) {
    throw new Error("Missing --in <path/to/geojson>");
  }
  const outputPath = args.out || inputPath;
  const samples = Number(args.samples) || 128;
  const apiKey = args.key || env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new Error("Missing API key. Pass --key or set GOOGLE_MAPS_API_KEY.");
  }

  const raw = await fs.readFile(inputPath, "utf8");
  const geoJson = JSON.parse(raw);
  const { path: rawPath, lineFeature } = extractPath(geoJson);
  const computedDistance = computePathDistance(rawPath);
  const pathPoints = downsamplePath(rawPath);
  if (rawPath.length !== pathPoints.length) {
    log(`Downsampled path from ${rawPath.length} to ${pathPoints.length} points.`);
  }

  const url = buildUrl(apiKey, pathPoints, samples);
  log(`Requesting elevation (${samples} samples)...`);
  const res = await request(url);
  let json;
  try {
    json = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error(
      `Elevation API failed: ${res.status} ${res.statusText}${
        json?.status ? ` (${json.status})` : ""
      }`
    );
  }
  if (json?.status !== "OK") {
    throw new Error(`Elevation API error: ${json?.status || "Unknown error"}`);
  }

  const points = toElevationPoints(json.results || [], computedDistance);
  lineFeature.properties = {
    ...(lineFeature.properties || {}),
    elevationProfile: {
      samples,
      points,
      source: "google-elevation",
    },
  };

  const output = geoJson;

  await fs.writeFile(outputPath, JSON.stringify(output, null, 2), "utf8");
  const totalDistance =
    points.length > 0 ? points[points.length - 1].distance : 0;
  const elevations = points.map((p) => p.elevation);
  const min = elevations.length ? Math.min(...elevations) : 0;
  const max = elevations.length ? Math.max(...elevations) : 0;

  log(
    `Saved ${points.length} elevation points to ${path.resolve(outputPath)}`
  );
  log(
    `Raw path distance ${Math.round(computedDistance)}m | Last sample distance ${Math.round(
      totalDistance
    )}m`
  );
  log(
    `Distance ~${Math.round(totalDistance / 1000)} km | Elevation range ${Math.round(
      min
    )}m – ${Math.round(max)}m`
  );
}

const launchedDirectly = import.meta.main ?? (
  process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
);
if (launchedDirectly) {
  fetchElevation(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
