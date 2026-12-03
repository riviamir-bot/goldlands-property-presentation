/** Keeps drawn plans so opening the same plan again (or in the compare view) is instant. */
export interface PlanDrawing {
  /** Quick low-resolution picture, shown while the sharp one is still being drawn. */
  preview?: string;
  /** The final sharp picture. */
  full: string;
}

export interface PlanCache {
  /** Resolves with the sharp picture; `onPreview` is called with the quick one if it comes first. */
  get(url: string, onPreview?: (objectUrl: string) => void): Promise<string>;
}

/**
 * `render` draws one plan: it reports the quick preview through its second argument and resolves to the
 * sharp picture. Concurrent requests share one drawing, a failed drawing is forgotten (so a retry can work),
 * and the least recently used plans beyond `max` are released.
 */
export function createPlanCache(
  render: (url: string, onPreview: (objectUrl: string) => void) => Promise<string>,
  release: (objectUrl: string) => void,
  max = 12,
): PlanCache {
  interface Entry {
    full: Promise<string>;
    preview?: string;
    listeners: Set<(objectUrl: string) => void>;
  }
  const entries = new Map<string, Entry>();

  return {
    get(url, onPreview) {
      let entry = entries.get(url);
      if (entry) {
        entries.delete(url);
        entries.set(url, entry); // most recently used goes last
      } else {
        const created: Entry = { listeners: new Set(), full: undefined as unknown as Promise<string> };
        created.full = render(url, (objectUrl) => {
          created.preview = objectUrl;
          created.listeners.forEach((listener) => listener(objectUrl));
        });
        created.full.catch(() => {
          if (entries.get(url) === created) entries.delete(url);
          if (created.preview) release(created.preview);
        });
        entries.set(url, created);
        entry = created;
        while (entries.size > max) {
          const oldest = entries.keys().next().value as string;
          const evicted = entries.get(oldest)!;
          entries.delete(oldest);
          if (evicted.preview) release(evicted.preview);
          void evicted.full.then(release, () => undefined);
        }
      }
      if (onPreview) {
        if (entry.preview) onPreview(entry.preview);
        else entry.listeners.add(onPreview);
      }
      return entry.full;
    },
  };
}
