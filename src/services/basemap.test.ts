import { describe, expect, it } from "vitest";
import { labelExpression, localizeStyle } from "./basemap";

describe("localizeStyle", () => {
  it("points every label layer at the reader's language and leaves other layers alone", () => {
    const style = localizeStyle(
      {
        layers: [
          { type: "fill" },
          { type: "symbol", layout: { "text-field": ["get", "name"], "text-size": 12 } },
          { type: "symbol", layout: { "icon-image": "pin" } },
        ],
      },
      "fr",
    );
    expect(style.layers?.[0]).toEqual({ type: "fill" });
    expect(style.layers?.[1].layout?.["text-field"]).toEqual(labelExpression("fr"));
    expect(style.layers?.[1].layout?.["text-size"]).toBe(12);
    expect(style.layers?.[2].layout).toEqual({ "icon-image": "pin" });
  });

  it("falls back from French to English to the local name", () => {
    const keys = (labelExpression("fr").slice(1) as string[][]).map((entry) => entry[1]);
    expect(keys.indexOf("name_fr")).toBeLessThan(keys.indexOf("name_en"));
    expect(keys[keys.length - 1]).toBe("name");
    expect(labelExpression("en")).not.toContainEqual(["get", "name_fr"]);
  });
});
