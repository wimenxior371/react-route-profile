import { copyFile } from "node:fs/promises";
import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "map-types": "src/mapPresets.ts",
    "native-offline": "src/native/offline.ts",
    "expo-web": "src/expo-web/index.ts",
    native: "src/native/index.tsx",
    "native-import-error": "src/native-import-error.ts",
  },
  format: ["esm", "cjs"],
  // tsup 8 supplies baseUrl when rolling up declarations.
  dts: { compilerOptions: { ignoreDeprecations: "6.0" } },
  onSuccess: async () => {
    await copyFile("src/components/RouteMap/index.css", "dist/index.css");
  },
  sourcemap: true,
  minify: true,
  treeshake: true,
  clean: true,
  splitting: true,
  external: ["react", "react-dom", "react-native", "react-native-maps", "react-native-safe-area-context", "react-native-svg"],
  loader: {
    ".css": "copy",
    ".svg": "text",
    ".png": "dataurl",
  },
});
