/** Keeps drawn plans so opening the same plan again (or in the compare view) is instant. */
export interface PlanCache {
  get(url: string): Promise<string>;
}

/**
 * `render` draws one plan and resolves to an object URL. Concurrent requests share one drawing,
 * a failed drawing is forgotten (so a retry can work), and the oldest plans beyond `max` are released.
 */
export function createPlanCache(
  render: (url: string) => Promise<string>,
  release: (objectUrl: string) => void,
  max = 12,
): PlanCache {
  const entries = new Map<string, Promise<string>>();

  return {
    get(url) {
      const existing = entries.get(url);
      if (existing) {
        entries.delete(url);
        entries.set(url, existing); // most recently used goes last
        return existing;
      }
      const pending = render(url);
      entries.set(url, pending);
      pending.catch(() => {
        if (entries.get(url) === pending) entries.delete(url);
      });
      while (entries.size > max) {
        const oldest = entries.keys().next().value as string;
        const evicted = entries.get(oldest)!;
        entries.delete(oldest);
        void evicted.then(release, () => undefined);
      }
      return pending;
    },
  };
}
