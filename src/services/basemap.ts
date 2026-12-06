import L from "leaflet";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

type StyleLayer = { type?: string; layout?: Record<string, unknown> };
type StyleSpec = { layers?: StyleLayer[] } & Record<string, unknown>;

/** Label expression: reader's language first, then English, then the Latin form, then the local name. */
export function labelExpression(lang: "en" | "fr") {
  const keys = lang === "fr" ? ["name_fr", "name:fr", "name_en", "name:en"] : ["name_en", "name:en"];
  return ["coalesce", ...keys.map((key) => ["get", key]), ["get", "name:latin"], ["get", "name"]];
}

/** Point every label layer of the style at the reader's language. */
export function localizeStyle(style: StyleSpec, lang: "en" | "fr"): StyleSpec {
  const expression = labelExpression(lang);
  for (const layer of style.layers ?? []) {
    if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) layer.layout["text-field"] = expression;
  }
  return style;
}

/** Vector base map with Latin labels. Loaded on demand so Hebrew readers never download it. */
export async function createLatinBaseLayer(lang: "en" | "fr", signal?: AbortSignal): Promise<L.Layer> {
  const [response, plugin] = await Promise.all([fetch(STYLE_URL, { signal }), import("@maplibre/maplibre-gl-leaflet")]);
  if (!response.ok) throw new Error(`style ${response.status}`);
  const style = localizeStyle((await response.json()) as StyleSpec, lang);
  const layer = plugin.maplibreGL({ style: style as never, attribution: ATTRIBUTION } as never);
  return layer;
}
