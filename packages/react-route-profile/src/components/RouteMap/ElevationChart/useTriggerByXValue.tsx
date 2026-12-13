import { getNearestSampleIndex } from "./utils";
import { useCallback, useMemo, useState } from "react";

export function useTriggerByXValue<
  T extends { distance: number; elevation: number }
>(data: T[]) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const activePoint = useMemo(
    () => (activeIndex != null ? data[activeIndex] : null),
    [activeIndex, data]
  );

  const clearActiveIndex = useCallback(() => {
    setActiveIndex(null);
  }, []);

  const triggerByXValue = useCallback(
    (distance: number) => {
      setActiveIndex(getNearestSampleIndex(data, distance));
    },
    [data]
  );

  return {
    activeIndex,
    activePoint,
    triggerByXValue,
    clearActiveIndex,
  };
}
