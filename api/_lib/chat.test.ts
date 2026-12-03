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
        ? overrides.link ?? { project_id: PROJECT, scope: "all", scope_project_ids: [], expires_at: "2999-01-01T00:00:00Z", revoked_at: null }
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

  it("never hides prices: the chat always works with prices, whatever the browser sends", async () => {
    const { data, calls } = fakeData();
    await handleChat(data, { ...base, kind: "s", id: SHARE, method: "POST", body: { message: "מחיר?", hidePrices: true } });
    expect(calls[0].init.body).toEqual({ message: "מחיר?" });
  });

  it("passes the chosen project of a lead through to the marketing system", async () => {
    const { data, calls } = fakeData();
    const body = { name: "דנה", phone: "0501234567", consent: true, projectId: "11111111-2222-4333-8444-555555555555" };
    await handleChat(data, { ...base, kind: "s", id: SHARE, op: "lead", method: "POST", body });
    expect(calls[0].init.body).toEqual(body);
  });

  it("refuses expired or revoked client links and unknown ids", async () => {
    const expired = fakeData({ link: { project_id: PROJECT, scope: "all", scope_project_ids: [], expires_at: "2000-01-01T00:00:00Z", revoked_at: null } });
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

describe("Gold View chat follows the client link's scope", () => {
  const OTHER = "530ad0a3-0419-4b47-8abc-a5be8844a056";
  const link = (scope: "project" | "all" | "selected", ids: string[] = []) => ({
    project_id: PROJECT, scope, scope_project_ids: ids, expires_at: "2999-01-01T00:00:00Z", revoked_at: null,
  });
  const share = { ...base, kind: "s", id: SHARE };

  it("asks the chat to answer only about the link's project (config request)", async () => {
    const { data, calls } = fakeData({ link: link("project") });
    await handleChat(data, { ...share, method: "GET", lang: "he" });
    expect(calls[0].path).toBe(`/api/landing-chat/inboxtoken_1234567890?lang=he&allowed=${PROJECT}`);
  });
  it("passes the chosen projects for scope selected, after the project's name", async () => {
    const { data, calls } = fakeData({ link: link("selected", [OTHER]) });
    await handleChat(data, { ...share, method: "GET", lang: "fr", name: "Arvei" });
    expect(calls[0].path).toBe(`/api/landing-chat/inboxtoken_1234567890?lang=fr&name=Arvei&allowed=${PROJECT},${OTHER}`);
  });
  it("adds no restriction for scope all", async () => {
    const { data, calls } = fakeData({ link: link("all") });
    await handleChat(data, { ...share, method: "GET", lang: "he" });
    expect(calls[0].path).toBe("/api/landing-chat/inboxtoken_1234567890?lang=he");
  });
  it("sets the allowed list on messages and leads, overwriting whatever the browser sends", async () => {
    const { data, calls } = fakeData({ link: link("selected", [OTHER]) });
    await handleChat(data, { ...share, method: "POST", body: { message: "hi", allowedProjectIds: ["ffffffff-ffff-4fff-8fff-ffffffffffff"] } });
    await handleChat(data, { ...share, method: "POST", op: "lead", body: { name: "x", allowedProjectIds: [] } });
    expect(calls[0].init.body).toMatchObject({ message: "hi", allowedProjectIds: [PROJECT, OTHER] });
    expect(calls[1].init.body).toMatchObject({ allowedProjectIds: [PROJECT, OTHER] });
  });
  it("removes a browser-sent allowed list when the link has no restriction", async () => {
    const all = fakeData({ link: link("all") });
    await handleChat(all.data, { ...share, method: "POST", body: { message: "hi", allowedProjectIds: [OTHER] } });
    expect(all.calls[0].init.body).not.toHaveProperty("allowedProjectIds");
    const project = fakeData();
    await handleChat(project.data, { ...base, kind: "p", id: PROJECT, method: "POST", body: { message: "hi", allowedProjectIds: [OTHER] } });
    expect(project.calls[0].init.body).not.toHaveProperty("allowedProjectIds");
  });
});
