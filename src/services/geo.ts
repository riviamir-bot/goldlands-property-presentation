export interface LatLon {
  lat: number;
  lon: number;
}

export type PlaceCategory = "education" | "synagogues" | "parks" | "transit" | "shopping" | "health";

export const PLACE_CATEGORIES: PlaceCategory[] = ["education", "synagogues", "parks", "transit", "shopping", "health"];

export type PlaceKind =
  | "school" | "kindergarten" | "college" | "university" | "synagogue" | "park" | "playground" | "garden"
  | "bus_stop" | "station" | "supermarket" | "mall" | "pharmacy" | "clinic" | "hospital" | "doctors";

export interface NearbyPlace extends LatLon {
  id: string;
  name: string;
  category: PlaceCategory;
  /** What kind of place it is (school, kindergarten, pharmacy...), when the map data says. */
  kind?: PlaceKind;
  /** Street and number, when the map data has them. */
  address?: string;
  /** A free-text description written on the map, when there is one. */
  description?: string;
  distance: number;
  walkMinutes: number;
}

type Tags = Record<string, string>;

const EARTH_RADIUS_M = 6_371_000;
const WALKING_METERS_PER_MINUTE = 80;
export const NEARBY_RADIUS_M = 1000;

export function haversineMeters(a: LatLon, b: LatLon) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function walkingMinutes(meters: number) {
  return Math.max(1, Math.round(meters / WALKING_METERS_PER_MINUTE));
}

export function classifyPlace(tags: Tags): PlaceCategory | null {
  const { amenity, leisure, highway, railway, shop } = tags;
  if (amenity === "school" || amenity === "kindergarten" || amenity === "college" || amenity === "university") return "education";
  if (amenity === "place_of_worship") return tags.religion === "jewish" ? "synagogues" : null;
  if (leisure === "park" || leisure === "playground" || leisure === "garden") return "parks";
  if (highway === "bus_stop" || railway === "station" || railway === "tram_stop" || railway === "halt") return "transit";
  if (shop === "supermarket" || shop === "mall") return "shopping";
  if (amenity === "pharmacy" || amenity === "clinic" || amenity === "hospital" || amenity === "doctors") return "health";
  return null;
}

export function placeKind(tags: Tags): PlaceKind | undefined {
  const { amenity, leisure, highway, railway, shop } = tags;
  if (amenity === "school" || amenity === "kindergarten" || amenity === "college" || amenity === "university") return amenity;
  if (amenity === "place_of_worship") return "synagogue";
  if (leisure === "park" || leisure === "playground" || leisure === "garden") return leisure;
  if (highway === "bus_stop") return "bus_stop";
  if (railway === "station" || railway === "tram_stop" || railway === "halt") return "station";
  if (shop === "supermarket" || shop === "mall") return shop;
  if (amenity === "pharmacy" || amenity === "clinic" || amenity === "hospital" || amenity === "doctors") return amenity;
  return undefined;
}

function placeAddress(tags: Tags) {
  const street = (tags["addr:street"] ?? "").trim();
  if (!street) return undefined;
  const number = (tags["addr:housenumber"] ?? "").trim();
  return number ? `${street} ${number}` : street;
}

export function buildOverpassQuery(center: LatLon, radius = NEARBY_RADIUS_M) {
  const around = `around:${radius},${center.lat},${center.lon}`;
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

interface OverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: LatLon;
  tags?: Tags;
}

/** A tag in the reader's language, falling back to English (French readers) and then to the local text. */
export function localizedTag(tags: Tags, key: string, lang: "he" | "en" | "fr" = "he") {
  const chain = lang === "fr" ? [`${key}:fr`, `${key}:en`, key] : lang === "en" ? [`${key}:en`, key] : [`${key}:he`, key];
  for (const candidate of chain) {
    const value = (tags[candidate] ?? "").trim();
    if (value) return value;
  }
  return "";
}

