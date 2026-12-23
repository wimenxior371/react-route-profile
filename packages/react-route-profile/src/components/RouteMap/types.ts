import type { CSSProperties } from "react";
import type { RouteMapLang } from "../../i18n";
import type { PartialTheme } from "../../theme";
import type { MapTypeProps } from "../../mapTypes";
import type { RouteConfig } from "../../types";

export type Provider = "google" | import("./MapboxCanvas").MapboxProvider;

export interface RouteMapProps<P extends Provider = Provider> extends MapTypeProps<P> {
  apiKey?: string;
  route: RouteConfig;
  height?: number | string;
  className?: string;
  style?: CSSProperties;
  theme?: PartialTheme;
  lang?: RouteMapLang;
}
