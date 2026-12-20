/** A project whose real building render drives the floor picker. Floor lines are hand-calibrated on the render (pixel coordinates of the image), so no database change is needed. */
export interface FacadeConfig {
  /** No calibrated floor lines: floors are picked on the rail and the panel only. */
  generic?: boolean;
  /** x (image pixels) of the floor-number rail; default 200 px from the right edge. */
  railX?: number;
  image: string;
  width: number;
  height: number;
  /** Floor key (same keys as the apartments screen: "ground", "1" ... ) to the polygon that covers that floor on the render. */
  bands: Record<string, string>;
  /** x positions (image pixels) where apartment pins sit, by number of apartments on the floor. */
  pins: Record<string, number[]>;
  /** Perspective model used for the architectural drawing. */
  drawing?: {
    horizonY: number;
    cornerX: number;
    leftSlope: number;
    rightSlope: number;
    leftEdge: number;
    leftBalconyEdge: number;
    rightEdge: number;
    slabHeight: number;
    /** y of each slab underside at the corner, from the ground (index 0) up to the roof. */
    slabs: number[];
    rightWindows: number[];
    penthouse: [number, number][];
  };
}

const D = { horizonY: 985, cornerX: 600, leftSlope: 0.00051, rightSlope: 0.000807, leftEdge: 370, leftBalconyEdge: 425, rightEdge: 915, slabHeight: 36 };
const SLABS = [1168, 1097, 984, 881, 769, 650, 537, 420, 305];

function at(yc: number, x: number) {
  const k = x <= D.cornerX ? D.leftSlope * (D.cornerX - x) : D.rightSlope * (x - D.cornerX);
  return yc + (D.horizonY - yc) * k;
}

function band(floorIndex: number) {
  const top = SLABS[floorIndex + 1];
  const bottom = SLABS[floorIndex];
  const pts: [number, number][] = [
    [D.leftEdge, at(top, D.leftEdge)],
    [D.cornerX, top],
    [D.rightEdge, at(top, D.rightEdge)],
    [D.rightEdge, at(bottom, D.rightEdge)],
    [D.cornerX, bottom],
    [D.leftEdge, at(bottom, D.leftEdge)],
  ];
  return pts.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(" ");
}

const PENTHOUSE: [number, number][] = [[406, 266], [531, 190], [570, 210], [672, 165], [812, 262], [860, 300], [860, 392], [600, 250], [406, 350]];

const bands: Record<string, string> = { ground: band(0), "8": PENTHOUSE.map(([x, y]) => `${x},${y}`).join(" ") };
for (let floor = 1; floor <= 7; floor++) bands[String(floor)] = band(floor);

export const FACADES: Record<string, FacadeConfig> = {
  // Arvei Nahal 28
  "7a50f821-d3b7-4c14-a512-340730023ee2": {
    image: "/facades/arvei-nahal-28.jpg",
    width: 1243,
    height: 1266,
    bands,
    pins: { "1": [600], "2": [480, 740] },
    drawing: { ...D, slabs: SLABS, rightWindows: [694, 738, 776, 800, 830, 862, 886], penthouse: PENTHOUSE },
  },
};

/** Vertical middle of a floor's band at x, read from its polygon (top edge = first two points, bottom edge = next two). */
function polygonCenter(points: string, x: number) {
  const p = points.split(" ").map((pair) => pair.split(",").map(Number) as [number, number]);
  const at = (a: [number, number], b: [number, number]) => (b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  if (p.length < 4) return p[0]?.[1] ?? 0;
  return (at(p[0], p[1]) + at(p[3], p[2])) / 2;
}

export function bandCenter(config: FacadeConfig, key: string, x: number) {
  if (!config.drawing) return polygonCenter(config.bands[key], x);
  const index = key === "ground" ? 0 : Number(key);
  if (index >= 8) return 300 + (x - 600) * 0.3;
  const d = config.drawing;
  const k = (y: number) => y + (d.horizonY - y) * (x <= d.cornerX ? d.leftSlope * (d.cornerX - x) : d.rightSlope * (x - d.cornerX));
  return (k(d.slabs[index]) + k(d.slabs[index + 1])) / 2;
}

/** A project without a calibrated render: its hero image with a plain floor rail. */
export function genericFacade(image: string, width: number, height: number): FacadeConfig {
  return {
    generic: true,
    image,
    width,
    height,
    bands: new Proxy({}, { get: () => "0,0 1,0 1,1" }) as Record<string, string>,
    pins: {},
    drawing: { ...D, slabs: SLABS, rightWindows: [], penthouse: PENTHOUSE },
  };
}

/**
 * Calibrated renders for new projects: drop `src/data/facades/<project id>.json` (made by tools/calibrate_facade.py) and the project
 * gets the floor-by-floor picker on its render, with no code change.
 */
const calibrated = import.meta.glob("./facades/*.json", { eager: true, import: "default" }) as Record<string, FacadeConfig>;
for (const [path, config] of Object.entries(calibrated)) {
  const id = path.replace(/^.*\//, "").replace(/\.json$/, "");
  FACADES[id] = config;
}
