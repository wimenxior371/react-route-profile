import { nativeTutorial, tutorial } from "@rrp/example-route";
import { useEffect, useSyncExternalStore } from "react";
import styles from "./App.module.css";
import androidQr from "./assets/android-dev-client-qr.png";
import iosSimulatorQr from "./assets/ios-simulator-dev-client-qr.png";

const platforms = [
  { label: "Web", anchor: "usage-web" },
  { label: "Native", anchor: "usage-native" },
] as const;

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getHash() {
  return window.location.hash;
}

export function Usage({ headerHeight }: { headerHeight: number }) {
  const hash = useSyncExternalStore(subscribeToHash, getHash);
  const platform = hash === "#usage-native" ? "usage-native" : "usage-web";

  useEffect(() => {
    const initialGuide = platforms.find(({ anchor }) => `#${anchor}` === getHash());
    if (initialGuide) document.getElementById(initialGuide.anchor)?.scrollIntoView();
  }, []);

  return (
    <main className={styles.content}>
      <nav aria-label="Usage platform" className={styles.usageSwitcher}>
        {platforms.map(({ label, anchor }) => (
          <a
            key={anchor}
            id={anchor}
            href={`#${anchor}`}
            aria-current={platform === anchor ? "location" : undefined}
            style={{ scrollMarginTop: headerHeight + 16 }}
          >
            {label}
          </a>
        ))}
      </nav>
      {platform === "usage-native" ? <NativeUsage /> : <WebUsage />}
    </main>
  );
}

