import type { FacadeConfig } from "../data/facades";

export interface DrawingPath {
  d: string;
  kind: "main" | "strong" | "thin";
  glass?: boolean;
  delay: number;
}

type Pt = [number, number];

/** Gold architectural line drawing of the building, derived from the same perspective model as the floor bands. */
export function buildDrawing(config: FacadeConfig): DrawingPath[] {
  const d = config.drawing!;
  const out: DrawingPath[] = [];
  let n = 0;
  const y = (yc: number, x: number): Pt => [x, yc + (d.horizonY - yc) * (x <= d.cornerX ? d.leftSlope * (d.cornerX - x) : d.rightSlope * (x - d.cornerX))];
  const add = (pts: Pt[], kind: DrawingPath["kind"] = "main", glass = false, close = false) => {
    out.push({ d: `M${pts.map(([px, py]) => `${px.toFixed(0)},${py.toFixed(0)}`).join(" L")}${close ? "Z" : ""}`, kind, glass, delay: (n++ % 40) * 40 });
  };
  const S = d.slabs;
  const T = d.slabHeight;
  const roof = S[8] - T - 12;
  const cx = d.cornerX;

  add([y(roof, d.leftEdge), [cx, roof], y(roof, d.rightEdge)], "strong");
  add([y(roof + 8, d.leftEdge), y(S[1], d.leftEdge)]);
  add([y(roof, d.rightEdge), y(S[1] + 6, d.rightEdge)]);
  add([[cx, roof], [cx, S[0]]], "strong");

  for (let i = 1; i <= 8; i++) {
    const bottom = S[i];
    const top = bottom - T;
    add([y(top, d.leftBalconyEdge), [cx, top], [cx, bottom], y(bottom, d.leftBalconyEdge)], "strong", true, true);
    add([y(bottom, d.leftEdge), y(bottom, d.leftBalconyEdge)], "thin");
    add([y(top, d.leftEdge), y(top, d.leftBalconyEdge)], "thin");
    add([[cx, bottom], y(bottom, d.rightEdge)], "thin");
    add([[cx, top], y(top, d.rightEdge)], "thin");
  }

  for (let f = 1; f <= 7; f++) {
    const glassTop = S[f + 1] + 6;
    const glassBottom = S[f] - T - 6;
    [425, 468, 512, 556, 600].forEach((x) => add([y(glassTop, x), y(glassBottom, x)], "thin"));
    add([y(glassBottom - 48, 425), y(glassBottom - 48, 600)], "thin");
    add([y(glassBottom - 4, 425), y(glassBottom - 4, 600)], "thin");
    add([y(glassTop + 14, 425), y(glassTop + 14, 600)], "thin");
    d.rightWindows.forEach((x, k) => {
      const w = k < 2 ? 5 : 6;
      const wt = glassTop + (k < 2 ? 4 : 22);
      const wb = glassBottom - (k < 2 ? 2 : 10);
      add([y(wt, x - w), y(wt, x + w), y(wb, x + w), y(wb, x - w)], "thin", true, true);
    });
    add([y(glassTop + 56, 378), y(glassTop + 56, 412), y(glassBottom - 34, 412), y(glassBottom - 34, 378)], "thin", true, true);
  }

  add([y(S[0], 440), y(S[0], 880)], "strong");
  [452, 478].forEach((x) => add([y(S[1], x), y(S[0], x)]));
  [490, 540, 600, 640, 700, 770].forEach((x) => add([y(S[1] + 8, x), y(S[0], x)], "thin"));
  add([y(S[1] + 8, 490), y(S[1] + 8, 600)], "thin");

  add(d.penthouse, "strong");
  add([[600, 250], [600, 330]], "thin");
  add([[672, 165], [672, 262]], "thin");
  add([[812, 262], [812, 360]], "thin");
  add([[424, 268], [540, 234], [540, 306], [424, 330]], "thin", true, true);
  [[684, 226], [716, 230], [748, 240]].forEach(([px, py]) => add([[px, py], [px + 9, py], [px + 9, py + 44], [px, py + 44]], "thin", true, true));
  return out;
}
