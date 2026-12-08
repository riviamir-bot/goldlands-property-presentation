import { describe, expect, it } from "vitest";
import type { Apartment } from "../types";
import { clampSplit, planApartmentForCaption, wholeApartmentNumber } from "./render-plan";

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

  it("matches the combined penthouse without using either separate apartment's plan", () => {
    const combined = apt("16-17");
    const apartments = [apt("16"), apt("17"), combined];
    expect(wholeApartmentNumber("דירה 16-17")).toBe("16-17");
    expect(planApartmentForCaption("דירה 16-17", apartments)).toBe(combined);
    expect(planApartmentForCaption("דירה 16-17", apartments.slice(0, 2))).toBeNull();
    expect(wholeApartmentNumber("דירה 16-17 · סלון")).toBeNull();
  });
});
