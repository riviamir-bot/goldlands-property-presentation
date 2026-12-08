import type { Apartment } from "../types";

/** Caption of a whole-apartment rendering is just "דירה 12" (a room or view adds " · סלון" etc.). */
const WHOLE_APARTMENT = /^דירה\s+(\d+(?:-\d+)?)$/;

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
