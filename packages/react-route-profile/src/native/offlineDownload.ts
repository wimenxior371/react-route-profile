import { Platform } from "react-native";
import { MapboxMapType, nativeMapboxMapTypes as mapboxMapTypes } from "../mapPresets";
import { publicToken } from "../mapbox";
import type { MapboxProvider } from "./MapboxCanvas";
import { mapboxOfflinePackOptions, type MapboxOfflineArea, type MapboxOfflineRegion } from "./offlineRegion";

type Manager = MapboxProvider["sdk"]["offlineManager"];
type PackOptions = ReturnType<typeof mapboxOfflinePackOptions>;
type OnProgress = (percentage: number, details: MapboxOfflineProgress) => void;

export interface MapboxOfflineProgress {
  name: string;
  mapType: MapboxMapType;
  /** Percentage for this style. Only a completed pack reaches 100. */
  percentage: number;
  bytes: number;
  completedResourceCount?: number;
  requiredResourceCount?: number;
  state: "downloading" | "complete";
  reused: boolean;
}

export interface MapboxOfflineDownload {
  name: string;
  bytes: number;
  /** True if the entire pack was already saved when the request started. */
  reused: boolean;
}

interface Progress {
  listeners: Set<OnProgress>;
  latest?: MapboxOfflineProgress;
}

interface Download {
  progress: Progress;
  result: Promise<MapboxOfflineDownload>;
}

// RNMapbox allows one progress/error subscription per name. Share it between callers.
const downloads = new WeakMap<Manager, Map<string, Download>>();

function requireToken(provider: MapboxProvider) {
  const token = publicToken(provider.accessToken);
  if (!token) throw new Error("A public Mapbox access token is required.");
  return token;
}

function notify(listener: OnProgress, details: MapboxOfflineProgress) {
  // A failing observer must not interrupt another caller's download.
  try { listener(details.percentage, details); } catch { console.warn("Mapbox download progress callback failed"); }
}

async function readPack({ sdk }: MapboxProvider, name: string, token: string) {
  await sdk.setAccessToken(token);
  const pack = await sdk.offlineManager.getPack(name);
  if (!pack) return { state: "missing", bytes: 0 } as const;

  return packStatus(pack);
}

async function packStatus(pack: Awaited<ReturnType<Manager["getPacks"]>>[number]) {
  const status = await pack.status();
  const bytes = status.completedResourceSize ?? 0;
  // The bridge can report a string state even though pack.status() declares a number.
  const state = String(status.state);
  const complete = status.requiredResourceCount > 0 && Number.isFinite(status.completedResourceCount)
    ? status.completedResourceCount >= status.requiredResourceCount
    : status.requiredResourceCount !== 0 && (state === "complete" || status.percentage === 100);
  if (complete) {
    return { state: "complete", bytes } as const;
  }
  if (state === "active") return { state: "downloading", bytes, pack } as const;
  if (status.requiredResourceCount > 0 && status.completedResourceCount < status.requiredResourceCount) {
    return { state: "incomplete", bytes, pack } as const;
  }
  throw new Error("Offline map status unavailable");
}

/** Check local availability without creating, resuming or deleting a pack. */
export async function getMapboxOfflineRegionStatus(provider: MapboxProvider, region: MapboxOfflineRegion) {
  const { name } = mapboxOfflinePackOptions(region);
  const token = requireToken(provider);
  const job = downloads.get(provider.sdk.offlineManager)?.get(name);
  if (job) return { name, state: "downloading" as const, bytes: job.progress.latest?.bytes ?? 0 };
  const { state, bytes } = await readPack(provider, name, token);
  return { name, state, bytes };
}

async function runDownload(
  provider: MapboxProvider,
  token: string,
  options: PackOptions,
  mapType: MapboxMapType,
  progress: Progress,
) {
  const { name } = options;
  const manager = provider.sdk.offlineManager;
  const existing = await readPack(provider, name, token);
  if (existing.state === "complete") return { name, bytes: existing.bytes, reused: true };

  function report(percentage: number, bytes: number, completedResourceCount?: number, requiredResourceCount?: number) {
    const details: MapboxOfflineProgress = {
      name, mapType, percentage, bytes, completedResourceCount, requiredResourceCount,
      state: "downloading", reused: false,
    };
    progress.latest = details;
    for (const listener of progress.listeners) notify(listener, details);
  }
  // RNMapbox 10.3 Android restores the base style but omits extra tilesets when
  // resuming a persisted partial pack. Recreate only incomplete terrain packs.
  const restart = existing.state === "incomplete" && !!options.tilesets && Platform.OS === "android";
  if (restart) await manager.deletePack(name);
  report(0, restart ? 0 : existing.bytes);
  try {
    // createPack resolves on registration. Only the completion event means the tiles are ready.
    return await new Promise<MapboxOfflineDownload>((resolve, reject) => {
      const onUpdate: Parameters<Manager["createPack"]>[1] = (_, update) => {
        const previous = progress.latest;
        const counts = "completedResourceCount" in update ? update : undefined;
        const bytes = ("completedResourceSize" in update ? update.completedResourceSize : undefined) ?? previous?.bytes ?? 0;
        const done = counts?.completedResourceCount ?? previous?.completedResourceCount;
        const total = counts?.requiredResourceCount ?? previous?.requiredResourceCount;
        if (update.state === "complete" && counts?.requiredResourceCount !== 0) {
          progress.latest = { name, mapType, percentage: 100, state: "complete", bytes, reused: false,
            completedResourceCount: counts?.completedResourceCount, requiredResourceCount: counts?.requiredResourceCount };
          resolve({ name, bytes, reused: false });
          return;
        }
        const percent = counts?.requiredResourceCount ? 100 * counts.completedResourceCount / counts.requiredResourceCount : update.percentage;
        const value = percent != null && Number.isFinite(percent) ? Math.floor(percent) : previous?.percentage ?? 0;
        report(Math.max(0, Math.min(99, value)), bytes, done, total);
      };
      const fail = (_: unknown, error: { message: string }) => reject(new Error(error.message));
      if (existing.state === "missing" || restart) {
        manager.createPack(options, onUpdate, fail).catch(reject);
      } else {
        manager.subscribe(name, onUpdate, fail)
          .then(() => existing.state === "incomplete" ? existing.pack.resume() : undefined)
          .catch(reject);
      }
    });
  } finally {
    manager.unsubscribe(name);
  }
}

