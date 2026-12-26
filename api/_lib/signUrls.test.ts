import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const single = vi.fn();
const bulk = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ storage: { from: () => ({ createSignedUrl: single, createSignedUrls: bulk }) } }),
}));

const TTL = 21600;
const items = [{ bucket: "r", path: "a.jpg", resizeWidth: 1600 }, { bucket: "d", path: "b.pdf" }];
let signature = 0;

async function freshData() {
  vi.resetModules();
  const { createMarketingData } = await import("./marketingClient");
  return createMarketingData();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("MARKETING_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("MARKETING_SUPABASE_SERVICE_ROLE_KEY", "test-key");
  single.mockReset().mockImplementation(async (path: string) => ({ data: { signedUrl: `u/${path}?${++signature}` }, error: null }));
  bulk.mockReset().mockImplementation(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: `u/${path}?${++signature}` })), error: null,
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("signUrls reuse", () => {
  it("returns the same links without signing again while 3 hours remain", async () => {
    const data = await freshData();
    const first = await data.signUrls(items, TTL);
    vi.advanceTimersByTime(3 * 3600_000);
    expect(await data.signUrls(items, TTL)).toEqual(first);
    expect(single).toHaveBeenCalledTimes(1);
    expect(bulk).toHaveBeenCalledTimes(1);
  });

  it("signs again once less than 3 hours remain", async () => {
    const data = await freshData();
    const first = await data.signUrls(items, TTL);
    vi.advanceTimersByTime(3 * 3600_000 + 1000);
    expect(await data.signUrls(items, TTL)).not.toEqual(first);
    expect(single).toHaveBeenCalledTimes(2);
    expect(bulk).toHaveBeenCalledTimes(2);
  });

  it("does not keep the unresized fallback", async () => {
    single.mockResolvedValueOnce({ data: null, error: { message: "no transform" } });
    const data = await freshData();
    await data.signUrls([items[0]], TTL);
    await data.signUrls([items[0]], TTL);
    expect(single).toHaveBeenCalledTimes(3);
  });
});
