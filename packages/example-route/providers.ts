/** Provider order also defines the default when both credentials are present. */
export function availableProviders(mapbox: boolean, google: boolean) {
  return [
    { id: "mapbox", label: "Mapbox", available: mapbox },
    { id: "google", label: "Google Maps", available: google },
  ].filter((p) => p.available);
}