/**
 * Download the specified region and resolve when its tiles are ready.
 * Calls with the same bounds, zoom range and style share a transfer or reuse a saved pack.
 * @param provider Native Mapbox SDK and public access token.
 * @param region Bounds and zoom range, with an optional style (default 3D Outdoors).
 * @param options Optional onProgress(percentage, details) callback, including bytes and resource counts.
 */
export async function downloadMapboxOfflineRegion(
  provider: MapboxProvider,
  region: MapboxOfflineRegion,
  { onProgress }: { onProgress?: OnProgress } = {},
): Promise<MapboxOfflineDownload> {
  const options = mapboxOfflinePackOptions(region);
  const token = requireToken(provider);
  const manager = provider.sdk.offlineManager;
  let jobs = downloads.get(manager);
  if (!jobs) {
    jobs = new Map();
    downloads.set(manager, jobs);
  }
  const mapType = region.mapType ?? MapboxMapType.Outdoors3D;
  let job = jobs.get(options.name);
  if (!job) {
    const progress: Progress = { listeners: new Set() };
    const result = runDownload(provider, token, options, mapType, progress).finally(() => jobs.delete(options.name));
    job = { progress, result };
    jobs.set(options.name, job);
  }
  const { progress } = job;
  if (onProgress) {
    progress.listeners.add(onProgress);
    if (progress.latest?.state === "downloading") notify(onProgress, progress.latest);
  }
  const result = await job.result;
  if (onProgress) notify(onProgress, { ...progress.latest, ...result, mapType, state: "complete", percentage: 100 });
  return result;
}

/** Download each distinct style in sequence. Progress gives equal weight to each style.
 * The first argument is the overall percentage. The second includes a zero-based
 * mapIndex, mapCount and the current style's own percentage and bytes.
 */
export async function downloadMapboxOfflineRegions(
  provider: MapboxProvider,
  area: MapboxOfflineArea,
  mapTypes: readonly MapboxMapType[] = [MapboxMapType.Outdoors3D],
  { onProgress }: { onProgress?: (percentage: number, details: MapboxOfflineProgress & {
    mapIndex: number; mapCount: number;
  }) => void } = {},
) {
  const results = [];
  const styles = [...new Set(mapTypes)];
  for (const [mapIndex, mapType] of styles.entries()) {
    const result = await downloadMapboxOfflineRegion(provider, { ...area, mapType }, {
      onProgress: (_, details) => onProgress?.(
        Math.floor((mapIndex * 100 + details.percentage) / styles.length),
        { ...details, mapIndex, mapCount: styles.length },
      ),
    });
    results.push({ ...result, mapType });
  }
  return results;
}

/** List only complete packs for exactly this area and zoom range, in picker order. */
export async function getDownloadedMapboxRegions(provider: MapboxProvider, area: MapboxOfflineArea) {
  const candidates = mapboxMapTypes.map(({ id: mapType }) => {
    const region = { ...area, mapType };
    return { ...region, name: mapboxOfflinePackOptions(region).name };
  });
  await provider.sdk.setAccessToken(requireToken(provider));
  const manager = provider.sdk.offlineManager;
  const packs = new Map((await manager.getPacks()).map((pack) => [pack.name, pack]));
  const saved = [];
  for (const region of candidates) {
    const pack = packs.get(region.name);
    if (!pack || downloads.get(manager)?.has(region.name)) continue;
    try {
      const { state, bytes } = await packStatus(pack);
      if (state === "complete") saved.push({ ...region, bytes });
    } catch {
      // One unreadable pack must not prevent using other verified styles.
      console.warn("Cannot verify saved map", region.name);
    }
  }
  return saved;
}
