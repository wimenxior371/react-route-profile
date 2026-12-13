import { tutorial } from "@rrp/example-route";
import type { Ref } from "react";
import { Link } from "react-scroll";
import { version } from "../../packages/react-route-profile/package.json";
import styles from "./App.module.css";

interface ExampleHeaderProps {
  refHeader: Ref<HTMLElement>;
  headerHeight: number;
  themeKey: string;
  themeKeys: string[];
  onThemeChange: (themeKey: string) => void;
}

export const ExampleHeader = ({
  refHeader,
  headerHeight,
  themeKey,
  themeKeys,
  onThemeChange,
}: ExampleHeaderProps) => {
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
            <label className={styles.themeLabel} htmlFor="theme-select">
              Theme
            </label>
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
          </div>
        </div>
      </div>
    </header>
  );
};
