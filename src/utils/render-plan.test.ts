import { describe, expect, it } from "vitest";
import type { Apartment } from "../types";
import { boxFromPixels, clampSplit, planApartmentForCaption, wholeApartmentNumber } from "./render-plan";

const apt = (number: string, extra: Partial<Apartment> = {}) => ({ id: number, number, planAttached: true, planUrl: `https://x/${number}.pdf`, ...extra }) as Apartment;

describe("render-plan", () => {
  it("recognises only whole-apartment captions", () => {
    expect(wholeApartmentNumber("דירה 12")).toBe("12");
    expect(wholeApartmentNumber(" דירה 3 ")).toBe("3");
    expect(wholeApartmentNumber("דירה 12 · סלון")).toBeNull();
    expect(wholeApartmentNumber("הבניין")).toBeNull();
    expect(wholeApartmentNumber(undefined)).toBeNull();
  });

  it("finds the matching apartment only when it has a plan", () => {
    const apartments = [apt("1"), apt("2", { planAttached: false, planUrl: undefined })];
    expect(planApartmentForCaption("דירה 1", apartments)?.number).toBe("1");
    expect(planApartmentForCaption("דירה 2", apartments)).toBeNull();
    expect(planApartmentForCaption("דירה 9", apartments)).toBeNull();
    expect(planApartmentForCaption("דירה 1", undefined)).toBeNull();
  });

  it("keeps the slider inside the frame", () => {
    expect(clampSplit(-5)).toBe(0);
    expect(clampSplit(140)).toBe(100);
    expect(clampSplit(37)).toBe(37);
    expect(clampSplit(Number.NaN)).toBe(50);
  });

  it("finds the apartment inside a flat background", () => {
    const w = 100, h = 50;
    const data = new Uint8ClampedArray(w * h * 4).fill(200);
    for (let y = 10; y < 40; y++) for (let x = 30; x < 80; x++) data.set([240, 230, 210, 255], (y * w + x) * 4);
    const box = boxFromPixels(data, w, h);
    expect(box).toEqual({ x: 0.3, y: 0.2, w: 0.5, h: 0.6 });
    expect(boxFromPixels(new Uint8ClampedArray(w * h * 4).fill(200), w, h)).toBeNull();
  });
});
