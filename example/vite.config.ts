import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const token = loadEnv(mode, process.cwd()).VITE_MAPBOX_ACCESS_TOKEN?.trim();
  if (token && !token.startsWith("pk.")) throw new Error("VITE_MAPBOX_ACCESS_TOKEN must be a public Mapbox token.");
  return {
    plugins: [react()],
    resolve: { dedupe: ["react", "react-dom"] },
    server: { port: 3000 },
    base: "/react-route-profile/",
  };
});
