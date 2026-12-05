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
