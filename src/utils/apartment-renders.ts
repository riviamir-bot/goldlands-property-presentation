import type { Apartment, Project } from "../types";

export interface ApartmentRender {
  src: string;
  /** The caption as stored ("דירה 12" or "דירה 12 · סלון"); "" when none. */
  caption: string;
  /** True for the whole-apartment rendering (caption is just "דירה 12"). */
  whole: boolean;
}

const categories = ["exterior", "interior", "lobby", "surroundings"] as const;

/**
 * The renderings that belong to one apartment: those whose caption names it ("דירה 12" or "דירה 12 · סלון"),
 * and those in a manual group named after it. The whole-apartment rendering comes first.
 */
export function apartmentRenders(project: Project | undefined, apartment: Pick<Apartment, "number">): ApartmentRender[] {
  const number = apartment.number?.trim();
  if (!project || !number) return [];
  const label = `דירה ${number}`;
  const known = new Set(categories.flatMap((category) => project.gallery[category] ?? []));
  const result = new Map<string, ApartmentRender>();

  for (const src of known) {
    const caption = project.galleryCaptions?.[src]?.trim() ?? "";
    const [first, ...rest] = caption.split("·").map((part) => part.trim());
    if (first === label) result.set(src, { src, caption, whole: rest.length === 0 });
  }
  for (const group of project.renderGroups ?? []) {
    if (group.name.trim() !== label) continue;
    for (const src of group.images) {
      if (known.has(src) && !result.has(src)) {
        const caption = project.galleryCaptions?.[src]?.trim() ?? "";
        result.set(src, { src, caption, whole: caption === label });
      }
    }
  }
  return [...result.values()].sort((a, b) => Number(b.whole) - Number(a.whole));
}
