import { describe, expect, it } from "vitest";
import { toLightPixel } from "./lightLogo";

describe("toLightPixel", () => {
  it("turns dark ink ivory and keeps its transparency", () => {
    const [r, g, b, a] = toLightPixel(20, 30, 70, 200);
    expect([r, g, b]).toEqual([238, 226, 190]);
    expect(a).toBe(200);
  });
  it("turns light or colored ink gold", () => {
    expect(toLightPixel(230, 180, 90, 255).slice(0, 3)).toEqual([217, 172, 78]);
  });
  it("drops a white paper background", () => {
    expect(toLightPixel(255, 255, 255, 255)[3]).toBe(0);
  });
  it("leaves fully transparent pixels transparent", () => {
    expect(toLightPixel(0, 0, 0, 0)[3]).toBe(0);
  });
});
