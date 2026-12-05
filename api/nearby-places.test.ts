import { describe, expect, it } from "vitest";
import { overpassQuery, parseCoordinate } from "./nearby-places";

describe("nearby-places", () => {
  it("accepts coordinates inside Israel and rounds them to 4 decimals", () => {
    expect(parseCoordinate("32.058612", 29.3, 33.6)).toBe(32.0586);
    expect(parseCoordinate(["34.76861"], 34.1, 36)).toBe(34.7686);
  });
  it("rejects missing, non-numeric and out-of-range coordinates", () => {
    expect(parseCoordinate(undefined, 29.3, 33.6)).toBeNull();
    expect(parseCoordinate("abc", 29.3, 33.6)).toBeNull();
    expect(parseCoordinate("48.85", 29.3, 33.6)).toBeNull();
  });
  it("asks for the schools, parks and stops around the point", () => {
    const query = overpassQuery(32.0586, 34.7686);
    expect(query).toContain("around:1000,32.0586,34.7686");
    expect(query).toContain("bus_stop");
  });
});

describe("nearby-places handler", () => {
  const makeResponse = () => {
    const headers: Record<string, string> = {};
    const out = { code: 0, body: undefined as unknown, headers };
    const res = {
      setHeader: (k: string, v: string) => void (headers[k] = v),
      status: (code: number) => {
        out.code = code;
        return res;
      },
      json: (body: unknown) => {
        out.body = body;
        return res;
      },
    };
    return { res: res as never, out };
  };

  it("skips a server that answers an XML error, returns the next one's list and lets the CDN cache it", async () => {
    const { vi } = await import("vitest");
    const { default: handler } = await import("./nearby-places");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => Promise.reject(new SyntaxError("xml")) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ elements: [{ id: 1 }] }) });
    vi.stubGlobal("fetch", fetchMock);
    const { res, out } = makeResponse();
    await handler({ method: "GET", query: { lat: "32.0586", lon: "34.7686" } } as never, res);
    expect(out.code).toBe(200);
    expect(out.body).toEqual({ elements: [{ id: 1 }] });
    expect(out.headers["Cache-Control"]).toContain("s-maxage=2592000");
    vi.unstubAllGlobals();
  });

  it("answers 502 without caching when every server fails", async () => {
    const { vi } = await import("vitest");
    const { default: handler } = await import("./nearby-places");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const { res, out } = makeResponse();
    await handler({ method: "GET", query: { lat: "32.0586", lon: "34.7686" } } as never, res);
    expect(out.code).toBe(502);
    expect(out.headers["Cache-Control"]).toBe("no-store");
    vi.unstubAllGlobals();
  });
});

describe("geoapifyToElements", () => {
  it("turns Geoapify places into elements that carry the OpenStreetMap tags", async () => {
    const { geoapifyToElements } = await import("./nearby-places");
    const elements = geoapifyToElements({
      features: [
        { properties: { name: "בית ספר א", lat: 32.06, lon: 34.77, datasource: { raw: { amenity: "school", osm_type: "n", osm_id: 7 } } } },
        { properties: { lat: 32.06, lon: 34.77, datasource: { raw: { amenity: "school" } } } },
      ],
    });
    expect(elements).toEqual([{ type: "node", id: 7, lat: 32.06, lon: 34.77, tags: { amenity: "school", osm_type: "n", name: "בית ספר א" } }]);
    expect(geoapifyToElements({})).toBeNull();
  });
});