const WebUsage = () => (
  <>
    <section>
      <h3>Overview</h3>
      <p>
        Explore the same route and interactive elevation profile with Mapbox or Google Maps.
        Only configured providers appear. With both keys, the example opens in Mapbox and you can switch under Map. Choose a basemap under Style and a line under Route line. Theme changes the route and elevation profile colors.
        Use the chevron beside the profile fullscreen button to hide or restore the chart.
      </p>
    </section>

    <section>
      <h3>Setup & usage</h3>
      <p>Configure Mapbox, Google Maps or both in <code>example/.env.local</code>. Restart Vite after changing credentials.</p>
      <h4>Mapbox</h4>
      <p>Set <code>VITE_MAPBOX_ACCESS_TOKEN</code> to a public token restricted to your web origin. No Google Maps key is needed.</p>
      <pre className={styles.codeBlock}><code>bun add react-route-profile mapbox-gl</code></pre>
      <pre className={styles.codeBlock}><code>{tutorial.webMapbox}</code></pre>
      <p>
        Choose <strong>3D Satellite Streets</strong> (<code>MapboxMapType.SatelliteStreets3D</code>) or{" "}
        <strong>3D Outdoors</strong> (<code>MapboxMapType.Outdoors3D</code>) to show the route on terrain.
        Web maps load elevation online. Mapbox defaults to 3D Outdoors with hillshading.
        Use the arrows to turn 30° left or right. Select <strong>N</strong> to restore north-up without changing zoom or tilt.
        Toggle <strong>A</strong> to face the next 1.5 km as you explore the profile or click on the route.
        A manual rotation or north reset turns automatic heading off.
      </p>
      <p>
        All Mapbox styles use a dark navy route outline by default. Supply <code>route.surface</code> with
        distance ranges in meters to show the profile textures on the map. Asphalt has a white centerline.
      </p>
      <h4>Google Maps</h4>
      <p>Enable the Maps JavaScript API and set <code>VITE_GOOGLE_MAPS_API_KEY</code>. No Mapbox token is needed.
        Leave out <code>showMapTypeControl</code> for Google’s standard control, or pass it to use the layers picker.</p>
      <pre className={styles.codeBlock}><code>bun add react-route-profile</code></pre>
      <pre className={styles.codeBlock}><code>{`import { GoogleMapType, RouteMap } from "react-route-profile";

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

<RouteMap apiKey={apiKey} route={myRoute} mapType={GoogleMapType.Terrain} lang="en" />`}</code></pre>
      <h4>Route line</h4>
      <p>
        Omit <code>routeLineStyle</code> for solid blue on Google Maps and surface textures on Mapbox.
        Try both in the <strong>Route line</strong> menu. Google Maps draws vector patterns for the same
        surface ranges that Mapbox fills with images. Changing the line leaves the elevation profile intact.
        On Expo web, import the enum and component from <code>react-route-profile/expo-web</code>.
      </p>
      <pre className={styles.codeBlock}><code>{`import { RouteLineStyle, RouteMap } from "react-route-profile";

<RouteMap route={myRoute} apiKey={apiKey} routeLineStyle={RouteLineStyle.Textured} />;
<RouteMap route={myRoute} provider={provider} routeLineStyle={RouteLineStyle.Solid} />;`}</code></pre>
      <h4>Choose which styles to show</h4>
      <p>
        Use <code>excludedMapTypes</code> with the active provider’s enum. The Mapbox example above hides
        Navigation and Dark. For Google Maps, any exclusions replace the standard bar with the filtered layers picker.
        Set <code>{"showMapTypeControl={false}"}</code> to hide the picker entirely.
      </p>
      <pre className={styles.codeBlock}><code>{`<RouteMap apiKey={apiKey} route={myRoute}
  excludedMapTypes={[GoogleMapType.Hybrid]} />`}</code></pre>
      <p>
        To offer only the two 3D styles, filter <code>mapboxMapTypes</code>. Use the same list for a separate
        menu in your app. Pass <code>mapType</code> and <code>onMapTypeChange</code> together to keep both menus in sync.
      </p>
      <pre className={styles.codeBlock}><code>{`import { mapboxMapTypes } from "react-route-profile";

const visible: MapboxMapType[] = [MapboxMapType.Outdoors3D, MapboxMapType.SatelliteStreets3D];
const hidden = mapboxMapTypes.map(({ id }) => id).filter(id => !visible.includes(id));

<RouteMap provider={provider} route={myRoute} showMapTypeControl excludedMapTypes={hidden} />`}</code></pre>
      <p>
        Web and Expo web load maps online. See <a className={styles.link} href="#usage-native">Native usage</a> to download
        Mapbox styles for offline use on iOS and Android.
      </p>
      <h4>Shared route settings</h4>
      <p>Use the Mapbox provider or the Google key from the setup above. Choose one of these props for the examples below.</p>
      <pre className={styles.codeBlock}><code>{`const mapProps = { provider }; // Mapbox
// const mapProps = { apiKey }; // Google Maps`}</code></pre>
      <div>
        Build a{" "}
        <code className={styles.inlineCode}>RouteConfig</code> with{" "}
        <code
          className={styles.inlineCode}
        >{`{ id, name, center, profileDistance?, autoPlay?, zoomHorizontal?, zoomVertical?, geoJson, surface?, routes? }`}</code>
        .
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`import { SurfaceType, type RouteConfig } from "react-route-profile";

${tutorial.routeConfig}`}
        </code>
      </pre>
      <div>
        If your route already contains elevation data, skip this optional Google Elevation API step.
        <ul>
          <li>For the CLI, use a separate key with the Google Elevation API enabled.</li>
          <li>
            If you omit --out, the input file will be overwritten with
            elevationProfile
          </li>
          <li>Pass the output json to RouteConfig</li>
        </ul>
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {tutorial.elevationCommand}
        </code>
      </pre>

      <div>
        Pass that <code className={styles.inlineCode}>RouteConfig</code> to{" "}
        <code className={styles.inlineCode}>{`<RouteMap route=... />`}</code>.
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`<RouteMap
  {...mapProps}
  route={myRoute}
  height="100dvh"
  lang="en"
/>`}
        </code>
      </pre>
      <div>
        The <code className={styles.inlineCode}>geoJson</code> should be a
        FeatureCollection that includes your route geometry and optional point
        features ( first / last markers, etc.).
        <br />
        You can convert a GPX file to GeoJSON by using{" "}
        <a href="https://mygeodata.cloud/converter/gpx-to-geojson">
          online converters
        </a>
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {tutorial.geoJson}
        </code>
      </pre>
      <div>
        (Optional) Adjust <code className={styles.inlineCode}>height</code>,{" "}
        <code className={styles.inlineCode}>className</code>,{" "}
        <code className={styles.inlineCode}>style</code>, or{" "}
        <code className={styles.inlineCode}>lang</code> to fit your layout.
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`<RouteMap
  {...mapProps}
  route={myRoute}
  height="80vh"
  lang="en"
  className="my-map"
  style={{ borderRadius: 12 }}
/>`}
        </code>
      </pre>
      <div>
        (Optional) Provide your own theme overrides (colors, marker, dots,
        chart, map, tooltip, markerShape).
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`import type { Theme } from "react-route-profile";

const myTheme: Theme = {
  colors: {
    primary: "rgba(14, 165, 233, 1)",
    primaryMuted: "rgba(14, 165, 233, 0.7)",
    accent: "rgba(132, 204, 22, 1)",
    surface: "rgba(248, 250, 252, 1)",
  },
  marker: { outer: "#84CC16", inner: "#F8FAFC" },
  dots: { mapActive: "#84CC16" },
  map: { markerSize: 44, strokeWeight: 8 },
  chart: { lineStrokeWidth: 2, yAxisWidth: 72 },
  tooltip: { background: "rgba(15,23,42,0.95)" },
  markerShape: { size: 30, text: { fontSize: 11 } },
};

<RouteMap
  {...mapProps}
  route={myRoute}
  height="80vh"
  lang="en"
  theme={myTheme}
/>`}
        </code>
      </pre>
      <div>
        (Optional) Use <code className={styles.inlineCode}>useMapHeader</code>{" "}
        to size the map under a sticky header.
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`const {
  refHeader,
  mapHeight,
} = useMapHeader();

<header ref={refHeader}>
  Header
</header>
<div style={{ height: mapHeight }}>
  <RouteMap {...mapProps} route={myRoute} height={mapHeight} lang="en" />
</div>`}
        </code>
      </pre>
    </section>

    <section>
      <h3>API</h3>

      <h4>RouteMap</h4>
      <table className={styles.apiTable}>
        <thead>
          <tr>
            <th>Prop</th>
            <th>Type</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>provider?</td>
            <td>"google" or MapboxProvider</td>
            <td>Omit for Google Maps or pass a Mapbox provider. Supply credentials only for the selected provider.</td>
          </tr>
          <tr>
            <td>routeLineStyle?</td>
            <td>RouteLineStyle</td>
            <td>Defaults to Solid on Google Maps and Textured on Mapbox.</td>
          </tr>
          <tr>
            <td>mapType?</td>
            <td>MapboxMapType or GoogleMapType</td>
            <td>Choose a preset for the active provider. A Mapbox preset overrides provider.styleURL.</td>
          </tr>
          <tr>
            <td>showMapTypeControl?</td>
            <td>boolean</td>
            <td>Google uses its standard bar by default. Pass true for the layers picker or false to hide the selector.</td>
          </tr>
          <tr>
            <td>excludedMapTypes?</td>
            <td>MapboxMapType[] or GoogleMapType[]</td>
            <td>Hide presets for the active provider. If the selection is hidden, the first visible style is used. Hiding every style removes the picker.</td>
          </tr>
          <tr>
            <td>onMapTypeChange?</td>
            <td>Function</td>
            <td>Receive the selected enum value. Update mapType here when controlling the picker.</td>
          </tr>
          <tr>
            <td>apiKey?</td>
            <td>string</td>
            <td>Required for Google Maps only.</td>
          </tr>
          <tr>
            <td>route</td>
            <td>RouteConfig</td>
            <td>Route data to render (center, zooms, geoJson).</td>
          </tr>
          <tr>
            <td>height?</td>
            <td>number | string</td>
            <td>Map height (e.g., 520 or "100dvh").</td>
          </tr>
          <tr>
            <td>className?</td>
            <td>string</td>
            <td>Optional wrapper class.</td>
          </tr>
          <tr>
            <td>style?</td>
            <td>CSSProperties</td>
            <td>Inline style overrides.</td>
          </tr>
          <tr>
            <td>theme?</td>
            <td>Theme</td>
            <td>
              Optional theme override (colors, marker/dots, routeMap layout)
              used by map, chart, and loader.
            </td>
          </tr>
          <tr>
            <td>lang?</td>
            <td>"de" | "en" | "sk"</td>
            <td>Optional UI language for built-in labels.</td>
          </tr>
        </tbody>
      </table>

      <SharedApi />

      <h4>useMapHeader</h4>
      <table className={styles.apiTable}>
        <thead>
          <tr>
            <th>Return</th>
            <th>Type</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>refHeader</td>
            <td>Ref&lt;HTMLDivElement&gt;</td>
            <td>Attach to the sticky header element.</td>
          </tr>
          <tr>
            <td>headerHeight</td>
            <td>number</td>
            <td>Measured header height (px), 0 until ready.</td>
          </tr>
          <tr>
            <td>isHeaderReady</td>
            <td>boolean</td>
            <td>True once the header has been measured.</td>
          </tr>
          <tr>
            <td>mapHeight</td>
            <td>number | string</td>
            <td>Height to pass to RouteMap.</td>
          </tr>
        </tbody>
      </table>
    </section>
  </>
);

