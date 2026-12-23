import type mapboxgl from "mapbox-gl";
import { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import { nextHeading, rotationControls } from "../../mapRotation";
import styles from "./RouteMap.module.css";

export function MapRotationControl({ map, belowToolbar, automatic, setAutomatic }: {
  map: mapboxgl.Map;
  belowToolbar: boolean;
  automatic: boolean;
  setAutomatic: (enabled: boolean) => void;
}) {
  const { routeMap } = useI18n();
  const [heading, setHeading] = useState(() => map.getBearing());
  useEffect(() => {
    const update = (event: { originalEvent?: unknown }) => {
      if (event.originalEvent) setAutomatic(false);
      setHeading(map.getBearing());
    };
    map.on("rotate", update);
    return () => { map.off("rotate", update); };
  }, [map, setAutomatic]);

  return (
    <div className={styles.rotation} data-below-toolbar={belowToolbar}>
      {rotationControls.map(({ label, step, path }) => (
        <button key={label} type="button" aria-label={routeMap[label]} title={routeMap[label]}
          onClick={() => {
            setAutomatic(false);
            map.rotateTo(nextHeading(map.getBearing(), step), { duration: 200 });
          }}>
          {path ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          ) : (
            <>
              <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${-heading}deg)` }}>
                <path d="M12 1 18 13 12 11 6 13Z" fill="#fb5353" />
                <path d="M12 23 18 13 12 11 6 13Z" fill="currentColor" />
              </svg>
              N
            </>
          )}
        </button>
      ))}
      <button type="button" title={routeMap.autoHeading} aria-label={routeMap.autoHeading}
        aria-pressed={automatic} onClick={() => setAutomatic(!automatic)}>
        <span>A</span>
      </button>
    </div>
  );
}
