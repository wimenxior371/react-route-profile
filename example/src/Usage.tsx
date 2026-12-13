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
        A minimal React component that renders a Google Maps view for a route
        with an interactive elevation profile, using your
        <code className={styles.inlineCode}>
          Google Maps JavaScript API key
        </code>
        . Point it at your own route data and it will plot the geometry with the
        markers.
      </p>
    </section>

    <section>
      <h3>Setup & usage</h3>
      <p>Install the package and enable the Maps JavaScript API in Google Cloud.</p>
      <pre className={styles.codeBlock}><code>bun add react-route-profile</code></pre>
      <div>
        1. Set your Google Maps API key via the{" "}
        <code className={styles.inlineCode}>apiKey</code> prop.
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`import { RouteMap } from "react-route-profile";

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

<RouteMap apiKey={apiKey} route={myRoute} lang="en" />`}
        </code>
      </pre>
      <div>
        2. Route Configuration - Build a{" "}
        <code className={styles.inlineCode}>RouteConfig</code> with{" "}
        <code
          className={styles.inlineCode}
        >{`{ id, name, center, zoomHorizontal?, zoomVertical?, geoJson, surface?, routes? }`}</code>
        .
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`import { SurfaceType, type RouteConfig } from "react-route-profile";

${tutorial.routeConfig}`}
        </code>
      </pre>
      <div>
        3. Precompute elevation once for your route using the CLI tool :
        <ul>
          <li>Ensure Elevation API is enabled for this key</li>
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
        4. Pass that <code className={styles.inlineCode}>RouteConfig</code> to{" "}
        <code className={styles.inlineCode}>{`<RouteMap route=... />`}</code>.
      </div>
      <pre className={styles.codeBlock}>
        <code>
          {`<RouteMap
  apiKey={apiKey}
  route={myRoute}
  height="100dvh"
  lang="en"
/>`}
        </code>
      </pre>
      <div>
        5. The <code className={styles.inlineCode}>geoJson</code> should be a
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
  apiKey={apiKey}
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
  apiKey={apiKey}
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
  <RouteMap apiKey={apiKey} route={myRoute} height={mapHeight} lang="en" />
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
            <td>apiKey</td>
            <td>string</td>
            <td>Required Google Maps JS API key.</td>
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
  ["route", "RouteConfig", "Render a single route."],
  ["routes", "readonly RouteConfig[]", "Render one selected route from a list. Use with renderRoutePicker."],
  ["renderRoutePicker", "(props: RoutePickerProps) => ReactNode", "Render the route choices in the map’s fullscreen picker."],
  ["height?", "number", "Height of the embedded map in React Native layout units."],
  ["style?", "StyleProp<ViewStyle>", "Style overrides for the map container."],
  ["theme?", "PartialTheme", "Override map, marker, and profile styling."],
  ["lang?", '"de" | "en" | "sk"', "Language for the built-in labels."],
  ["mapType?", "MapType", "Map layer, such as satellite (the default) or standard."],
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
    id: "012ab009-c660-4644-a0ec-533ff06274a4",
    qr: androidQr,
    action: "Open Android install page",
    description: "Install the APK on a compatible Android phone, tablet, or emulator.",
  },
  {
    title: "iOS Simulator",
    id: "06ff1a51-2cb1-4dca-af54-b10913c74b42",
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
          These QR codes are for local development. They install Expo development clients for running
          the native example with Metro on an iOS Simulator or Android emulator.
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
          Each code opens an Expo build page. To run the example after installing the client,
          clone the repository, start Metro from the repo root, and connect the client to it.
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
            <td>Optional surface segments for the strip.</td>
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
            <td>Softer variant of the primary.</td>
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
            <td>Map line/marker sizing.</td>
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
