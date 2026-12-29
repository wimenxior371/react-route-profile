import { tutorial } from "@rrp/example-route";
import { RouteLineStyle, googleMapTypes, mapboxMapTypes, type WebMapType as MapType } from "react-route-profile/map-types";
import type { Ref } from "react";
import { Link } from "react-scroll";
import { version } from "../../packages/react-route-profile/package.json";
import styles from "./App.module.css";

interface ExampleHeaderProps {
  refHeader: Ref<HTMLElement>;
  headerHeight: number;
  providers: readonly { id: string; label: string }[];
  useMapbox: boolean;
  onProviderChange: (useMapbox: boolean) => void;
  mapStyle: MapType;
  routeLineStyle: RouteLineStyle;
  onLineStyleChange: (style: RouteLineStyle) => void;
  onStyleChange: (id: MapType) => void;
  themeKey: string;
  themeKeys: string[];
  onThemeChange: (themeKey: string) => void;
}

export const ExampleHeader = ({
  refHeader,
  headerHeight,
  providers,
  useMapbox,
  onProviderChange,
  mapStyle,
  routeLineStyle,
  onLineStyleChange,
  onStyleChange,
  themeKey,
  themeKeys,
  onThemeChange,
}: ExampleHeaderProps) => {
  const options = useMapbox ? mapboxMapTypes : googleMapTypes;
  return (
    <header ref={refHeader} className={styles.header}>
      <div>
        <h1 className={styles.title}>
          react-route-profile <span className={styles.version}>{version}</span>
        </h1>
        <h2 className={styles.subtitle}>{tutorial.subtitle}</h2>
        <div className={styles.actions}>
          <div className={styles.scrollDown}>
            <Link to="usage" smooth duration={1000} offset={-headerHeight}>
              Scroll down for Usage
            </Link>
          </div>

          <div className={styles.themeSwitcher}>
            {providers.length === 2 ? (
              <label className={styles.themeLabel}>
                Map
                <select id="provider-select" aria-label="Map provider" className={styles.themeSelect}
                  value={useMapbox ? "mapbox" : "google"} onChange={(event) => onProviderChange(event.target.value === "mapbox")}>
                  {providers.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            ) : providers.length === 1 && <span className={styles.themeLabel}>{providers[0].label}</span>}
            {!!providers.length && (
              <label className={styles.themeLabel}>
                Style
                <select id="style-select" aria-label="Map style" className={styles.themeSelect}
                  value={mapStyle} onChange={(event) => onStyleChange(options[event.target.selectedIndex].id)}>
                  {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            )}
            {!!providers.length && (
              <label className={styles.themeLabel}>
                Route line
                <select aria-label="Route line" className={styles.themeSelect} value={routeLineStyle}
                  onChange={(event) => onLineStyleChange(event.target.value as RouteLineStyle)}>
                  <option value={RouteLineStyle.Solid}>Solid</option>
                  <option value={RouteLineStyle.Textured}>Textured</option>
                </select>
              </label>
            )}
            <label className={styles.themeLabel}>
              Theme
              <select
                id="theme-select"
                className={styles.themeSelect}
                value={themeKey}
                onChange={(e) => onThemeChange(e.target.value)}
              >
                {themeKeys.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>
    </header>
  );
};
