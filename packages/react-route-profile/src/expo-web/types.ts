import type { CSSProperties, ReactNode } from "react";
import type { Provider } from "../components/RouteMap/types";
import type { MapTypePickerProps, MapTypeProps } from "../mapTypes";
import type { RouteMapLang } from "../i18n";
import type { PartialTheme } from "../theme";
import type { RouteConfig } from "../types";

export interface RoutePickerProps {
  routes: readonly RouteConfig[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string) => void;
  onDismiss: () => void;
}

export type { MapTypePickerProps } from "../mapTypes";

interface RouteMapOptions<P extends Provider> extends MapTypeProps<P> {
  apiKey?: string;
  height?: number | string;
  /** Space for a floating navigation bar. The map still fills the entire viewport. */
  profileBottomInset?: number;
  /** Keep the built-in layers button and render an app-owned style dialog. */
  renderMapTypePicker?: (props: MapTypePickerProps) => ReactNode;
  /** Replace the entire layers control, including its trigger. */
  renderMapTypeControl?: (pause: () => void) => ReactNode;
  onProfileFullscreenChange?: (fullscreen: boolean) => void;
  className?: string;
  style?: CSSProperties;
  theme?: PartialTheme;
  colorScheme?: "light" | "dark";
  lang?: RouteMapLang;
  userLocation?: { latitude: number; longitude: number } | null;
}

export type RouteMapProps<P extends Provider = Provider> = RouteMapOptions<P> & (
  | { route: RouteConfig; routes?: never; renderRoutePicker?: never }
  | { route?: never; routes: readonly RouteConfig[]; renderRoutePicker?: (props: RoutePickerProps) => ReactNode }
);
