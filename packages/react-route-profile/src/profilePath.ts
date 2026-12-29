export type RouteCoordinate = {
  latitude: number;
  longitude: number;
};

export type RoutePosition = {
  distance: number;
  coordinate: RouteCoordinate;
};

const toRadians = Math.PI / 180;
const METERS_PER_DEGREE = 6_371_000 * toRadians;
const LOOK_AHEAD_METERS = 1500;
const TURN_HEADING_SPAN_METERS = 50;
const TURN_HEADING_GAP_METERS = 25;
const TURN_FADE_COS = Math.cos(15 * toRadians);
const TURN_RECENTER_COS = Math.cos(30 * toRadians);
const mercatorY = (latitude: number) =>
  Math.asinh(Math.tan(Math.max(-85.051129, Math.min(85.051129, latitude)) * toRadians)) / toRadians;
const latitudeAtMercatorY = (y: number) => Math.atan(Math.sinh(y * toRadians)) / toRadians;
export const deltaLongitude = (from: number, to: number) => {
  const delta = to - from;
  return delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta;
};
const clampFraction = (value: number) => Math.max(0, Math.min(1, value));

export function distanceBetweenCoordinates(first: RouteCoordinate, second: RouteCoordinate): number {
  const latitude = (first.latitude + second.latitude) / 2 * toRadians;
  return METERS_PER_DEGREE * Math.hypot(
    second.latitude - first.latitude,
    deltaLongitude(first.longitude, second.longitude) * Math.cos(latitude),
  );
}