export function parseOverpass(
  json: unknown,
  origin: LatLon,
  options: { maxPerCategory?: number; lang?: "he" | "en" | "fr" } = {},
): NearbyPlace[] {
  const maxPerCategory = options.maxPerCategory ?? 6;
  const lang = options.lang ?? "he";
  const elements = (json as { elements?: unknown } | null)?.elements;
  if (!Array.isArray(elements)) return [];

  const nearestByKey = new Map<string, NearbyPlace>();
  for (const element of elements as OverpassElement[]) {
    const tags = element.tags ?? {};
    const category = classifyPlace(tags);
    const name = localizedTag(tags, "name", lang);
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    if (!category || !name || typeof lat !== "number" || typeof lon !== "number") continue;

    const distance = Math.round(haversineMeters(origin, { lat, lon }));
    const place: NearbyPlace = {
      id: `${element.type ?? "node"}/${element.id ?? `${lat},${lon}`}`,
      name,
      category,
      kind: placeKind(tags),
      address: placeAddress(tags),
      description: localizedTag(tags, "description", lang) || undefined,
      lat,
      lon,
      distance,
      walkMinutes: walkingMinutes(distance),
    };
    const key = `${category}:${name}`;
    const existing = nearestByKey.get(key);
    if (!existing || existing.distance > distance) nearestByKey.set(key, place);
  }

  const sorted = Array.from(nearestByKey.values()).sort((a, b) => a.distance - b.distance);
  const perCategory = new Map<PlaceCategory, number>();
  return sorted.filter((place) => {
    const count = perCategory.get(place.category) ?? 0;
    if (count >= maxPerCategory) return false;
    perCategory.set(place.category, count + 1);
    return true;
  });
}

export function geocodeQuery(address: string, city: string) {
  const base = city && !address.includes(city) ? `${address}, ${city}` : address;
  return `${base}, ישראל`;
}

function readCache<T>(storage: Storage | undefined, key: string): T | null {
  try {
    const raw = storage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(storage: Storage | undefined, key: string, value: unknown) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable
  }
}

const safeStorage = (kind: "local" | "session") => {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
};

/** OpenStreetMap Nominatim lookup. Results are cached on the device: addresses do not move. */
export async function geocodeAddress(address: string, city: string, signal?: AbortSignal): Promise<LatLon | null> {
  const query = geocodeQuery(address, city);
  const key = `geo:v1:${query}`;
  const cached = readCache<LatLon>(safeStorage("local"), key);
  if (cached) return cached;

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=il&accept-language=he&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) return null;
  const results = (await response.json()) as Array<{ lat?: string; lon?: string }>;
  const first = results[0];
  const point = first ? { lat: Number(first.lat), lon: Number(first.lon) } : null;
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return null;
  writeCache(safeStorage("local"), key, point);
  return point;
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const POI_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OVERPASS_ATTEMPT_MS = 15000;
const OVERPASS_ROUNDS = 2;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      window.clearTimeout(timer);
      reject(new DOMException("aborted", "AbortError"));
    });
  });

/** Nearby places from OpenStreetMap (Overpass). The free servers are often busy, so each one gets a time limit and the round is repeated once; a good answer is kept on the device for a week. */
export async function fetchNearbyPlaces(center: LatLon, signal?: AbortSignal, lang: "he" | "en" | "fr" = "he"): Promise<NearbyPlace[]> {
  const key = `poi:v3:${center.lat.toFixed(4)},${center.lon.toFixed(4)}:${lang}`;
  const cached = readCache<{ at: number; places: NearbyPlace[] }>(safeStorage("local"), key);
  if (cached && Date.now() - cached.at < POI_TTL_MS && cached.places.length > 0) return cached.places;

  // Our own server fetches and caches the list, so a busy public server does not matter for places someone already opened.
  try {
    const response = await fetch(`/api/nearby-places?lat=${center.lat.toFixed(4)}&lon=${center.lon.toFixed(4)}`, { signal });
    if (response.ok) {
      const places = parseOverpass(await response.json(), center, { lang });
      if (places.length > 0) {
        writeCache(safeStorage("local"), key, { at: Date.now(), places });
        return places;
      }
    }
  } catch (error) {
    if (signal?.aborted) throw error;
  }

  const body = new URLSearchParams({ data: buildOverpassQuery(center) });
  let lastError: unknown = null;
  for (let round = 0; round < OVERPASS_ROUNDS; round += 1) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      const timeout = new AbortController();
      const timer = window.setTimeout(() => timeout.abort(), OVERPASS_ATTEMPT_MS);
      const onAbort = () => timeout.abort();
      signal?.addEventListener("abort", onAbort);
      try {
        const response = await fetch(endpoint, { method: "POST", body, signal: timeout.signal });
        if (!response.ok) throw new Error(`overpass ${response.status}`);
        const places = parseOverpass(await response.json(), center, { lang });
        if (places.length > 0) writeCache(safeStorage("local"), key, { at: Date.now(), places });
        return places;
      } catch (error) {
        if (signal?.aborted) throw error;
        lastError = error;
      } finally {
        window.clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }
    if (round < OVERPASS_ROUNDS - 1) await wait(1500, signal);
  }
  throw lastError ?? new Error("overpass unavailable");
}
