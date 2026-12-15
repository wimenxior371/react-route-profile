import { type RefObject, useEffect, useState } from "react";
import { useRouteMapFullscreen } from "../components/RouteMap/hooks/useRouteMapFullscreen";

export function useExpoWebFullscreen(rootRef: RefObject<HTMLElement | null>) {
  const isFullscreen = useRouteMapFullscreen(rootRef);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!fallback) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("dialog[open]")) return;
      if (event.key === "Escape") setFallback(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [fallback]);

  async function toggleFullscreen() {
    if (fallback) {
      setFallback(false);
    } else if (isFullscreen) {
      await document.exitFullscreen?.();
    } else if (rootRef.current?.requestFullscreen) {
      await rootRef.current.requestFullscreen().catch(() => setFallback(true));
    } else {
      setFallback(true);
    }
  }

  return { isFullscreen: isFullscreen || fallback, fallback, toggleFullscreen };
}
