import { describe, expect, it } from "vitest";
import { apartmentTitle } from "./apartmentTitle";

const t = ((key: string, params?: Record<string, string | number>) =>
  ({ "apartment.title": `Apartment ${params?.n}`, "field.rooms": "rooms", "field.floor": "Floor" })[key] ?? key) as never;

describe("apartmentTitle", () => {
  it("shows number, rooms and floor", () => {
    expect(apartmentTitle(t, { number: "12", rooms: 4, floor: 3 })).toBe("Apartment 12 · 4 rooms · Floor 3");
  });
  it("keeps half rooms and leaves out missing details", () => {
    expect(apartmentTitle(t, { number: "7", rooms: 3.5, floor: 0 })).toBe("Apartment 7 · 3.5 rooms");
    expect(apartmentTitle(t, { number: "", rooms: 0, floor: 0 })).toBe("Apartment —");
  });
});
