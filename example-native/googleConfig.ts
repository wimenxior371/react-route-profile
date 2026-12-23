// Google SDK keys are compiled into the client. Metro can run on another
// machine without the build credentials, so read the embedded config only.
export function hasGoogleMaps(manifest: unknown, platform: string): boolean {
  if (platform !== "ios" && platform !== "android") return false;
  let config = manifest;
  if (typeof config === "string") {
    try { config = JSON.parse(config); } catch { return false; }
  }
  if (!config || typeof config !== "object" || !("plugins" in config) || !Array.isArray(config.plugins)) return false;
  const plugin = config.plugins.find((entry) => Array.isArray(entry) && entry[0] === "react-native-maps");
  const key = plugin?.[1]?.[platform + "GoogleMapsApiKey"];
  return typeof key === "string" && !!key.trim();
}
