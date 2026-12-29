import { useRef, useState, type ReactNode } from "react";
import { MdLayers } from "react-icons/md";
import { useI18n } from "../../i18n";
import type { MapTypeControlProps, MapTypePickerProps } from "../../mapTypes";
import styles from "./RouteMap.module.css";

export function MapTypeControl({ options, current, select, inline, onOpen, renderPicker }: MapTypeControlProps & {
  inline?: boolean;
  onOpen?: () => void;
  renderPicker?: (props: MapTypePickerProps) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { routeMap } = useI18n();
  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }

  if (renderPicker) {
    return (
      <>
        <button type="button" ref={trigger} aria-label={routeMap.chooseMapType} aria-haspopup="dialog"
          aria-expanded={open} title={current?.label ?? routeMap.customMapType}
          onClick={() => { onOpen?.(); setOpen(true); }}>
          <MdLayers aria-hidden />
        </button>
        {open && renderPicker({
          options, current, onDismiss: dismiss,
          select(id) { select(id); dismiss(); },
        })}
      </>
    );
  }
  return (
    <label className={inline ? styles.mapTypeControl : `${styles.mapTypeControl} ${styles.floating}`}
      title={`${routeMap.chooseMapType}: ${current?.label ?? routeMap.customMapType}`}>
      <MdLayers size={24} aria-hidden />
      <select onPointerDown={onOpen} onKeyDown={(event) => { if (event.key !== "Tab" && event.key !== "Escape") onOpen?.(); }} aria-label={routeMap.chooseMapType} value={current?.id ?? ""} onChange={(event) => {
        const option = options.find(({ id }) => id === event.target.value);
        if (option) select(option.id);
      }}>
        {!current && <option disabled value="">{routeMap.customMapType}</option>}
        {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  );
}
