import { describe, expect, it, vi } from "vitest";
import { createPlanCache } from "./planCache";

describe("createPlanCache", () => {
  it("draws a plan once for repeated and concurrent requests", async () => {
    const render = vi.fn(async (url: string) => `blob:${url}`);
    const cache = createPlanCache(render, vi.fn());
    const [a, b] = await Promise.all([cache.get("a.pdf"), cache.get("a.pdf")]);
    expect(a).toBe("blob:a.pdf");
    expect(b).toBe("blob:a.pdf");
    await cache.get("a.pdf");
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("forgets a failed drawing so a retry draws again", async () => {
    const render = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce("blob:ok");
    const cache = createPlanCache(render, vi.fn());
    await expect(cache.get("a.pdf")).rejects.toThrow("boom");
    await expect(cache.get("a.pdf")).resolves.toBe("blob:ok");
    expect(render).toHaveBeenCalledTimes(2);
  });

  it("releases the least recently used plan beyond the limit", async () => {
    const release = vi.fn();
    const cache = createPlanCache(async (url) => `blob:${url}`, release, 2);
    await cache.get("a");
    await cache.get("b");
    await cache.get("a"); // a is now newest, b is oldest
    await cache.get("c");
    await Promise.resolve();
    await Promise.resolve();
    expect(release).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledWith("blob:b");
  });
});