const nativeProps = [
  ["provider?", '"google" | MapboxProvider', "Pass offlineRegions with the saved maps for this area to use offline mode."],
  ["route", "RouteConfig", "Render a single route."],
  ["routes", "readonly RouteConfig[]", "Render one selected route from a list. Use with renderRoutePicker."],
  ["renderRoutePicker", "(props: RoutePickerProps) => ReactNode", "Render the route choices in the map’s fullscreen picker."],
  ["height?", "number", "Height of the embedded map in React Native layout units."],
  ["style?", "StyleProp<ViewStyle>", "Style overrides for the map container."],
  ["theme?", "PartialTheme", "Override map, marker, and profile styling."],
  ["lang?", '"de" | "en" | "sk"', "Language for the built-in labels."],
  ["routeLineStyle?", "RouteLineStyle", "Defaults to Solid on Google Maps and Textured on Mapbox."],
  ["mapType?", "MapboxMapType or GoogleMapType", "Choose a preset for the active provider."],
  ["excludedMapTypes?", "MapboxMapType[] or GoogleMapType[]", "Hide styles in the active provider’s picker."],
  ["renderMapTypePicker?", "(props: MapTypePickerProps) => ReactNode", "Supply a style picker with your own provider switch and offline actions."],
  ["OverlayComponent?", "ComponentType<ModalProps>", "Pass React Native’s Modal for window-level fullscreen presentation."],
  ["showMapTypeControl?", "boolean", "Show the layers button."],
  ["onMapTypeChange?", "Function", "Receive the selected map type."],
  ["userLocation?", "{ latitude: number; longitude: number } | null", "Show the user marker and a center button that resets route selection to the location or the closest point on the route."],
  ["allowFullscreen?", "boolean", "Set to false to keep the map embedded."],
  ["defaultFullscreen?", "boolean", "Set to false to start embedded with fullscreen available."],
  ["onClose?", "() => void", "Called when the fullscreen map is dismissed."],
  ["onMapReady?", "MapViewProps['onMapReady']", "Called when the underlying map is ready."],
];

