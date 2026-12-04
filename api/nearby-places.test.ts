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
