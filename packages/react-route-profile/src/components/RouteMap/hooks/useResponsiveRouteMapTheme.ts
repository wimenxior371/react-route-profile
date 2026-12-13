import { useMemo } from "react";
import { getResponsiveRouteMapTheme } from "../../../responsiveTheme";

export const useResponsiveRouteMapTheme = ({
  isHorizontal, theme, width, height,
}: Parameters<typeof getResponsiveRouteMapTheme>[0]) =>
  useMemo(() => getResponsiveRouteMapTheme({ isHorizontal, theme, width, height }),
    [height, isHorizontal, theme, width]);
