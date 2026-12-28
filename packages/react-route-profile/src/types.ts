export interface RouteConfig {
  id: string;
  name: string;
  center: { lat: number; lng: number };
  /** Center the map and select the sample at this exact distance in meters along the route. */
  profileDistance?: number;
  zoomHorizontal?: number;
  zoomVertical?: number;
  geoJson: object;
  surface?: Array<{segment: [number, number], type: SurfaceType}>;
  routes?: Array<{id: string; color: string; segment: [number, number]}>;
}

export enum SurfaceType {
  Asphalt = "asphalt",
  Compacted = "compacted",
  Concrete = "concrete",
  Natural = "natural",
  Penetrated = "penetrated",
}
