import type { Apartment, Project } from "../types";

export interface ApartmentRender {
  src: string;
  /** The caption as stored ("דירה 12" or "דירה 12 · סלון"); "" when none. */
  caption: string;
  /** True for the whole-apartment rendering (caption is just "דירה 12"). */
  whole: boolean;
  /** True for a rendering of the type or room count, not of this apartment itself. */
  shared?: boolean;
}

const categories = ["exterior", "interior", "lobby", "surroundings"] as const;

const APARTMENT_LABEL = /^דירה\s+\d+(?:-\d+)?$/;
const TYPE_PATTERNS: Array<[NonNullable<Apartment["apartmentType"]>, RegExp]> = [
  ["garden", /דיר(?:ת|ות)\s*גן/],
  ["penthouse", /פנטה[וא]{1,2}[זס]/],
  ["duplex", /דופלקס/],
];
const ROOMS = /(\d+(?:\.5)?)\s*חדרים/;

type ApartmentKey = Pick<Apartment, "number"> & Partial<Pick<Apartment, "apartmentType" | "rooms">>;

const captionParts = (caption: string) => caption.split("·").map((part) => part.trim()).filter(Boolean);

function typeOf(text: string) {
  return TYPE_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

function roomsOf(text: string) {
  const match = text.match(ROOMS);
  return match ? Number(match[1]) : null;
}

/**
 * The renderings that belong to one apartment, in this order:
 * 1. its own: caption names it ("דירה 12" or "דירה 12 · סלון"), or a manual group named after it.
 *    The whole-apartment rendering comes first.
 * 2. renderings of its type, for a garden apartment, penthouse or duplex ("דירת גן", group "פנטהאוז").
 * 3. for a regular apartment, renderings of apartments with the same number of rooms ("4 חדרים").
 * A rendering that names a specific apartment is never shown with another apartment.
 */
export function apartmentRenders(project: Project | undefined, apartment: ApartmentKey): ApartmentRender[] {
  const number = apartment.number?.trim();
  if (!project || !number) return [];
  const label = `דירה ${number}`;
  const known = new Set(categories.flatMap((category) => project.gallery[category] ?? []));
  const captionOf = (src: string) => project.galleryCaptions?.[src]?.trim() ?? "";

  // Manual group names per rendering, and renderings pinned to a specific apartment.
  const groupNames = new Map<string, string[]>();
  const pinned = new Set<string>();
  for (const group of project.renderGroups ?? []) {
    const name = group.name.trim();
    for (const src of group.images) {
      if (!known.has(src)) continue;
      groupNames.set(src, [...(groupNames.get(src) ?? []), name]);
      if (APARTMENT_LABEL.test(name)) pinned.add(src);
    }
  }
  for (const src of known) {
    if (captionParts(captionOf(src)).some((part) => APARTMENT_LABEL.test(part))) pinned.add(src);
  }

  const isWhole = (src: string, byCaption: boolean) => (project.wholeRenders ? project.wholeRenders.includes(src) : byCaption);
  const own = new Map<string, ApartmentRender>();
  for (const src of known) {
    const caption = captionOf(src);
    const [first, ...rest] = captionParts(caption);
    if (first === label) own.set(src, { src, caption, whole: isWhole(src, rest.length === 0) });
  }
  for (const src of known) {
    if (!own.has(src) && groupNames.get(src)?.includes(label)) {
      const caption = captionOf(src);
      own.set(src, { src, caption, whole: isWhole(src, caption === label) });
    }
  }

  const shared: ApartmentRender[] = [];
  const type = apartment.apartmentType && apartment.apartmentType !== "regular" ? apartment.apartmentType : null;
  const rooms = Number.isFinite(apartment.rooms) && (apartment.rooms ?? 0) > 0 ? apartment.rooms : null;
  for (const src of known) {
    if (own.has(src) || pinned.has(src)) continue;
    const texts = [captionOf(src), ...(groupNames.get(src) ?? [])];
    const renderType = texts.map(typeOf).find(Boolean) ?? null;
    const matches = type
      ? renderType === type
      : renderType === null && rooms !== null && texts.some((text) => roomsOf(text) === rooms);
    if (matches) shared.push({ src, caption: captionOf(src), whole: false, shared: true });
  }

  return [...[...own.values()].sort((a, b) => Number(b.whole) - Number(a.whole)), ...shared];
}

/** What an apartment's page shows: with renderings of its own, the general ones of its type are left out. */
export function displayedRenders(project: Project | undefined, apartment: ApartmentKey): ApartmentRender[] {
  const renders = apartmentRenders(project, apartment);
  const own = renders.filter((render) => !render.shared);
  return own.some((render) => !render.whole) ? own : renders;
}

/** The project's renderings that no apartment page shows (the building, the lobby, general ones), building first. */
export function projectOnlyRenders(project: Project | undefined, apartments: ApartmentKey[]): ApartmentRender[] {
  if (!project) return [];
  const shown = new Set(apartments.flatMap((apartment) => displayedRenders(project, apartment).map((render) => render.src)));
  const building = new Set((project.renderGroups ?? []).filter((group) => group.isBuilding).flatMap((group) => group.images));
  const rank = (render: ApartmentRender) => (building.has(render.src) || /בניין|חוץ/.test(render.caption) ? 0 : 1);
  return [...new Set(categories.flatMap((category) => project.gallery[category] ?? []))]
    .filter((src) => !shown.has(src))
    .map((src) => ({ src, caption: project.galleryCaptions?.[src]?.trim() ?? "", whole: false }))
    .sort((a, b) => rank(a) - rank(b));
}
