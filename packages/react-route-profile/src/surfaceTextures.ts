import asphalt from "./assets/surface/surface_asphalt.png";
import compacted from "./assets/surface/surface_compacted.png";
import concrete from "./assets/surface/surface_concrete.png";
import natural from "./assets/surface/surface_natural.png";
import penetrated from "./assets/surface/surface_penetrated.png";
import { SurfaceType } from "./types";

export const SURFACE_STRIP_HEIGHT = 16;
export const ROUTE_STRIP_HEIGHT = 16;

export const SURFACE_TEXTURES = {
  [SurfaceType.Asphalt]: { file: asphalt, size: { width: 30, height: 22 } },
  [SurfaceType.Compacted]: { file: compacted, size: { width: 375, height: 16 } },
  [SurfaceType.Concrete]: { file: concrete, size: { width: 30, height: 22 } },
  [SurfaceType.Natural]: { file: natural, size: { width: 30, height: 22 } },
  [SurfaceType.Penetrated]: { file: penetrated, size: { width: 30, height: 22 } },
};
