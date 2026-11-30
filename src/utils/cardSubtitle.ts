const normalize = (value: string) => value.replace(/[,\s]+/g, " ").trim();

/** The line under a project's name on its card: the address and city, without repeating what the name already says. */
export function cardSubtitle(name: string, location: string, city: string): string {
  const title = normalize(name);
  const place = normalize(location);
  if (!place) return normalize(city) && !title.includes(normalize(city)) ? normalize(city) : "";
  if (!place.startsWith(title)) return location;
  const rest = place.slice(title.length).trim();
  if (/^\d/.test(rest)) return location; // the name is only part of the address (e.g. "ערבי נחל" / "ערבי נחל 28")
  return rest;
}
