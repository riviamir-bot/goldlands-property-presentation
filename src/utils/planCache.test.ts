import { describe, expect, it, vi } from "vitest";
import { createPlanCache } from "./planCache";

const draw = (log?: (url: string) => void) => async (url: string, onPreview: (u: string) => void) => {
  log?.(url);
  onPreview(`preview:${url}`);
  return `blob:${url}`;
};

describe("createPlanCache", () => {
  it("draws a plan once for repeated and concurrent requests", async () => {
    const render = vi.fn(draw());
    const cache = createPlanCache(render, vi.fn());
    const [a, b] = await Promise.all([cache.get("a.pdf"), cache.get("a.pdf")]);
    expect(a).toBe("blob:a.pdf");
    expect(b).toBe("blob:a.pdf");
    await cache.get("a.pdf");
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("gives the quick preview first, also to a later request for the same plan", async () => {
    let finish!: (value: string) => void;
    const render = vi.fn((_url: string, onPreview: (u: string) => void) => {
      onPreview("preview:a");
      return new Promise<string>((resolve) => (finish = resolve));
    });
    const cache = createPlanCache(render, vi.fn());
    const first = vi.fn();
    const second = vi.fn();
    const pending = cache.get("a", first);
    cache.get("a", second);
    expect(first).toHaveBeenCalledWith("preview:a");
    expect(second).toHaveBeenCalledWith("preview:a");
    finish("blob:a");
    await expect(pending).resolves.toBe("blob:a");
  });

  it("forgets a failed drawing so a retry draws again, and releases its preview", async () => {
    const release = vi.fn();
    const render = vi
      .fn()
      .mockImplementationOnce(async (_u: string, onPreview: (u: string) => void) => {
        onPreview("preview:a");
        throw new Error("boom");
      })
      .mockResolvedValueOnce("blob:ok");
    const cache = createPlanCache(render, release);
    await expect(cache.get("a.pdf")).rejects.toThrow("boom");
    await expect(cache.get("a.pdf")).resolves.toBe("blob:ok");
    expect(render).toHaveBeenCalledTimes(2);
    expect(release).toHaveBeenCalledWith("preview:a");
  });

  it("releases the least recently used plan (both pictures) beyond the limit", async () => {
    const release = vi.fn();
    const cache = createPlanCache(draw(), release, 2);
    await cache.get("a");
    await cache.get("b");
    await cache.get("a"); // a is now newest, b is oldest
    await cache.get("c");
    await Promise.resolve();
    await Promise.resolve();
    expect(release).toHaveBeenCalledWith("preview:b");
    expect(release).toHaveBeenCalledWith("blob:b");
    expect(release).toHaveBeenCalledTimes(2);
  });
});