const expoBuildPage = "https://expo.dev/accounts/martinus33/projects/react-route-profile-example/builds";
const devClientBuilds = [
  {
    title: "Android",
    id: "3b1bdcbf-7091-4adb-8a6c-a72dac7ec2f6",
    qr: androidQr,
    action: "Open Android install page",
    description: "Install the APK on a compatible Android phone, tablet, or emulator.",
  },
  {
    title: "iOS Simulator",
    id: "e1c45b54-bfce-4a0c-a43d-2795aca53226",
    qr: iosSimulatorQr,
    action: "Open iOS simulator build",
    description: "Open the build on your Mac and use Expo Orbit to install it on an iPhone or iPad simulator. This build runs only in the simulator.",
  },
];

function NativeUsage() {
  return (
    <>
      <section>
        <h3>Overview</h3>
        <p>{nativeTutorial.overview}</p>
      </section>
      <section>
        <h3>Expo development builds</h3>
        <p>
          Scan or click a code to open the Expo build page for your platform. Both development clients
          include Mapbox and Google Maps and require Metro to run the example.
        </p>
        <div className={styles.devBuildGrid}>
          {devClientBuilds.map(({ title, id, qr, action, description }) => (
            <div key={id} className={styles.devBuildCard}>
              <h4>{title}</h4>
              <p>{description}</p>
              <a href={`${expoBuildPage}/${id}`} className={styles.devBuildLink}>
                <img src={qr} alt="" width={160} height={160} />
                <span>{action}</span>
              </a>
            </div>
          ))}
        </div>
        <p>
          After installing the client, clone the repository, start Metro from the repository root
          and connect the client to it.
        </p>
        <pre className={styles.codeBlock}><code>{`bun install
bun run example:native`}</code></pre>
      </section>
      <section>
        <h3>Setup &amp; usage</h3>
        {nativeTutorial.steps.map(({ title, description, examples, link }, index) => (
          <div key={title} className={styles.nativeStep}>
            <h4>{index + 1}. {title}</h4>
            <p>{description}</p>
            {link && <p><a href={link.href}>{link.label}</a></p>}
            {examples.map((example) => (
              <pre key={example} className={styles.codeBlock}><code>{example}</code></pre>
            ))}
          </div>
        ))}
      </section>
      <section>
        <h3>API</h3>
        <h4>Offline Mapbox regions</h4>
        <p>
          <code>{"downloadMapboxOfflineRegion(provider, region, { onProgress })"}</code> resolves to{" "}
          <code>{"{ name, bytes, reused }"}</code> when the map is ready. The optional callback receives{" "}
          <code>(percent, details)</code> with bytes, style, state and available resource counts.
        </p>
        <p>
          <code>downloadMapboxOfflineRegions(provider, area, styles, options)</code> returns one result per distinct
          preset, each with its <code>mapType</code>. The callback receives the overall percentage and the current
          style’s <code>percentage</code>, <code>bytes</code>, zero-based <code>mapIndex</code> and <code>mapCount</code>.
        </p>
        <p>
          <code>getDownloadedMapboxRegions(provider, area)</code> lists completed styles for the same bounds and zooms.
          Check one style with <code>getMapboxOfflineRegionStatus(provider, region)</code>. Its state is{" "}
          <code>missing</code>, <code>incomplete</code>, <code>downloading</code> or <code>complete</code>.
          Both checks leave downloads unchanged.
        </p>
        <h4>MapboxOfflineRegion</h4>
        <p>
          Supply bounds and zoom levels. Each style is stored separately, including elevation for 3D styles.
          Use <code>provider.offlineRegion</code> for one matching preset or pass completed maps as{" "}
          <code>provider.offlineRegions</code> to limit the picker to saved styles.
        </p>
        <table className={styles.apiTable} aria-label="Mapbox offline region parameters">
          <thead>
            <tr><th>Field</th><th>Type</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td>bounds</td><td>object</td><td>West and east longitudes, south and north latitudes in degrees.
              Use <code>{"{ west, south, east, north }"}</code> within Web Mercator without crossing the antimeridian.</td></tr>
            <tr><td>minZoom</td><td>number</td><td>Lowest included zoom. Integer from 0 to maxZoom.</td></tr>
            <tr><td>maxZoom</td><td>number</td><td>Highest included zoom. Integer from minZoom to 22.</td></tr>
            <tr><td>mapType?</td><td>MapboxMapType</td><td>Defaults to MapboxMapType.Outdoors3D.</td></tr>
          </tbody>
        </table>
        <h4>RouteMap</h4>
        <table className={styles.apiTable}>
          <thead>
            <tr><th>Prop</th><th>Type</th><th>Description</th></tr>
          </thead>
          <tbody>
            {nativeProps.map(([prop, type, description]) => (
              <tr key={prop}><td>{prop}</td><td>{type}</td><td>{description}</td></tr>
            ))}
          </tbody>
        </table>
        <SharedApi />
      </section>
    </>
  );
}

