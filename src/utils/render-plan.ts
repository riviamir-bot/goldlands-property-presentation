import type { Apartment } from "../types";

/** Caption of a whole-apartment rendering is just "דירה 12" (a room or view adds " · סלון" etc.). */
const WHOLE_APARTMENT = /^דירה\s+(\d+)$/;

/** The apartment number a whole-apartment rendering belongs to, or null for any other rendering. */
export function wholeApartmentNumber(caption: string | undefined) {
  return caption?.trim().match(WHOLE_APARTMENT)?.[1] ?? null;
}

/** The apartment (with a plan attached) that a rendering with this caption can be compared against. */
export function planApartmentForCaption(caption: string | undefined, apartments: Apartment[] | undefined) {
  const number = wholeApartmentNumber(caption);
  if (!number || !apartments) return null;
  return apartments.find((apartment) => apartment.number === number && apartment.planAttached && apartment.planUrl) ?? null;
}

/** Slider position (percent of the frame width the rendering covers), kept inside 0-100. */
export function clampSplit(percent: number) {
  if (!Number.isFinite(percent)) return 50;
  return Math.min(100, Math.max(0, percent));
}

/** A rectangle as fractions (0-1) of the frame. */
export type Box = { x: number; y: number; w: number; h: number };
export const FULL_BOX: Box = { x: 0, y: 0, w: 1, h: 1 };

/**
 * Finds the apartment inside a rendering: everything that differs from the background colour
 * (taken from the image's border). Returns null when it can't be measured (e.g. the image blocks pixel access).
 */
export function measureRenderBox(image: HTMLImageElement): Box | null {
  try {
    const scale = Math.min(1, 480 / image.naturalWidth);
    const w = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, w, h);
    const { data } = context.getImageData(0, 0, w, h);
    return boxFromPixels(data, w, h);
  } catch {
    return null;
  }
}

/** Pure part of measureRenderBox: RGBA pixels in, apartment box out (null when nothing stands out). */
export function boxFromPixels(data: ArrayLike<number>, w: number, h: number, tolerance = 30): Box | null {
  const border: number[][] = [[], [], []];
  const at = (x: number, y: number) => (y * w + x) * 4;
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) for (let c = 0; c < 3; c++) border[c].push(data[at(x, y) + c]);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) for (let c = 0; c < 3; c++) border[c].push(data[at(x, y) + c]);
  const bg = border.map((values) => values.sort((a, b) => a - b)[values.length >> 1]);
  const columns = new Uint16Array(w);
  const rows = new Uint16Array(h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = at(x, y);
      if (Math.max(Math.abs(data[i] - bg[0]), Math.abs(data[i + 1] - bg[1]), Math.abs(data[i + 2] - bg[2])) > tolerance) {
        columns[x]++;
        rows[y]++;
      }
    }
  }
  const first = (counts: Uint16Array, min: number) => counts.findIndex((count) => count >= min);
  const last = (counts: Uint16Array, min: number) => {
    for (let i = counts.length - 1; i >= 0; i--) if (counts[i] >= min) return i;
    return -1;
  };
  const x0 = first(columns, 3), x1 = last(columns, 3), y0 = first(rows, 3), y1 = last(rows, 3);
  if (x0 < 0 || y0 < 0 || x1 <= x0 || y1 <= y0) return null;
  const box = { x: x0 / w, y: y0 / h, w: (x1 + 1 - x0) / w, h: (y1 + 1 - y0) / h };
  // An "apartment" covering nearly nothing or everything means the background guess failed.
  return box.w * box.h < 0.05 || box.w * box.h > 0.98 ? null : box;
}
