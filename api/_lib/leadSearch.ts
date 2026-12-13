/** PostgREST "or" filter over the client's name, phone and email; null when nothing searchable is left. */
export function leadSearchFilter(text: string): string | null {
  // Characters that have a meaning inside a filter are dropped, so typed text can never change the query.
  const clean = text.replace(/[,()"'%*\\:]/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length < 2) return null;
  const parts = [`full_name.ilike.*${clean}*`, `email.ilike.*${clean}*`];
  // Phones are matched without the leading 0 or 972, however they were typed.
  if (/^[\d\s+-]+$/.test(clean)) {
    const digits = clean.replace(/\D/g, "").replace(/^(972|0)/, "");
    if (digits.length >= 4) parts.push(`normalized_phone.ilike.*${digits}*`, `phone.ilike.*${digits}*`);
  }
  return parts.join(",");
}
