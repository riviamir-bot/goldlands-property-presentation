import { describe, expect, it } from "vitest";
import type { Project } from "../types";
import { apartmentRenders } from "./apartment-renders";

const project = {
  gallery: { exterior: ["a.jpg"], interior: ["b.jpg", "c.jpg", "d.jpg", "e.jpg"], lobby: [], surroundings: [] },
  galleryCaptions: { "a.jpg": "הבניין", "b.jpg": "דירה 12 · סלון", "c.jpg": "דירה 12", "d.jpg": "דירה 120", "e.jpg": "" },
  renderGroups: [{ id: "g", name: "דירה 12", isBuilding: false, images: ["e.jpg", "missing.jpg"] }],
} as unknown as Project;

describe("apartmentRenders", () => {
  it("finds the apartment's renderings, whole-apartment first, without mixing up 12 and 120", () => {
    expect(apartmentRenders(project, { number: "12" })).toEqual([
      { src: "c.jpg", caption: "דירה 12", whole: true },
      { src: "b.jpg", caption: "דירה 12 · סלון", whole: false },
      { src: "e.jpg", caption: "", whole: false },
    ]);
  });
  it("returns nothing without a project or number, or when none match", () => {
    expect(apartmentRenders(undefined, { number: "12" })).toEqual([]);
    expect(apartmentRenders(project, { number: "" })).toEqual([]);
    expect(apartmentRenders(project, { number: "7" })).toEqual([]);
  });
});
