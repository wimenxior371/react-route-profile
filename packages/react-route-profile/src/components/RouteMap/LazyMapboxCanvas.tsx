import { lazy, Suspense, type ComponentProps } from "react";
import Loader from "../Loader";

// Keep terrain, texture and camera code out of the Google-only startup path.
const Canvas = lazy(async () => ({ default: (await import("./MapboxCanvas")).MapboxCanvas }));

export function MapboxCanvas(props: ComponentProps<typeof Canvas>) {
  return (
    <Suspense fallback={<Loader height={props.height} />}>
      <Canvas {...props} />
    </Suspense>
  );
}
