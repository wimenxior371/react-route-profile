import { availableProviders } from "@rrp/example-route";
import { useMemo, useState } from "react";
import ReactDOM from "react-dom/client";
import { GoogleMapType, MapboxMapType, RouteLineStyle, type MapType, useMapHeader } from "react-route-profile";
import { Element } from "react-scroll";
import type { MapboxProvider, PartialTheme } from "react-route-profile";
import { ExampleHeader } from "./ExampleHeader";
import { ExampleMap } from "./ExampleMap";
import { Usage } from "./Usage";

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? "";

const mapbox: MapboxProvider = {
  type: "mapbox",
  accessToken: import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() ?? "",
  fitRoute: true,
  load: async () => {
    const [gl] = await Promise.all([import("mapbox-gl"), import("mapbox-gl/dist/mapbox-gl.css")]);
    return gl;
  },
};

const providers = availableProviders(!!mapbox.accessToken, !!apiKey);

const themes: Record<string, PartialTheme> = {
  default: {
    colors: {
      primary: "rgba(14, 165, 233, 1)",
      primaryMuted: "rgba(14, 165, 233, 0.7)",
      accent: "rgba(132, 204, 22, 1)",
      surface: "rgba(248, 250, 252, 1)",
    },
  },
  neon: {
    colors: {
      primary: "rgba(59, 130, 246, 1)",
      primaryMuted: "rgba(59, 130, 246, 0.6)",
      accent: "rgba(252, 211, 77, 1)",
    },
    marker: {
      outer: "rgba(252, 211, 77, 1)",
    },
    dots: {
      mapActive: "rgba(239, 68, 68, 1)",
      chart: "rgba(239, 68, 68, 1)",
      chartActive: "rgba(239, 68, 68, 1)",
    },
  },
  magma: {
    colors: {
      primary: "rgba(239, 68, 68, 1)",
      primaryMuted: "rgba(239, 68, 68, 0.6)",
      accent: "rgba(239, 68, 68, 1)",
    },
    marker: {
      outer: "rgba(239, 68, 68, 0.6)",
    },
  },
};

function App() {
  const [useMapbox, setUseMapbox] = useState(Boolean(mapbox.accessToken));
  const [mapboxStyle, setMapboxStyle] = useState<MapType>(MapboxMapType.Outdoors3D);
  const [googleType, setGoogleType] = useState<MapType>(GoogleMapType.Satellite);
  const [lineStyles, setLineStyles] = useState({ google: RouteLineStyle.Solid, mapbox: RouteLineStyle.Textured });
  const providerKey = useMapbox ? "mapbox" : "google";
  const routeLineStyle = lineStyles[providerKey];
  function onLineStyleChange(style: RouteLineStyle) {
    setLineStyles(previous => ({ ...previous, [providerKey]: style }));
  }
  const mapType = useMapbox ? mapboxStyle : googleType;
  const onMapTypeChange = useMapbox ? setMapboxStyle : setGoogleType;
  const [themeKey, setThemeKey] = useState<keyof typeof themes>("default");
  const theme = useMemo(() => themes[themeKey], [themeKey]);

  const { headerHeight, isHeaderReady, mapHeight, refHeader } = useMapHeader();

  return (
    <>
      <ExampleHeader
        refHeader={refHeader}
        headerHeight={headerHeight ?? 0}
        providers={providers}
        useMapbox={useMapbox}
        onProviderChange={setUseMapbox}
        mapStyle={mapType}
        routeLineStyle={routeLineStyle}
        onLineStyleChange={onLineStyleChange}
        onStyleChange={onMapTypeChange}
        themeKey={themeKey}
        themeKeys={Object.keys(themes)}
        onThemeChange={(key) => setThemeKey(key as keyof typeof themes)}
      />

      {!providers.length ? (
        <p role="status">Set VITE_MAPBOX_ACCESS_TOKEN or VITE_GOOGLE_MAPS_API_KEY in example/.env.local and restart Vite.</p>
      ) : isHeaderReady ? (
        <ExampleMap provider={useMapbox ? mapbox : "google"} mapType={mapType} routeLineStyle={routeLineStyle}
          onMapTypeChange={onMapTypeChange} apiKey={apiKey} mapHeight={mapHeight} theme={theme} />
      ) : null}

      <Element name="usage">
        <Usage headerHeight={headerHeight ?? 0} />
      </Element>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