const SharedApi = () => (
  <>
      <h4>RouteConfig</h4>
      <table className={styles.apiTable}>
        <thead>
          <tr>
            <th>Field</th>
            <th>Type</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>id</td>
            <td>string</td>
            <td>Identifier for the route.</td>
          </tr>
          <tr>
            <td>name</td>
            <td>string</td>
            <td>Display name.</td>
          </tr>
          <tr>
            <td>center</td>
            <td>{`{ lat: number; lng: number }`}</td>
            <td>Map center.</td>
          </tr>
          <tr>
            <td>profileDistance?</td>
            <td>number</td>
            <td>Center the map and profile on an exact elevation sample distance in meters.</td>
          </tr>
          <tr>
            <td>autoPlay?</td>
            <td>boolean</td>
            <td>Start a flyover from profileDistance or the first sample when the map is ready. Defaults to false.</td>
          </tr>
          <tr>
            <td>zoomHorizontal?</td>
            <td>number</td>
            <td>Zoom when landscape.</td>
          </tr>
          <tr>
            <td>zoomVertical?</td>
            <td>number</td>
            <td>Zoom when portrait.</td>
          </tr>
          <tr>
            <td>geoJson</td>
            <td>FeatureCollection</td>
            <td>GeoJSON geometry and features.</td>
          </tr>
          <tr>
            <td>surface?</td>
            <td>{`Array<{ segment: [number, number]; type: SurfaceType }>`}</td>
            <td>Distance ranges in meters for the profile strip and textured route line.</td>
          </tr>
          <tr>
            <td>routes?</td>
            <td>{`Array<{ id: string; color: string; segment: [number, number] }>`}</td>
            <td>Optional route segments for the route strip.</td>
          </tr>
        </tbody>
      </table>

      <h4>Theme</h4>
      <table className={styles.apiTable}>
        <thead>
          <tr>
            <th>Field</th>
            <th>Type</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>colors?.primary?</td>
            <td>string</td>
            <td>Main accent color.</td>
          </tr>
          <tr>
            <td>colors?.primaryMuted?</td>
            <td>string</td>
            <td>Color of the solid line or textured outline.</td>
          </tr>
          <tr>
            <td>colors?.accent?</td>
            <td>string</td>
            <td>Secondary/accent color for labels.</td>
          </tr>
          <tr>
            <td>colors?.surface?</td>
            <td>string</td>
            <td>Background color for Loader/surfaces.</td>
          </tr>
          <tr>
            <td>marker?</td>
            <td>{`{ outer?: string; inner?: string; startInner?: string; finishInner?: string }`}</td>
            <td>Marker palette.</td>
          </tr>
          <tr>
            <td>dots?</td>
            <td>{`{ mapActive?: string; chart?: string; chartActive?: string }`}</td>
            <td>Hover/line dot colors.</td>
          </tr>
          <tr>
            <td>map?</td>
            <td>{`{ strokeWeight?, markerSize?, markerLabelFontSize?, markerLabelFontWeight?, hoverMarkerScale? }`}</td>
            <td>Map line and marker sizing.</td>
          </tr>
          <tr>
            <td>map?.outdoorsRouteColor?</td>
            <td>string</td>
            <td>Override the dark navy route line on Mapbox Outdoors only.</td>
          </tr>
          <tr>
            <td>chart?</td>
            <td>{`{ margin?, gridStroke?, axisStroke?, cursorStroke?, yAxisWidth?, lineStrokeWidth?, dotRadius?, activeDotRadius?, referenceDotRadius? ... }`}</td>
            <td>Chart spacing and strokes.</td>
          </tr>
          <tr>
            <td>tooltip?</td>
            <td>{`{ background?, textColor?, padding?, borderRadius? }`}</td>
            <td>Tooltip styling.</td>
          </tr>
          <tr>
            <td>markerShape?</td>
            <td>{`{ size?, lift?, text?: { fontSize?, fontWeight?, letterSpacing?, xOffset?, lineHeight?, startLiftPerWord? } }`}</td>
            <td>Marker label placement and sizing.</td>
          </tr>
        </tbody>
      </table>
  </>
);
