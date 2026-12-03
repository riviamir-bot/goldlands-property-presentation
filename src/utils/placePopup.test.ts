import { describe, expect, it } from "vitest";
import type { NearbyPlace } from "../services/geo";
import { escapeHtml } from "./html";
import { placeDirectionsUrl, placePopupHtml } from "./placePopup";

const t = ((key: string, params?: Record<string, string | number>) => {
  const map: Record<string, string> = {
    "poiKind.synagogue": "Synagogue",
    "poi.education": "Education",
    "map.navigateTo": "Directions",
  };
  if (key === "map.walk") return `${params?.min} min walk`;
  if (key === "map.distance") return `${params?.m} m`;
  return map[key] ?? key;
}) as never;

const place: NearbyPlace = { id: "node/1", name: "בית כנסת <b>", category: "synagogues", kind: "synagogue", address: "הרצל 5", description: "בית כנסת ותיק", lat: 32.1, lon: 34.8, distance: 240, walkMinutes: 3 };

describe("placePopupHtml", () => {
  it("shows name, kind, address, description, distance and a directions link, escaping map text", () => {
    const html = placePopupHtml(place, t);
    expect(html).toContain("בית כנסת &lt;b&gt;");
    expect(html).not.toContain("<b>");
    expect(html).toContain("Synagogue");
    expect(html).toContain("הרצל 5");
    expect(html).toContain("בית כנסת ותיק");
    expect(html).toContain("3 min walk · 240 m");
    expect(html).toContain(`href="${escapeHtml(placeDirectionsUrl(place))}"`);
  });

  it("falls back to the category and leaves out missing details", () => {
    const html = placePopupHtml({ ...place, kind: undefined, category: "education", address: undefined, description: undefined }, t);
    expect(html).toContain("Education");
    expect(html).not.toContain("map-popup__address");
    expect(html).not.toContain("map-popup__description");
  });
});
