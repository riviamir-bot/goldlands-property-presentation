import { describe, expect, it } from "vitest";
import { isWholeApartmentRender, renderCaption } from "../../api/_lib/renderCaption";
import type { Project } from "../types";
import { apartmentRenders } from "./apartment-renders";

describe("whole-apartment rendering", () => {
  it("is told apart from a numbered room view by its file name", () => {
    const room = "התבור 33 - דירה 17 - 01.png";
    const whole = "התבור 33 - דירה 17 - הדמיית דירה שלמה.png";
    expect(renderCaption(room, "התבור 33")).toBe(renderCaption(whole, "התבור 33"));
    expect([isWholeApartmentRender(room), isWholeApartmentRender(whole)]).toEqual([false, true]);
    const project = {
      gallery: { exterior: ["room", "all"], interior: [], lobby: [], surroundings: [] },
      galleryCaptions: { room: "דירה 17", all: "דירה 17" },
      wholeRenders: ["all"],
    } as unknown as Project;
    expect(apartmentRenders(project, { number: "17" }).map((item) => [item.src, item.whole])).toEqual([["all", true], ["room", false]]);
  });
});
