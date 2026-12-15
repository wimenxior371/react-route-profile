import type { CSSProperties, ReactNode } from "react";
import type { RouteMapLang } from "../i18n";
import type { PartialTheme } from "../theme";
import type { RouteConfig } from "../types";

export interface RoutePickerProps {
  routes: readonly RouteConfig[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string) => void;
  onDismiss: () => void;
}

interface RouteMapOptions {
  apiKey: string;
  height?: number | string;
  profileBottomInset?: number;
  onProfileFullscreenChange?: (fullscreen: boolean) => void;
  className?: string;
  style?: CSSProperties;
  theme?: PartialTheme;
  colorScheme?: "light" | "dark";
  lang?: RouteMapLang;
  userLocation?: { latitude: number; longitude: number } | null;
}

export type RouteMapProps = RouteMapOptions & (
  | { route: RouteConfig; routes?: never; renderRoutePicker?: never }
  | { route?: never; routes: readonly RouteConfig[]; renderRoutePicker?: (props: RoutePickerProps) => ReactNode }
);
