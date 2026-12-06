import { describe, expect, it, vi } from "vitest";
import { buildOverpassQuery, fetchNearbyPlaces, classifyPlace, geocodeQuery, haversineMeters, parseOverpass, walkingMinutes } from "./geo";

const origin = { lat: 32.0853, lon: 34.7818 };

describe("geo", () => {
  it("measures distance in meters", () => {
    expect(haversineMeters(origin, origin)).toBe(0);
    // About 111 m per 0.001 degree of latitude.
    expect(haversineMeters(origin, { lat: origin.lat + 0.001, lon: origin.lon })).toBeGreaterThan(105);
    expect(haversineMeters(origin, { lat: origin.lat + 0.001, lon: origin.lon })).toBeLessThan(117);
  });

  it("converts distance to whole walking minutes, at least one", () => {
    expect(walkingMinutes(20)).toBe(1);
    expect(walkingMinutes(800)).toBe(10);
  });

  it("classifies places by their tags", () => {
    expect(classifyPlace({ amenity: "school" })).toBe("education");
    expect(classifyPlace({ amenity: "kindergarten" })).toBe("education");
    expect(classifyPlace({ amenity: "place_of_worship", religion: "jewish" })).toBe("synagogues");
    expect(classifyPlace({ amenity: "place_of_worship", religion: "christian" })).toBeNull();
    expect(classifyPlace({ leisure: "park" })).toBe("parks");
    expect(classifyPlace({ highway: "bus_stop" })).toBe("transit");
    expect(classifyPlace({ railway: "station" })).toBe("transit");
    expect(classifyPlace({ shop: "supermarket" })).toBe("shopping");
    expect(classifyPlace({ amenity: "pharmacy" })).toBe("health");
    expect(classifyPlace({ amenity: "bench" })).toBeNull();
  });

  it("parses, names, dedupes, sorts and caps the nearby places", () => {
    const near = { lat: origin.lat + 0.001, lon: origin.lon };
    const far = { lat: origin.lat + 0.005, lon: origin.lon };
    const places = parseOverpass(
      {
        elements: [
          { type: "node", id: 1, ...far, tags: { amenity: "school", name: "אורט", "name:he": "תיכון אורט" } },
          { type: "way", id: 2, center: near, tags: { amenity: "school", name: "יסודי הדר" } },
          { type: "node", id: 3, ...near, tags: { amenity: "school", name: "יסודי הדר" } },
          { type: "node", id: 4, ...near, tags: { highway: "bus_stop" } },
          { type: "node", id: 5, ...near, tags: { amenity: "bench", name: "ספסל" } },
          { type: "node", id: 6, tags: { leisure: "park", name: "בלי מיקום" } },
        ],
      },
      origin,
      { maxPerCategory: 6 },
    );
    expect(places.map((place) => place.name)).toEqual(["יסודי הדר", "תיכון אורט"]);
    expect(places[0]).toMatchObject({ category: "education", walkMinutes: 1 });
    expect(places[0].distance).toBeLessThan(places[1].distance);
  });

  it("caps each category", () => {
    const elements = Array.from({ length: 10 }, (_, i) => ({
      type: "node", id: i, lat: origin.lat + i * 0.0005, lon: origin.lon, tags: { leisure: "park", name: `פארק ${i}` },
    }));
    expect(parseOverpass({ elements }, origin, { maxPerCategory: 4 })).toHaveLength(4);
  });

  it("tolerates a malformed response", () => {
    expect(parseOverpass(null, origin)).toEqual([]);
    expect(parseOverpass({ elements: "x" }, origin)).toEqual([]);
  });

  it("builds a bounded overpass query around the point", () => {
    const query = buildOverpassQuery(origin, 1000);
    expect(query).toContain("around:1000,32.0853,34.7818");
    expect(query).toContain("[out:json]");
    expect(query).toContain('religion"="jewish');
  });

  it("adds the city and country to the geocoding query only when missing", () => {
    expect(geocodeQuery("ערבי נחל 28, תל אביב", "תל אביב")).toBe("ערבי נחל 28, תל אביב, ישראל");
    expect(geocodeQuery("ערבי נחל 28", "תל אביב")).toBe("ערבי נחל 28, תל אביב, ישראל");
  });
});

describe("fetchNearbyPlaces", () => {
  it("falls back to the next server when the first fails, and keeps a good answer", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      sessionStorage: { getItem: () => null, setItem: () => undefined },
      setTimeout,
      clearTimeout,
    });
    const element = { type: "node", id: 1, lat: 32.001, lon: 34.001, tags: { name: "בית ספר", amenity: "school" } };
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ elements: [element] }) });
    vi.stubGlobal("fetch", fetchMock);
    const first = await fetchNearbyPlaces({ lat: 32, lon: 34 });
    expect(first).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const again = await fetchNearbyPlaces({ lat: 32, lon: 34 });
    expect(again).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});

describe("place names in the reader's language", () => {
  const element = (tags: Record<string, string>) => ({ elements: [{ type: "node", id: 1, lat: 32.001, lon: 34.001, tags: { amenity: "school", ...tags } }] });
  const origin = { lat: 32, lon: 34 };

  it("uses the Hebrew, English or French name, falling back to English and then to the local text", () => {
    const tags = { name: "בית ספר", "name:en": "School A", "name:fr": "École A" };
    expect(parseOverpass(element(tags), origin, { lang: "he" })[0].name).toBe("בית ספר");
    expect(parseOverpass(element(tags), origin, { lang: "en" })[0].name).toBe("School A");
    expect(parseOverpass(element(tags), origin, { lang: "fr" })[0].name).toBe("École A");
    expect(parseOverpass(element({ name: "בית ספר", "name:en": "School A" }), origin, { lang: "fr" })[0].name).toBe("School A");
    expect(parseOverpass(element({ name: "בית ספר" }), origin, { lang: "en" })[0].name).toBe("בית ספר");
  });
});
