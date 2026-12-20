import { describe, expect, it } from "vitest";
import { FACADES } from "../data/facades";
import { buildDrawing } from "./facadeDrawing";

describe("facade drawing", () => {
  const config = Object.values(FACADES)[0];

  it("draws every path with finite numbers", () => {
    const paths = buildDrawing(config);
    expect(paths.length).toBeGreaterThan(100);
    for (const path of paths) expect(path.d).not.toMatch(/NaN|undefined|Infinity/);
  });

  it("has a band for the ground floor, floors 1 to 8", () => {
    expect(Object.keys(config.bands).sort()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "ground"]);
  });
});
