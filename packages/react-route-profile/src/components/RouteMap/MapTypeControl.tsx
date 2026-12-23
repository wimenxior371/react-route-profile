import { MdLayers } from "react-icons/md";
import { useI18n } from "../../i18n";
import type { MapTypeControlProps } from "../../mapTypes";
import styles from "./RouteMap.module.css";

export function MapTypeControl({ options, current, select, inline }: MapTypeControlProps & { inline?: boolean }) {
  const { routeMap } = useI18n();
  return (
    <label className={inline ? styles.mapTypeControl : `${styles.mapTypeControl} ${styles.floating}`}
      title={`${routeMap.chooseMapType}: ${current?.label ?? routeMap.customMapType}`}>
      <MdLayers size={24} aria-hidden />
      <select aria-label={routeMap.chooseMapType} value={current?.id ?? ""} onChange={(event) => {
        const option = options.find(({ id }) => id === event.target.value);
        if (option) select(option.id);
      }}>
        {!current && <option disabled value="">{routeMap.customMapType}</option>}
        {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  );
}
