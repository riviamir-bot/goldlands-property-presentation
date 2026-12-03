export type ShareScopeChoice = "project" | "all" | "selected";

/** What the share dialog sends for the chosen scope. "selected" needs at least one extra project ticked. */
export function buildScopeInput(
  scope: ShareScopeChoice,
  ticked: ReadonlySet<string>,
): { ok: true; input: { scope: ShareScopeChoice; projectIds?: string[] } } | { ok: false } {
  if (scope !== "selected") return { ok: true, input: { scope } };
  if (ticked.size === 0) return { ok: false };
  return { ok: true, input: { scope, projectIds: [...ticked] } };
}
