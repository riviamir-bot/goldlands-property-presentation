import { describe, expect, it } from "vitest";
import { PLAN_CAMERAS } from "../data/planCameras";
import { planCameras, previewSide } from "./planCameras";

const sets = [
  {
    plan: "plan-1",
    cameras: [
      { render: "aaa", label: "סלון", x: 0.2, y: 0.3, angle: 0 },
      { render: "bbb", label: "מטבח", x: 0.4, y: 0.5, angle: 90 },
    ],
  },
];

describe("planCameras", () => {
  it("links each camera to its rendering", () => {
    const result = planCameras("https://x/plan-1.pdf?token=1", ["https://x/bbb-2.jpg", "https://x/aaa-1.jpg"], sets);
    expect(result.map((item) => item.src)).toEqual(["https://x/aaa-1.jpg", "https://x/bbb-2.jpg"]);
  });

  it("drops a camera whose rendering was replaced or removed", () => {
    expect(planCameras("https://x/plan-1.pdf", ["https://x/aaa-1.jpg"], sets)).toHaveLength(1);
  });

  it("shows no cameras on another or a replaced plan", () => {
    expect(planCameras("https://x/plan-2.pdf", ["https://x/aaa-1.jpg"], sets)).toEqual([]);
    expect(planCameras(undefined, ["https://x/aaa-1.jpg"], sets)).toEqual([]);
  });

  it("keeps every configured point inside the plan and unique", () => {
    for (const set of PLAN_CAMERAS) {
      expect(new Set(set.cameras.map((item) => item.render)).size).toBe(set.cameras.length);
      for (const camera of set.cameras) {
        expect(camera.x > 0 && camera.x < 1 && camera.y > 0 && camera.y < 1).toBe(true);
      }
    }
  });
});

describe("previewSide", () => {
  it("stays out of the camera's view", () => {
    expect(previewSide({ y: 0.4, angle: -80 })).toBe("below");
    expect(previewSide({ y: 0.7, angle: -80 })).toBe("low");
    expect(previewSide({ y: 0.7, angle: 80 })).toBe("above");
    expect(previewSide({ y: 0.3, angle: 80 })).toBe("beside");
  });
});
