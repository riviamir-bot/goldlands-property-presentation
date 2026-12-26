import { describe, expect, it } from "vitest";
import type { Project } from "../types";
import { projectOnlyRenders } from "./apartment-renders";

const project = {
  gallery: { exterior: [], interior: ["own", "lobby", "shared", "tower"], lobby: [], surroundings: [] },
  galleryCaptions: { own: "דירה 16 · סלון", lobby: "לובי", shared: "פנטהאוז 01", tower: "הבניין" },
} as unknown as Project;

describe("projectOnlyRenders", () => {
  it("keeps every rendering that no apartment page shows, the building first", () => {
    const rest = projectOnlyRenders(project, [{ number: "16", apartmentType: "penthouse", rooms: 5 }]);
    expect(rest.map((render) => render.src)).toEqual(["tower", "lobby", "shared"]);
  });
});
