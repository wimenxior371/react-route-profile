import { useI18n } from "../../i18n";
import { playbackButtons } from "../../useRoutePlayback";
import { useHover } from "./HoverContext";
import styles from "./RouteMap.module.css";

export function PlaybackControls() {
  const { routeMap } = useI18n();
  const { playback } = useHover();
  if (!playback.available) return null;
  return (
    <div className={styles.playback}>
      {playbackButtons(playback, routeMap).map(({ label, icon, primary, action }, index) => (
        <button key={index} type="button" title={label} onClick={action} disabled={!action}
          aria-label={icon ? label : label + " " + playback.speed + "×"}>
          {icon ? (
            <svg className={primary ? styles.play : undefined} viewBox="0 0 24 24" aria-hidden>
              <path d={icon} />
            </svg>
          ) : <span>{playback.speed}×</span>}
        </button>
      ))}
    </div>
  );
}
