import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchElevation } from "../packages/react-route-profile/bin/fetch-elevation.js";

let directory: string;
let file: string;
const response = (points: object[]) => Response.json({ status: "OK", results: points });
const coords = [[20, 48], [20, 49]];
const collection = (coordinates: unknown = coords, properties?: object) => ({
  type: "FeatureCollection", features: [null, { geometry: { type: "LineString", coordinates }, properties }],
});

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "route-profile-cli-"));
  file = join(directory, "route.json");
  await Bun.write(file, JSON.stringify(collection()));
});

afterEach(async () => {
  await rm(directory, { recursive: true });
});

describe("fetch-elevation", () => {
  test("validates the input and the API key before making a request", async () => {
    await expect(fetchElevation([])).rejects.toThrow("Missing --in");
    await expect(fetchElevation(["--in", file], { env: {} })).rejects.toThrow("Missing API key");
  });

  test.each([
    [{}, "GeoJSON must be a FeatureCollection"],
    [{ type: "FeatureCollection" }, "must have a features array"],
    [{ type: "FeatureCollection", features: [] }, "has no features"],
    [{ type: "FeatureCollection", features: [{ geometry: { type: "Point", coordinates: [0, 0] } }] }, "No LineString"],
    [collection([[20, 48], ["x", 49]]), "at least two valid coordinates"],
  ])("rejects invalid GeoJSON %#", async (value, message) => {
    await Bun.write(file, JSON.stringify(value));
    await expect(fetchElevation(["--in", file, "--key", "stub"], { log() {} })).rejects.toThrow(message);
  });

  test("writes samples to a new file and retains existing feature properties", async () => {
    const output = join(directory, "elevation.json");
    await Bun.write(file, JSON.stringify(collection(coords, { name: "Existing route" })));
    const before = await Bun.file(file).text();
    const logs: string[] = [];
    await fetchElevation(["--ignored", "option", "--in", file, "--out", output, "--samples", "42", "--key", "stub"], {
      log: (message: string) => logs.push(message),
      async request(raw: string) {
        const url = new URL(raw);
        expect(url.searchParams.get("path")).toBe("48,20|49,20");
        expect(url.searchParams.get("samples")).toBe("42");
        expect(url.searchParams.get("key")).toBe("stub");
        return response([
          { elevation: 450, location: { lat: 48, lng: 20 } },
          { elevation: 500 },
          { elevation: 810, location: { lat: 49, lng: 20 } },
        ]);
      },
    });
    const { properties } = (await Bun.file(output).json()).features[1];
    expect(await Bun.file(file).text()).toBe(before);
    expect(properties.name).toBe("Existing route");
    expect(properties.elevationProfile).toEqual({
      samples: 42, source: "google-elevation", points: [
        { lat: 48, lng: 20, distance: 0, elevation: 450 },
        { lat: 49, lng: 20, distance: 111195, elevation: 810 },
      ],
    });
    expect(logs.join("\n")).toContain("Elevation range 450m – 810m");
  });

  test("fits long paths to the Elevation API limit and preserves endpoints", async () => {
    const coordinates = Array.from({ length: 501 }, (_, index) => [20, 48 + index / 1000]);
    await Bun.write(file, JSON.stringify(collection(coordinates)));
    const logs: string[] = [];
    await fetchElevation(["--input", file], {
      env: { GOOGLE_MAPS_API_KEY: "stub" },
      log: (message: string) => logs.push(message),
      async request(raw: string) {
        const url = new URL(raw);
        const locations = url.searchParams.get("path")!.split("|");
        expect(locations.length).toBeLessThanOrEqual(250);
        expect(locations[0]).toBe("48,20");
        expect(locations.at(-1)).toBe("48.5,20");
        return response([{ elevation: 400, location: { lat: 48, lng: 20 } }]);
      },
    });
    expect(logs[0]).toContain("Downsampled path");
    expect((await Bun.file(file).json()).features[1].properties.elevationProfile.samples).toBe(128);
  });

  test.each([
    [() => Response.json({ status: "OVER_QUERY_LIMIT" }, { status: 429 }), "OVER_QUERY_LIMIT"],
    [() => new Response("bad gateway", { status: 502, statusText: "Bad Gateway" }), "502 Bad Gateway"],
    [() => Response.json({ status: "ZERO_RESULTS" }), "ZERO_RESULTS"],
    [() => new Response("invalid json"), "Unknown error"],
  ])("keeps the input file intact on API failure %#", async (request, message) => {
    const before = await Bun.file(file).text();
    await expect(fetchElevation(["--in", file, "--key", "stub"], { request, log() {} })).rejects.toThrow(message);
    expect(await Bun.file(file).text()).toBe(before);
  });

  test("returns an actionable error from the installed CLI entry point", async () => {
    const cli = new URL("../packages/react-route-profile/bin/fetch-elevation.js", import.meta.url).pathname;
    const process = Bun.spawn([Bun.which("bun")!, cli], { stderr: "pipe" });
    const error = await new Response(process.stderr).text();
    expect(await process.exited).toBe(1);
    expect(error.trim()).toBe("Missing --in <path/to/geojson>");
  });
});
