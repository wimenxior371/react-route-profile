import { useEffect, useRef, type ReactNode } from "react";
import { MdExpandMore, MdFullscreen, MdMyLocation } from "react-icons/md";
import { useI18n } from "../i18n";
import styles from "./RouteMap.module.css";
import type { RoutePickerProps } from "./types";

export function RouteMapControls({
  routeName, mapTypeControl, picker, pickerOpen, onOpenPicker, onCenter, fullscreen, onToggleFullscreen,
}: {
  routeName: string;
  mapTypeControl?: ReactNode;
  picker?: RoutePickerProps & { render?: (props: RoutePickerProps) => ReactNode };
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onCenter?: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const { routeMap } = useI18n();
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div className={styles.rrpMapControls}>
      {onCenter && (
        <button type="button" aria-label={routeMap.centerOnLocation} onClick={onCenter}>
          <MdMyLocation aria-hidden />
        </button>
      )}
      {picker && (
        <button type="button" className={styles.rrpRouteSelect} aria-label={routeMap.chooseRoute}
          ref={trigger} aria-expanded={pickerOpen} onClick={onOpenPicker}>
          <span>{routeName}</span><MdExpandMore aria-hidden />
        </button>
      )}
      {mapTypeControl}
      {fullscreen ? (
        <RouteCloseButton label={routeMap.exitFullscreen} onClose={onToggleFullscreen} />
      ) : (
        <button type="button" aria-label={routeMap.enterFullscreen} onClick={onToggleFullscreen}>
          <MdFullscreen aria-hidden />
        </button>
      )}
      {picker && pickerOpen && (picker.render ? picker.render(picker) : (
        <RouteList {...picker} onDismiss={() => { picker.onDismiss(); trigger.current?.focus(); }} />
      ))}
    </div>
  );
}

export function RouteCloseButton({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button type="button" className={styles.rrpCloseButton} aria-label={label} title={label} onClick={onClose}>
      <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" fill="none">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
    </button>
  );
}

function RouteList({ routes, selectedRouteId, onSelectRoute, onDismiss }: RoutePickerProps) {
  const { routeMap } = useI18n();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const selected = list.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div className={styles.rrpDefaultRoutePicker} ref={list}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onDismiss(); } }}>
      <div className={styles.rrpRouteHeader}>
        <strong>{routeMap.chooseRoute}</strong>
        <RouteCloseButton label={routeMap.closeRoutePicker} onClose={onDismiss} />
      </div>
      <div role="radiogroup" aria-label={routeMap.chooseRoute} className={styles.rrpRouteOptions}>
        {routes.map(({ id, name }) => (
          <button type="button" role="radio" aria-checked={id === selectedRouteId} key={id}
            onClick={() => onSelectRoute(id)}>{name}</button>
        ))}
      </div>
    </div>
  );
}
