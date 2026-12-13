type Segment = [number, number];

export function clampSegment([start, end]: Segment, maxDistance: number): Segment {
  return [
    Math.max(0, Math.min(start, end, maxDistance)),
    Math.max(0, Math.min(Math.max(start, end), maxDistance)),
  ];
}

export function getSegmentAtDistance<T extends { segment: Segment }>(
  entries: T[] | undefined,
  distance: number
): T | undefined {
  return entries?.find(({ segment: [start, end] }) =>
    distance >= Math.min(start, end) && distance <= Math.max(start, end)
  );
}

export function formatSegmentLabel([start, end]: Segment): string {
  const km = (distance: number) => (distance / 1000).toFixed(1).replace(/\.0$/, "");
  return "(" + km(Math.min(start, end)) + " km - " + km(Math.max(start, end)) + " km)";
}

export function getMarkerAtDistance<T extends { distance: number }>(
  markers: readonly T[],
  distance: number
): T | undefined {
  return markers.find((marker) => Math.abs(marker.distance - distance) <= 300);
}
