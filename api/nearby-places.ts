import type { VercelRequest, VercelResponse } from "@vercel/node";

/**
 * Nearby places around a point, fetched from the free OpenStreetMap (Overpass) servers on the server side.
 * A good answer is cached by the CDN for a month (and served stale for a year while it refreshes), so a busy
 * or broken public server only matters for a place nobody has opened yet. Returns the raw Overpass elements.
 */
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
const RADIUS_M = 1000;
const ATTEMPT_MS = 9000;
// Israel only: keeps the endpoint from being used as a general-purpose proxy.
const BOUNDS = { minLat: 29.3, maxLat: 33.6, minLon: 34.1, maxLon: 36.0 };

export function overpassQuery(lat: number, lon: number) {
  const around = `around:${RADIUS_M},${lat},${lon}`;
  return `[out:json][timeout:20];
(
  nwr["amenity"~"^(school|kindergarten|college|university)$"](${around});
  nwr["amenity"="place_of_worship"]["religion"="jewish"](${around});
  nwr["leisure"~"^(park|playground|garden)$"](${around});
  node["highway"="bus_stop"](${around});
  node["railway"~"^(station|tram_stop|halt)$"](${around});
  nwr["shop"~"^(supermarket|mall)$"](${around});
  nwr["amenity"~"^(pharmacy|clinic|hospital|doctors)$"](${around});
);
out center tags 300;`;
}

export function parseCoordinate(value: unknown, min: number, max: number) {
  const number = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isFinite(number) || number < min || number > max) return null;
  return Math.round(number * 10000) / 10000;
}

/** Geoapify categories that cover what the screen shows. Asked one by one so a busy category cannot crowd out the rest. */
const GEOAPIFY_CATEGORIES = [
  "education",
  "religion.place_of_worship",
  "leisure.park",
  "public_transport",
  "commercial.supermarket",
  "commercial.shopping_mall",
  "healthcare",
];

interface GeoapifyFeature {
  properties?: {
    place_id?: string;
    name?: string;
    lat?: number;
    lon?: number;
    datasource?: { raw?: Record<string, unknown> };
  };
}

/** Geoapify returns the OpenStreetMap tags of each place; hand them on in the shape the screen already reads. */
export function geoapifyToElements(json: unknown) {
  const features = (json as { features?: GeoapifyFeature[] } | null)?.features;
  if (!Array.isArray(features)) return null;
  const elements: Array<Record<string, unknown>> = [];
  for (const feature of features) {
    const properties = feature.properties;
    const raw = properties?.datasource?.raw ?? {};
    const name = (properties?.name ?? (raw.name as string | undefined) ?? "").toString().trim();
    if (!name || typeof properties?.lat !== "number" || typeof properties?.lon !== "number") continue;
    const tags: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw)) if (typeof value === "string") tags[key] = value;
    tags.name = name;
    const osmId = raw.osm_id;
    elements.push({ type: String(raw.osm_type ?? "node") === "w" ? "way" : "node", id: typeof osmId === "number" ? osmId : properties.place_id, lat: properties.lat, lon: properties.lon, tags });
  }
  return elements;
}

async function geoapifyCategory(key: string, category: string, lat: number, lon: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ATTEMPT_MS);
  try {
    const url = new URL("https://api.geoapify.com/v2/places");
    url.searchParams.set("categories", category);
    url.searchParams.set("filter", `circle:${lon},${lat},${RADIUS_M}`);
    url.searchParams.set("bias", `proximity:${lon},${lat}`);
    url.searchParams.set("limit", "100");
    url.searchParams.set("lang", "he");
    url.searchParams.set("apiKey", key);
    const result = await fetch(url, { signal: controller.signal });
    if (!result.ok) return { category, status: result.status, json: null as unknown };
    return { category, status: result.status, json: (await result.json()) as unknown };
  } catch {
    return { category, status: 0, json: null as unknown };
  } finally {
    clearTimeout(timer);
  }
}

async function fromGeoapify(key: string, lat: number, lon: number) {
  const parts = await Promise.all(GEOAPIFY_CATEGORIES.map((category) => geoapifyCategory(key, category, lat, lon)));
  const seen = new Set<string>();
  const elements: Array<Record<string, unknown>> = [];
  const counts: Record<string, string> = {};
  for (const part of parts) {
    const list = geoapifyToElements(part.json) ?? [];
    counts[part.category] = `${part.status}:${list.length}`;
    for (const element of list) {
      const id = `${element.type}/${element.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      elements.push(element);
    }
  }
  return { elements, counts };
}

async function fromEndpoint(endpoint: string, query: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ATTEMPT_MS);
  try {
    const result = await fetch(endpoint, { method: "POST", body: new URLSearchParams({ data: query }), signal: controller.signal });
    if (!result.ok) return null;
    // A broken server answers 200 with an XML error page.
    const json = (await result.json()) as { elements?: unknown };
    return Array.isArray(json.elements) ? json.elements : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "שיטה לא נתמכת." });
    return;
  }
  const lat = parseCoordinate(request.query.lat, BOUNDS.minLat, BOUNDS.maxLat);
  const lon = parseCoordinate(request.query.lon, BOUNDS.minLon, BOUNDS.maxLon);
  if (lat === null || lon === null) {
    response.setHeader("Cache-Control", "no-store");
    response.status(400).json({ error: "מיקום לא תקין." });
    return;
  }
  const geoapifyKey = process.env.GEOAPIFY_KEY?.trim();
  if (geoapifyKey) {
    const { elements, counts } = await fromGeoapify(geoapifyKey, lat, lon);
    if (elements.length > 0) {
      response.setHeader("Cache-Control", "public, s-maxage=2592000, stale-while-revalidate=31536000, stale-if-error=31536000");
      response.status(200).json({ elements, source: "geoapify", counts });
      return;
    }
  }
  const query = overpassQuery(lat, lon);
  for (const endpoint of ENDPOINTS) {
    const elements = await fromEndpoint(endpoint, query);
    if (elements && elements.length > 0) {
      response.setHeader("Cache-Control", "public, s-maxage=2592000, stale-while-revalidate=31536000, stale-if-error=31536000");
      response.status(200).json({ elements });
      return;
    }
  }
  response.setHeader("Cache-Control", "no-store");
  response.status(502).json({ error: "המקומות בסביבה לא זמינים כרגע." });
}
