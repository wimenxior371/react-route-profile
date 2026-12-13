import { markerBodyPath, markerCenterPath } from "./markerPaths";

export function buildMarkerIcon(outer: string, inner: string) {
  const svg = '<svg stroke="currentColor" fill="' + outer +
    '" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true" height="200px" width="200px" xmlns="http://www.w3.org/2000/svg">' +
    '<path stroke-linecap="round" stroke-linejoin="round" d="' + markerBodyPath + '"></path>' +
    '<path fill="' + inner + '" stroke-linecap="round" stroke-linejoin="round" d="' + markerCenterPath + '"></path></svg>';
  return "data:image/svg+xml," + encodeURIComponent(svg).replace(/'/g, "%27");
}
