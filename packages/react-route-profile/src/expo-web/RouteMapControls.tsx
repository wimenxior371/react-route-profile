import { useEffect, useRef, type PropsWithChildren, type ReactNode } from "react";
import { MdExpandMore, MdFullscreen, MdMyLocation } from "react-icons/md";
import { useI18n } from "../i18n";
import styles from "./RouteMap.module.css";
import type { RouteMapProps, RoutePickerProps } from "./types";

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

  return (
    <div className={styles.rrpMapControls}>
      {onCenter && (
        <button type="button" aria-label={routeMap.centerOnLocation} onClick={onCenter}>
          <MdMyLocation aria-hidden />
        </button>
      )}
      {picker && (
        <button type="button" className={styles.rrpRouteSelect} aria-label={routeMap.chooseRoute}
          aria-haspopup="dialog" aria-expanded={pickerOpen} onClick={onOpenPicker}>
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
      {picker && pickerOpen && <RouteMapPicker {...picker} />}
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

export function RoutePickerDialog({ children, label, onDismiss, colorScheme }: PropsWithChildren<{
  label: string;
  onDismiss: () => void;
  colorScheme?: RouteMapProps["colorScheme"];
}>) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    modal?.querySelector('[data-rrp-default-option][aria-checked="true"]')?.scrollIntoView({ block: "center" });
    return () => { modal?.close(); };
  }, []);

  return (
    <dialog ref={dialog} className={styles.rrpRouteDialog} aria-label={label} data-color-scheme={colorScheme}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}>
      {children}
    </dialog>
  );
}

function RouteMapPicker({ render, ...picker }: RoutePickerProps & {
  render?: (props: RoutePickerProps) => ReactNode;
}) {
  const { routeMap } = useI18n();

  return (
    <RoutePickerDialog label={routeMap.chooseRoute} onDismiss={picker.onDismiss}>
      {render ? render(picker) : (
        <div className={styles.rrpDefaultRoutePicker}>
          <div className={styles.rrpRouteDialogHeader}>
            <strong>{routeMap.chooseRoute}</strong>
            <RouteCloseButton label={routeMap.closeRoutePicker} onClose={picker.onDismiss} />
          </div>
          <div role="radiogroup" aria-label={routeMap.chooseRoute} className={styles.rrpRouteOptions}>
            {picker.routes.map(({ id, name }) => (
              <button type="button" role="radio" aria-checked={id === picker.selectedRouteId}
                data-rrp-default-option="" key={id} onClick={() => picker.onSelectRoute(id)}>{name}</button>
            ))}
          </div>
        </div>
      )}
    </RoutePickerDialog>
  );
}
