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

describe("apartmentRenders by apartment type and rooms", () => {
  const typed = {
    gallery: { exterior: [], interior: ["g1.png", "g2.png", "p1.png", "r4.jpg", "r3.png", "w1.png", "x.png"], lobby: [], surroundings: [] },
    galleryCaptions: { "g1.png": "דירת גן", "g2.png": "", "p1.png": "פנטהאוז", "r4.jpg": "דירת 4 חדרים", "r3.png": "", "w1.png": "דירה 1", "x.png": "דירה 9 · דירת גן" },
    renderGroups: [
      { id: "1", name: "דירת גן", isBuilding: false, images: ["g1.png", "g2.png"] },
      { id: "2", name: "דירות 3 חדרים", isBuilding: false, images: ["r3.png"] },
    ],
  } as unknown as Project;

  it("adds the type renderings to a garden apartment, after its own", () => {
    expect(apartmentRenders(typed, { number: "1", apartmentType: "garden", rooms: 4 }).map((r) => r.src)).toEqual(["w1.png", "g1.png", "g2.png"]);
  });
  it("adds penthouse renderings to a penthouse only", () => {
    expect(apartmentRenders(typed, { number: "16", apartmentType: "penthouse", rooms: 4 }).map((r) => r.src)).toEqual(["p1.png"]);
  });
  it("adds same-rooms renderings to a regular apartment, never type renderings", () => {
    expect(apartmentRenders(typed, { number: "2", apartmentType: "regular", rooms: 4 }).map((r) => r.src)).toEqual(["r4.jpg"]);
    expect(apartmentRenders(typed, { number: "3", apartmentType: "regular", rooms: 3 }).map((r) => r.src)).toEqual(["r3.png"]);
  });
  it("never shares a rendering that names a specific apartment", () => {
    expect(apartmentRenders(typed, { number: "5", apartmentType: "garden" }).map((r) => r.src)).not.toContain("x.png");
  });
});
