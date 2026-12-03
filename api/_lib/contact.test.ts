import { describe, expect, it, vi } from "vitest";
import { listContactProjects, normalizePhone, submitContact, type ContactData } from "./contact";

const A = "7a50f821-d3b7-4c14-a512-340730023ee2";
const B = "530ad0a3-0419-4b47-8abc-a5be8844a056";
const NOW = 1_800_000_000_000;

function data(overrides: Partial<ContactData> = {}): ContactData & { deliverLead: ReturnType<typeof vi.fn> } {
  return {
    listContactProjects: async () => [
      { id: A, name: "ערבי נחל", city: "תל אביב", sort_order: 1 },
      { id: B, name: "בוגרשוב 13", city: "תל אביב", sort_order: 2 },
    ],
    listContactInboxes: async () => [
      { project_id: A, source: "other", token: "other-token-aaaaaaaaaaaa" },
      { project_id: A, source: "gold_view", token: "gold-token-aaaaaaaaaaaaa" },
      { project_id: B, source: "other", token: "other-token-bbbbbbbbbbbb" },
    ],
    deliverLead: vi.fn(async () => true),
    ...overrides,
  } as ContactData & { deliverLead: ReturnType<typeof vi.fn> };
}

const valid = {
  name: "ישראל ישראלי",
  phone: "050-123 4567",
  email: "",
  message: "מעוניין בדירת 4 חדרים",
  projectIds: [A, B],
  consent: true,
  startedAt: NOW - 10_000,
  company: "",
  pageUrl: "https://view.example/s/abc?x=1",
};

describe("submitContact", () => {
  it("attributes discovered interest and accepts international numbers", async () => {
    const d = data({
      findShareOrigin: async () => ({ project_id: A, scope: "all", scope_project_ids: [], expires_at: new Date(NOW + 60_000).toISOString(), revoked_at: null }),
    });
    const result = await submitContact(d, { ...valid, projectIds: [B], phone: "+33 6 12 34 56 78", shareToken: "t".repeat(43) }, NOW);
    expect(result.status).toBe(200);
    expect(d.deliverLead.mock.calls[0][1]).toMatchObject({ phone: "+33612345678", utm_medium: "client_link" });
    expect(d.deliverLead.mock.calls[0][1].message).toContain("פרויקט מקור");
    expect((await submitContact(d, { ...valid, shareToken: "invalid" }, NOW)).status).toBe(422);
  });
  it("sends one lead per project, preferring the Gold View inbox", async () => {
    const d = data();
    const result = await submitContact(d, valid, NOW);
    expect(result).toEqual({ status: 200, body: { ok: true, delivered: 2 } });
    expect(d.deliverLead).toHaveBeenCalledTimes(2);
    const [token, payload] = d.deliverLead.mock.calls[0];
    expect(token).toBe("gold-token-aaaaaaaaaaaaa");
    expect(payload).toMatchObject({ name: "ישראל ישראלי", phone: "0501234567", utm_source: "gold_view", page_url: "https://view.example/s" });
    expect(payload.message).toContain("התעניין/ה גם ב: בוגרשוב 13");
    expect(d.deliverLead.mock.calls[1][0]).toBe("other-token-bbbbbbbbbbbb");
  });

  it("quietly drops bots (honeypot or instant submit) without sending", async () => {
    const d = data();
    expect((await submitContact(d, { ...valid, company: "spam inc" }, NOW)).status).toBe(200);
    expect((await submitContact(d, { ...valid, startedAt: NOW - 500 }, NOW)).status).toBe(200);
    expect(d.deliverLead).not.toHaveBeenCalled();
  });

  it("trusts the time measured on the page, not the visitor's clock", async () => {
    const d = data();
    const { startedAt: _ignored, ...rest } = valid;
    expect((await submitContact(d, { ...rest, elapsedMs: 8000 }, NOW)).body).toMatchObject({ delivered: 2 });
    const bot = data();
    await submitContact(bot, { ...rest, elapsedMs: 300 }, NOW);
    await submitContact(bot, { ...rest }, NOW);
    expect(bot.deliverLead).not.toHaveBeenCalled();
  });

  it("validates fields with a pointer to the field", async () => {
    const d = data();
    expect(await submitContact(d, { ...valid, phone: "12" }, NOW)).toMatchObject({ status: 422, body: { field: "phone" } });
    expect(await submitContact(d, { ...valid, consent: false }, NOW)).toMatchObject({ status: 422, body: { field: "consent" } });
    expect(await submitContact(d, { ...valid, projectIds: ["not-a-uuid"] }, NOW)).toMatchObject({ status: 422, body: { field: "projectIds" } });
    expect(await submitContact(d, "x", NOW)).toMatchObject({ status: 400 });
  });

  it("ignores unknown or test projects and fails clearly when nothing can be delivered", async () => {
    const d = data({ listContactInboxes: async () => [] });
    const result = await submitContact(d, valid, NOW);
    expect(result.status).toBe(503);
    const unknown = await submitContact(data(), { ...valid, projectIds: ["1d02af7d-d119-47ac-bec8-2f11149f848e"] }, NOW);
    expect(unknown).toMatchObject({ status: 422, body: { field: "projectIds" } });
  });
});

