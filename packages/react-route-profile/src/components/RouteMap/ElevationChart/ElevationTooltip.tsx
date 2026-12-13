import { getProfileDetails } from "../../../profileDetails";
import { useI18n } from "../../../i18n";
import type { TooltipContentProps } from "recharts";
import { useTheme } from "../../../theme-provider";
import { SURFACE_TEXTURES } from "../../../surfaceTextures";
import type { RouteConfig } from "../../../types";
import type { ElevationPoint } from "./types";

interface ElevationTooltipProps extends Partial<TooltipContentProps<number, string>> {
  accent: string;
  primary: string;
  markers: Array<{ distance: number; name?: string }>;
  surfaces?: RouteConfig["surface"];
  routes?: RouteConfig["routes"];
}

export const ElevationTooltip = ({
  active,
  payload,
  label,
  accent,
  primary,
  markers,
  surfaces,
  routes,
}: ElevationTooltipProps) => {
  const { tooltip } = useTheme();
  const messages = useI18n();

  if (!active || !payload?.length) return null;

  const point = payload[0]?.payload as Partial<ElevationPoint> | undefined;
  const distance = point?.distance ?? label;
  if (typeof distance !== "number" || !Number.isFinite(distance)) return null;

  const details = getProfileDetails(
    { distance, elevation: point?.elevation ?? 0 },
    { surface: surfaces, routes },
    markers,
    messages,
  );
  const { surface, segment, waypoint } = details;
  const surfaceTexture = surface && SURFACE_TEXTURES[surface.type];

  return (
    <div
      style={{
        background: tooltip.background,
        border: "none",
        color: tooltip.textColor,
        padding: "4px 6px",
        borderRadius: tooltip.borderRadius,
        fontSize: 13,
        lineHeight: 1.2,
      }}
    >
      <div style={{ fontWeight: 600, color: primary }}>
        {details.distance}
      </div>
      <div>
        {details.elevationLabel}: <strong>{details.elevation}</strong>
      </div>
      {surface?.type ? (
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <svg
            width="20"
            height="14"
            aria-hidden="true"
            style={{ display: "block" }}
          >
            {surfaceTexture ? (
              <image
                href={surfaceTexture.file}
                x="0"
                y="0"
                width="20"
                height="14"
                preserveAspectRatio="xMidYMid slice"
              />
            ) : (
              <rect width="20" height="14" fill={tooltip.textColor} />
            )}
          </svg>
          <span>{surface.name}</span>
          <span>{surface.range}</span>
        </div>
      ) : null}
      {segment ? (
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <svg
            width="20"
            height="14"
            aria-hidden="true"
            style={{ display: "block" }}
          >
            <rect width="20" height="14" fill={segment.color} />
          </svg>
          <span>{segment.id}</span>
          <span>{segment.range}</span>
        </div>
      ) : null}
      {waypoint ? (
        <div style={{ color: accent, fontWeight: 600 }}>{waypoint}</div>
      ) : null}
    </div>
  );
};