export function createProfilePath(lines: readonly (readonly RouteCoordinate[])[]) {
  let total = 0;
  const segments = lines.flatMap((line) => line.slice(1).flatMap((end, index) => {
    const start = line[index];
    const y = mercatorY(start.latitude);
    const dx = deltaLongitude(start.longitude, end.longitude);
    const dy = mercatorY(end.latitude) - y;
    const length = Math.hypot(dx, dy);
    if (!length) return [];

    const segment = { start, end, y, dx, dy, length, distance: total };
    total += length;
    return [segment];
  }));

  if (!segments.length) return undefined;

  function interpolate(segment: typeof segments[number], fraction: number): RouteCoordinate {
    if (fraction === 0) return segment.start;
    if (fraction === 1) return segment.end;
    const longitude = segment.start.longitude + segment.dx * fraction;
    return {
      latitude: latitudeAtMercatorY(segment.y + segment.dy * fraction),
      longitude: deltaLongitude(0, longitude),
    };
  }

  function at(distance: number): RoutePosition {
    let low = 0;
    let high = segments.length - 1;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const segment = segments[mid];
      if (distance > segment.distance + segment.length) low = mid + 1;
      else high = mid;
    }
    const segment = segments[low];
    return {
      distance,
      coordinate: interpolate(segment, clampFraction((distance - segment.distance) / segment.length)),
    };
  }

  function toleranceFactor(distance: number, metersPerProjectedDegree: number) {
    const inner = TURN_HEADING_GAP_METERS / metersPerProjectedDegree;
    const outer = (TURN_HEADING_GAP_METERS + TURN_HEADING_SPAN_METERS) / metersPerProjectedDegree;
    if (distance < outer || distance + outer > total) return 1;

    // Compare stretches on both sides of the point, leaving out the immediate bend.
    const before = at(distance - outer).coordinate;
    const incoming = at(distance - inner).coordinate;
    const outgoing = at(distance + inner).coordinate;
    const after = at(distance + outer).coordinate;
    const incomingX = deltaLongitude(before.longitude, incoming.longitude);
    const incomingY = mercatorY(incoming.latitude) - mercatorY(before.latitude);
    const outgoingX = deltaLongitude(outgoing.longitude, after.longitude);
    const outgoingY = mercatorY(after.latitude) - mercatorY(outgoing.latitude);
    const lengths = Math.hypot(incomingX, incomingY) * Math.hypot(outgoingX, outgoingY);
    if (!lengths) return 0;

    const cosine = (incomingX * outgoingX + incomingY * outgoingY) / lengths;
    return clampFraction((cosine - TURN_RECENTER_COS) / (TURN_FADE_COS - TURN_RECENTER_COS));
  }

  return {
    total,
    nearest(coordinate: RouteCoordinate, routeFraction: number, maxDeviation = 1): RoutePosition {
      const y = mercatorY(coordinate.latitude);
      const preferredDistance = clampFraction(routeFraction) * total;
      let nearest = segments[0];
      let nearestFraction = 0;
      let error = Infinity;
      let hintError = Infinity;

      for (const segment of segments) {
        // A loop can pass the same junction twice. Search near the selected visit.
        if (segment.distance > preferredDistance + total * maxDeviation) break;
        if (segment.distance + segment.length < preferredDistance - total * maxDeviation) continue;
        const x = deltaLongitude(segment.start.longitude, coordinate.longitude);
        const offsetY = y - segment.y;
        const fraction = clampFraction((x * segment.dx + offsetY * segment.dy) / (segment.dx ** 2 + segment.dy ** 2));
        const candidateError = (x - segment.dx * fraction) ** 2 + (offsetY - segment.dy * fraction) ** 2;
        const candidateHintError = Math.abs(segment.distance + fraction * segment.length - preferredDistance);
        if (candidateError < error - 1e-12 ||
          (Math.abs(candidateError - error) <= 1e-12 && candidateHintError < hintError)) {
          nearest = segment;
          nearestFraction = fraction;
          error = candidateError;
          hintError = candidateHintError;
        }
      }

      return {
        distance: nearest.distance + nearest.length * nearestFraction,
        coordinate: interpolate(nearest, nearestFraction),
      };
    },

    at,
    atFraction: (fraction: number) => at(clampFraction(fraction) * total),

    /** Forward bearing over roughly 1.5 km of route, using the local Mercator scale. */
    headingAhead(distance = 0): number {
      const latitude = at(distance).coordinate.latitude;
      const scale = METERS_PER_DEGREE * Math.cos(latitude * toRadians);
      // At the finish, keep the last approach instead of pointing back along the route.
      const start = Math.max(0, Math.min(distance, total - 50 / scale));
      const from = at(start).coordinate;
      let span = Math.min(total - start, LOOK_AHEAD_METERS / scale);
      // A loop may end almost on its start. Shorten the window to find a useful direction.
      for (let attempt = 0; attempt < 12; attempt++) {
        const to = at(start + span).coordinate;
        const east = deltaLongitude(from.longitude, to.longitude);
        const north = mercatorY(to.latitude) - mercatorY(from.latitude);
        if (Math.hypot(east, north) > span * 0.05 || span * scale < 1) {
          return (Math.atan2(east, north) / toRadians + 360) % 360;
        }
        span /= 2;
      }
      return 0;
    },

    cameraCenter(position: RoutePosition, previousCenter: RouteCoordinate, toleranceMeters: number): RouteCoordinate {
      const { coordinate, distance } = position;
      const metersPerProjectedDegree = METERS_PER_DEGREE * Math.cos(coordinate.latitude * toRadians);
      const window = toleranceMeters / metersPerProjectedDegree;
      const tolerance = window * toleranceFactor(distance, metersPerProjectedDegree);
      if (!tolerance) return coordinate;

      // Keep the direction window wide even as the allowed sideways offset shrinks.
      const before = at(Math.max(0, distance - window)).coordinate;
      const after = at(Math.min(total, distance + window)).coordinate;
      const dx = deltaLongitude(before.longitude, after.longitude);
      const dy = mercatorY(after.latitude) - mercatorY(before.latitude);
      const length = Math.hypot(dx, dy);
      if (!length) return coordinate;

      const normalX = -dy / length;
      const normalY = dx / length;
      const y = mercatorY(coordinate.latitude);
      const lateral = deltaLongitude(coordinate.longitude, previousCenter.longitude) * normalX
        + (mercatorY(previousCenter.latitude) - y) * normalY;
      const offset = Math.max(-tolerance, Math.min(tolerance, lateral));
      if (!offset) return coordinate;

      return {
        latitude: latitudeAtMercatorY(y + normalY * offset),
        longitude: deltaLongitude(0, coordinate.longitude + normalX * offset),
      };
    },
  };
}
