import { describe, expect, it } from "vitest";
import { apartmentTitle } from "./apartmentTitle";

const t = ((key: string, params?: Record<string, string | number>) =>
  ({ "apartment.title": `Apartment ${params?.n}`, "field.rooms": "rooms", "field.floor": "Floor", "apartment.type.garden": "Garden apartment", "apartment.type.penthouse": "Penthouse" })[key] ?? key) as never;

describe("apartmentTitle", () => {
  it("shows number, rooms and floor", () => {
    expect(apartmentTitle(t, { number: "12", rooms: 4, floor: 3 })).toBe("Apartment 12 · 4 rooms · Floor 3");
  });
  it("puts garden apartment or penthouse first, and ignores a regular type", () => {
    expect(apartmentTitle(t, { number: "3", rooms: 4, floor: 0, apartmentType: "garden" })).toBe("Garden apartment · Apartment 3 · 4 rooms");
    expect(apartmentTitle(t, { number: "16", rooms: 5, floor: 9, apartmentType: "penthouse" })).toBe("Penthouse · Apartment 16 · 5 rooms · Floor 9");
    expect(apartmentTitle(t, { number: "2", rooms: 3, floor: 1, apartmentType: "regular" })).toBe("Apartment 2 · 3 rooms · Floor 1");
  });
  it("keeps half rooms and leaves out missing details", () => {
    expect(apartmentTitle(t, { number: "7", rooms: 3.5, floor: 0 })).toBe("Apartment 7 · 3.5 rooms");
    expect(apartmentTitle(t, { number: "", rooms: 0, floor: 0 })).toBe("Apartment —");
  });
});
