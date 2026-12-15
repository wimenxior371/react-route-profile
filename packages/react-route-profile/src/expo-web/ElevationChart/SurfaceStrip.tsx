import { usePlotArea, useXAxisScale } from "recharts";
import { clampSegment, formatSegmentLabel } from "../../profileSegments";
import { SURFACE_STRIP_HEIGHT, SURFACE_TEXTURES } from "../../surfaceTextures";
import { useI18n } from "../../i18n";
import type { RouteConfig } from "../../types";

export { SURFACE_STRIP_HEIGHT, SURFACE_TEXTURES };

type SurfaceStripProps = {
  route: RouteConfig;
  maxDistance: number;
  onSelect: (label: string) => void;
  onHover: (hovered: boolean) => void;
};

export const SurfaceStrip = ({
  route,
  maxDistance,
  onSelect,
  onHover,
}: SurfaceStripProps) => {
  const { surface: surfaceNames } = useI18n();
  const plotArea = usePlotArea();
  const scale = useXAxisScale();
  const surfaces = route.surface ?? [];
  if (!surfaces.length) {
    return null;
  }

  if (!scale || !plotArea || plotArea.width <= 0) {
    return null;
  }

  const chartLeft = plotArea.x;
  const chartWidth = plotArea.width;
  const axisY = plotArea.y + plotArea.height;
  const height = SURFACE_STRIP_HEIGHT;
  const stripY = axisY - height;

  return (
    <>
      <defs>
        {Object.entries(SURFACE_TEXTURES).map(
          ([surfaceType, { file, size }]) => {
            const patternWidth = size.width;
            const patternHeight = SURFACE_STRIP_HEIGHT;
            const imageY = patternHeight - size.height;

            return (
              <pattern
                key={`pattern-${surfaceType}`}
                id={`surface-${surfaceType}`}
                patternUnits="userSpaceOnUse"
                patternContentUnits="userSpaceOnUse"
                width={patternWidth}
                height={patternHeight}
                y={stripY}
                overflow="hidden"
              >
                <image
                  href={file}
                  x="0"
                  y={imageY}
                  width={patternWidth}
                  height={size.height}
                />
              </pattern>
            );
          }
        )}
      </defs>
      <g onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
        <rect
          x={chartLeft}
          y={stripY}
          width={chartWidth}
          height={height}
          fill="none"
        />
        {surfaces.map((surface, index) => {
          const [segStart, segEnd] = clampSegment(surface.segment, maxDistance);
          if (segEnd <= segStart) {
            return null;
          }

          const startX = scale(segStart);
          const endX = scale(segEnd);
          if (startX == null || endX == null) return null;
          const x = Math.min(startX, endX);
          const width = Math.max(0, Math.abs(endX - startX));
          if (width <= 0) {
            return null;
          }

          const label = surfaceNames[surface.type] + " " + formatSegmentLabel(surface.segment);

          return (
            <rect
              key={`${surface.type}-${index}`}
              x={x}
              y={stripY}
              width={width}
              height={height}
              fill={`url(#surface-${surface.type})`}
              data-rrp-surface=""
              role="button"
              tabIndex={0}
              aria-label={label}
              style={{ cursor: "pointer" }}
              onClick={(event) => {
                event.stopPropagation();
                onSelect(label);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onSelect(label);
                }
              }}
            />
          );
        })}
      </g>
    </>
  );
};
