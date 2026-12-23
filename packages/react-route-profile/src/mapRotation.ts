// Both Mapbox SDKs measure the camera heading clockwise from north.
export const rotationControls = [
  { label: "rotateLeft", step: -30, path: "M3 4v6h6M3.5 10a9 9 0 1 1 1.3 7" },
  { label: "resetNorth", step: 0, path: null },
  { label: "rotateRight", step: 30, path: "M21 4v6h-6M20.5 10a9 9 0 1 0-1.3 7" },
] as const;

export function nextHeading(heading: number, step: number) {
  return step === 0 ? 0 : (heading + step + 360) % 360;
}
