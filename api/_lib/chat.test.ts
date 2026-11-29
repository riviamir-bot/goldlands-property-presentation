import { describe, expect, it } from "vitest";
import { handleChat, type ChatData } from "./chat";
import { hashToken } from "./clientShare";

const PROJECT = "7a50f821-d3b7-4c14-a512-340730023ee2";
const SHARE = "abcdefghijkl";

function fakeData(overrides: Partial<{ token: string | null; link: Awaited<ReturnType<ChatData["findShareLink"]>> }> = {}) {
  const calls: Array<{ path: string; init: { method: string; body?: unknown } }> = [];
  const data: ChatData = {
    async findShareLink(hash) {
      return hash === hashToken(SHARE)
        ? overrides.link ?? { project_id: PROJECT, show_prices: false, expires_at: "2999-01-01T00:00:00Z", revoked_at: null }
        : null;
    },
    async findChatToken(projectId) {
      return projectId === PROJECT ? (overrides.token === undefined ? "inboxtoken_1234567890" : overrides.token) : null;
    },
    async forward(path, init) {
      calls.push({ path, init });
      return { status: 200, body: { ok: true } };
    },
  };
  return { data, calls };
}

const base = { op: "", lang: "", body: undefined };

describe("Gold View chat proxy", () => {
  it("forwards the config request with the language, using the server-side token", async () => {
    const { data, calls } = fakeData();
    const result = await handleChat(data, { ...base, kind: "p", id: PROJECT, method: "GET", lang: "fr" });
    expect(result.status).toBe(200);
    expect(calls[0].path).toBe("/api/landing-chat/inboxtoken_1234567890?lang=fr");
  });

  it("passes the translated project name for the greeting", async () => {
    const { data, calls } = fakeData();
    await handleChat(data, { ...base, kind: "p", id: PROJECT, method: "GET", lang: "fr", name: "Arvei Nahal" });
    expect(calls[0].path).toBe("/api/landing-chat/inboxtoken_1234567890?lang=fr&name=Arvei%20Nahal");
  });

  it("hides the chat when the project has no Gold View lead address", async () => {
    const { data, calls } = fakeData({ token: null });
    const result = await handleChat(data, { ...base, kind: "p", id: PROJECT, method: "GET" });
    expect(result.status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("a client link sent without prices always hides prices, whatever the browser sends", async () => {
    const { data, calls } = fakeData();
    await handleChat(data, { ...base, kind: "s", id: SHARE, method: "POST", body: { message: "מחיר?", hidePrices: false } });
    expect(calls[0].init.body).toMatchObject({ message: "מחיר?", hidePrices: true });
  });

  it("refuses expired or revoked client links and unknown ids", async () => {
    const expired = fakeData({ link: { project_id: PROJECT, show_prices: true, expires_at: "2000-01-01T00:00:00Z", revoked_at: null } });
    expect((await handleChat(expired.data, { ...base, kind: "s", id: SHARE, method: "GET" })).status).toBe(404);
    const { data } = fakeData();
    expect((await handleChat(data, { ...base, kind: "p", id: "not-a-uuid", method: "GET" })).status).toBe(404);
    expect((await handleChat(data, { ...base, kind: "x", id: PROJECT, method: "GET" })).status).toBe(404);
  });

  it("sends leads to the lead path, POST only", async () => {
    const { data, calls } = fakeData();
    await handleChat(data, { ...base, kind: "p", id: PROJECT, op: "lead", method: "POST", body: { name: "דנה", phone: "0501234567", consent: true } });
    expect(calls[0].path).toBe("/api/landing-chat/inboxtoken_1234567890/lead");
    expect((await handleChat(data, { ...base, kind: "p", id: PROJECT, op: "lead", method: "GET" })).status).toBe(405);
  });
});