describe("normalizePhone", () => {
  it("accepts local and international numbers", () => {
    expect(normalizePhone("050-123-4567")).toBe("0501234567");
    expect(normalizePhone("+972 50 123 4567")).toBe("+972501234567");
    expect(normalizePhone("abc")).toBe("");
  });
});

describe("contact form follows the client link's scope", () => {
  const C = "11111111-2222-4333-8444-555555555555";
  const token = "t".repeat(43);
  const live = new Date(NOW + 60_000).toISOString();
  const scoped = (scope: string, ids: string[] = []) =>
    data({
      listContactProjects: async () => [
        { id: A, name: "ערבי נחל", city: "תל אביב", sort_order: 1 },
        { id: B, name: "בוגרשוב 13", city: "תל אביב", sort_order: 2 },
        { id: C, name: "התבור 33", city: "תל אביב", sort_order: 3 },
      ],
      listContactInboxes: async (projectIds) => projectIds.map((id) => ({ project_id: id, source: "gold_view", token: `gold-${id}` })),
      findShareOrigin: async () => ({ project_id: A, scope, scope_project_ids: ids, expires_at: live, revoked_at: null }),
    } as Partial<ContactData>);
  const names = async (d: ContactData) => {
    const res = await listContactProjects(d, token, NOW);
    return res.body.projects.map((p) => p.id);
  };

  it("lists only the link's own project for scope project, the chosen ones for selected, all for all", async () => {
    expect(await names(scoped("project"))).toEqual([A]);
    expect(await names(scoped("selected", [C]))).toEqual([A, C]);
    expect(await names(scoped("all"))).toEqual([A, B, C]);
  });
  it("lists nothing for a bad or expired token, and everything without a token (public form)", async () => {
    expect(await listContactProjects(scoped("all"), "bad", NOW).then((r) => r.body.projects)).toEqual([]);
    const expired = data({ findShareOrigin: async () => ({ project_id: A, scope: "all", scope_project_ids: [], expires_at: new Date(NOW - 1).toISOString(), revoked_at: null }) });
    expect(await listContactProjects(expired, token, NOW).then((r) => r.body.projects)).toEqual([]);
    expect((await listContactProjects(scoped("project"), undefined, NOW)).body.projects).toHaveLength(3);
  });
  it("sends a lead only to the projects the link allows", async () => {
    const d = scoped("project");
    const result = await submitContact(d, { ...valid, projectIds: [A, B], shareToken: token }, NOW);
    expect(result).toEqual({ status: 200, body: { ok: true, delivered: 1 } });
    expect(d.deliverLead).toHaveBeenCalledTimes(1);
    expect(d.deliverLead.mock.calls[0][0]).toBe(`gold-${A}`);
  });
  it("refuses a lead for projects outside the link's scope", async () => {
    const result = await submitContact(scoped("project"), { ...valid, projectIds: [B, C], shareToken: token }, NOW);
    expect(result.status).toBe(422);
  });
  it("lets scope selected reach the chosen projects", async () => {
    const d = scoped("selected", [C]);
    expect(await submitContact(d, { ...valid, projectIds: [A, B, C], shareToken: token }, NOW)).toEqual({ status: 200, body: { ok: true, delivered: 2 } });
  });
});
