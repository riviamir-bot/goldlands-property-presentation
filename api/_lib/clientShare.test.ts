import { describe, expect, it } from "vitest";
import {
  createShareLink,
  hashToken,
  linkProjectScope,
  loadClientDiscovery,
  loadSharedPresentation,
  recordProjectOpened,
  SHARE_TTL_DAYS,
} from "./clientShare";
import type { MarketingData } from "./loadPresentation";
import type { MarketingApartmentRow, MarketingProjectRow, ShareLinkRow } from "./types";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const THIRD = "33333333-3333-4333-8333-333333333333";
const A1 = "aaaaaaaa-0000-4000-8000-000000000001";
const A2 = "aaaaaaaa-0000-4000-8000-000000000002";
const SOLD = "aaaaaaaa-0000-4000-8000-000000000003";
const OFF = "aaaaaaaa-0000-4000-8000-000000000004";
const LEAD = "bbbbbbbb-0000-4000-8000-000000000001";
const now = new Date("2026-11-22T12:00:00Z");

const project: MarketingProjectRow = {
  id: PROJECT, slug: "p", name: "ערבי נחל", address: "ערבי נחל 28, תל אביב", city: "תל אביב", status: "בשיווק", units: 4,
  new_units: 4, existing_units: null, building_count: 1, description: null, project_type: null, construction_stage: null,
  block: null, parcel: null, sort_order: 1, deleted_at: null, developer_company: null, financing_bank: null,
  construction_start_date: null, construction_completion_date: null, project_website_url: null, additional_links: null,
};
const apt = (id: string, status = "available", extra: Partial<MarketingApartmentRow> = {}): MarketingApartmentRow => ({
  id, project_id: PROJECT, apartment_number: id.slice(-1), building: null, floor: 1, rooms: 4, area: 90, balcony_area: 10,
  price: 3_000_000, status, deleted_at: null, ...extra,
});

type Fake = MarketingData & {
  links: Array<ShareLinkRow & { token_hash: string }>;
  events: Array<{ projectId: string; userId: string | null; eventType: string; shareLinkId?: string | null }>;
};

function fake(options: { projects?: Array<Partial<MarketingProjectRow> & { id: string }>; role?: string; scope?: string[]; recentOpen?: boolean; archived?: boolean; link?: Partial<ShareLinkRow> & { token?: string } } = {}): Fake {
  const links: Fake["links"] = [];
  if (options.link) {
    const { token = "t".repeat(43), ...row } = options.link;
    links.push({
      id: "link-1", project_id: PROJECT, created_by: "u1", apartment_ids: [A1], show_prices: true, language: "en", scope: "all", scope_project_ids: [],
      expires_at: "2026-12-22T12:00:00Z", revoked_at: null, view_count: 0, last_viewed_at: null, token_hash: hashToken(token), ...row,
    });
  }
  const events: Fake["events"] = [];
  return {
    links,
    events,
    verifyToken: async (token) => (token === "good" ? "auth-1" : null),
    getUserByAuthId: async () => ({ id: "u1", email: "x@example.com", full_name: "דנה לוי", role: options.role ?? "marketer", active: true, deleted_at: null }),
    getActiveMarketerId: async () => "m1",
    getMarketerProjectIds: async () => options.scope ?? [PROJECT],
    listProjects: async (scope) =>
      (options.projects ?? [{ id: PROJECT }])
        .map((override) => ({ ...project, ...override, lifecycle_status: options.archived ? "archived" : "active" }))
        .filter((row) => scope === null || scope.includes(row.id)),
    listApartments: async (ids) => [apt(A1), apt(A2), apt(SOLD, "sold"), apt(OFF, "not_for_sale")].filter((row) => ids.includes(row.project_id)),
    listRenders: async () => [],
    listDocuments: async () => [{ id: "d", project_id: PROJECT, document_type: "price_list", filename: "internal.xlsx", storage_bucket: "b", storage_path: "p/d.xlsx", created_at: "2026-01-01" }],
    signUrls: async (items) => new Map(items.map((item) => [`${item.bucket}/${item.path}`, `https://signed/${item.path}`])),
    insertUsageEvent: async (event) => { events.push(event); },
    hasRecentUsageEvent: async () => options.recentOpen ?? false,
    insertShareLink: async (row) => { links.push({ ...row, id: `link-${links.length + 1}`, revoked_at: null, view_count: 0, last_viewed_at: null }); return { id: `link-${links.length}` }; },
    findShareLink: async (tokenHash) => links.find((link) => link.token_hash === tokenHash) ?? null,
    markShareLinkViewed: async (id, viewCount, at) => {
      const link = links.find((item) => item.id === id);
      if (link) Object.assign(link, { view_count: viewCount, last_viewed_at: at });
    },
    findLead: async (id) => (id === LEAD ? { leadId: LEAD, projectId: PROJECT, projectName: "ערבי נחל", name: "לקוח בדיקה", phone: "0500000000", email: "client@example.com" } : null),
    getAgentContact: async () => ({ name: "דנה לוי", phone: "0501234567" }),
  };
}

const body = (extra: Record<string, unknown> = {}) => ({ projectId: PROJECT, apartmentIds: [A1, A2], showPrices: true, language: "en", leadId: LEAD, ...extra });

describe("client project discovery", () => {
  it("requires a live link; discovered projects show prices like every client link", async () => {
    const data = fake({ link: { token: "t".repeat(43) } });
    expect((await loadClientDiscovery(data, "bad", undefined, now)).status).toBe(404);
    const result = await loadClientDiscovery(data, "t".repeat(43), PROJECT, now);
    expect(result.status).toBe(200);
    if (result.status !== 200 || !("showPrices" in result.body)) return;
    expect(result.body.showPrices).toBe(true);
    expect((await loadClientDiscovery(data, "t".repeat(43), OTHER, now)).status).toBe(404);
    expect((await loadClientDiscovery(data, "t".repeat(43), undefined, new Date("2027-01-01"))).status).toBe(410);
  });
  it("does not expose archived projects through old links or discovery", async () => {
    const data = fake({ archived: true, link: { token: "t".repeat(43) } });
    expect((await loadSharedPresentation(data, "t".repeat(43), now)).status).toBe(410);
    expect((await loadClientDiscovery(data, "t".repeat(43), undefined, now)).status).toBe(410);
  });
});

describe("createShareLink", () => {
  it("requires a signed-in user with the project in scope", async () => {
    expect((await createShareLink(fake(), undefined, body(), "https://app.example", now)).status).toBe(401);
    expect((await createShareLink(fake({ scope: [OTHER] }), "Bearer good", body(), "https://app.example", now)).status).toBe(403);
  });

  it("stores only a hash of the token, for 30 days, and logs the event", async () => {
    const data = fake();
    const res = await createShareLink(data, "Bearer good", body(), "https://app.example", now);
    expect(res.status).toBe(201);
    if (res.status !== 201) return;
    const token = res.body.url.split("/s/")[1];
    expect(res.body.url).toMatch(/^https:\/\/app\.example\/s\/[A-Za-z0-9_-]{12}$/);
    expect(data.links[0].token_hash).toBe(hashToken(token));
    expect(JSON.stringify(data.links)).not.toContain(token);
    expect(data.links[0]).toMatchObject({ project_id: PROJECT, created_by: "u1", apartment_ids: [A1, A2], show_prices: true, language: "en" });
    expect(Date.parse(data.links[0].expires_at) - now.getTime()).toBe(SHARE_TTL_DAYS * 86_400_000);
    expect(data.events).toEqual([{ projectId: PROJECT, userId: "u1", eventType: "share_link_created", shareLinkId: "link-1" }]);
  });

  it("creates a general link with no client, and keeps no lead or email with it", async () => {
    const data = fake();
    const result = await createShareLink(data, "Bearer good", body({ general: true, leadId: undefined, clientEmail: "a@b.co" }), "https://app.example", now);
    expect(result.status).toBe(201);
    expect(data.links[0]).not.toHaveProperty("client_lead_id");
    expect(data.links[0]).not.toHaveProperty("client_email");
    expect((await createShareLink(fake(), "Bearer good", body({ general: "yes" }), "https://app.example", now)).status).toBe(400);
    expect((await createShareLink(fake(), "Bearer good", body({ leadId: undefined, clientEmail: undefined }), "https://app.example", now)).status).toBe(400);
  });

  it("creates a project link with no chosen apartments", async () => {
    const data = fake();
    const result = await createShareLink(data, "Bearer good", body({ apartmentIds: [], showPrices: true }), "https://app.example", now);
    expect(result.status).toBe(201);
    expect(data.links[0].apartment_ids).toEqual([]);
    expect(data.links[0].show_prices).toBe(true);
  });

  it("rejects apartments that are sold, deleted or from another project, and malformed input", async () => {
    for (const bad of [
      body({ apartmentIds: [SOLD] }),
      body({ apartmentIds: ["aaaaaaaa-0000-4000-8000-000000000099"] }),
      body({ apartmentIds: Array.from({ length: 51 }, () => A1) }),
      body({ language: "de" }),
      body({ showPrices: "yes" }),
      body({ projectId: "not-a-uuid" }),
      null,
    ]) {
      expect((await createShareLink(fake(), "Bearer good", bad, "https://app.example", now)).status, JSON.stringify(bad)).toBe(400);
    }
  });

  it("removes duplicate apartment ids", async () => {
    const data = fake();
    await createShareLink(data, "Bearer good", body({ apartmentIds: [A1, A1] }), "https://app.example", now);
    expect(data.links[0].apartment_ids).toEqual([A1]);
  });
});

describe("loadSharedPresentation", () => {
  const token = "T".repeat(43);

  it("returns only the selected apartments, no marketer details and no project documents", async () => {
    const data = fake({ link: { token, apartment_ids: [A1, SOLD] } });
    const res = await loadSharedPresentation(data, token, now);
    expect(res.status).toBe(200);
    if (res.status !== 200) return;
    expect(res.body.apartments.map((a) => a.id)).toEqual([A1, SOLD]);
    expect(res.body.apartments.find((a) => a.id === SOLD)?.price).toBe(0);
    expect(res.body.agent).toBeNull();
    expect(res.body.project.block).toBeUndefined();
    expect(res.body.project.parcel).toBeUndefined();
    expect(res.body.project.details?.financingBank ?? "").toBe("");
    expect(res.body.language).toBe("en");
    expect(JSON.stringify(res.body)).not.toContain("internal.xlsx");
  });

  it("a project link shows every apartment still on the market, with prices", async () => {
    const res = await loadSharedPresentation(fake({ link: { token, apartment_ids: [] } }), token, now);
    if (res.status !== 200) throw new Error("expected 200");
    expect(res.body.apartments.map((a) => a.id)).toEqual([A1, A2]);
    expect(res.body.showPrices).toBe(true);
  });

  it("drops apartments taken off the market after the link was sent", async () => {
    const res = await loadSharedPresentation(fake({ link: { token, apartment_ids: [A1, OFF] } }), token, now);
    if (res.status !== 200) throw new Error("expected 200");
    expect(res.body.apartments.map((a) => a.id)).toEqual([A1]);
    expect(res.body.apartments.every((a) => a.planFileName === undefined)).toBe(true);
  });

  it("shows prices even on an old link created without prices (there are no links without prices)", async () => {
    const res = await loadSharedPresentation(fake({ link: { token, show_prices: false, apartment_ids: [A1, A2] } }), token, now);
    if (res.status !== 200) throw new Error("expected 200");
    expect(res.body.showPrices).toBe(true);
    expect(res.body.apartments.some((a) => a.price > 0)).toBe(true);
  });

  it("stores every new link with prices, whatever the app sends", async () => {
    const data = fake();
    const result = await createShareLink(data, "Bearer good", body({ showPrices: false }), "https://app.example", now);
    expect(result.status).toBe(201);
    expect(data.links[0].show_prices).toBe(true);
  });

  it("refuses expired, revoked, unknown and malformed tokens", async () => {
    expect((await loadSharedPresentation(fake({ link: { token, expires_at: "2026-11-01T00:00:00Z" } }), token, now)).status).toBe(410);
    expect((await loadSharedPresentation(fake({ link: { token, revoked_at: "2026-11-20T00:00:00Z" } }), token, now)).status).toBe(410);
    expect((await loadSharedPresentation(fake(), token, now)).status).toBe(404);
    expect((await loadSharedPresentation(fake(), "short", now)).status).toBe(404);
  });

  it("counts and logs every client view, however close together", async () => {
    const data = fake({ link: { token } });
    await loadSharedPresentation(data, token, now);
    await loadSharedPresentation(data, token, new Date(now.getTime() + 60_000));
    expect(data.links[0].view_count).toBe(2);
    expect(data.events.filter((event) => event.eventType === "share_link_viewed")).toHaveLength(2);
  });
});

describe("recordProjectOpened", () => {
  it("logs an opening once per half hour per user and project", async () => {
    const data = fake();
    expect((await recordProjectOpened(data, "Bearer good", { projectId: PROJECT }, now)).status).toBe(204);
    expect(data.events).toEqual([{ projectId: PROJECT, userId: "u1", eventType: "project_opened" }]);
    const throttled = fake({ recentOpen: true });
    await recordProjectOpened(throttled, "Bearer good", { projectId: PROJECT }, now);
    expect(throttled.events).toEqual([]);
  });

  it("refuses projects outside the user's scope and bad input", async () => {
    expect((await recordProjectOpened(fake({ scope: [OTHER] }), "Bearer good", { projectId: PROJECT }, now)).status).toBe(403);
    expect((await recordProjectOpened(fake(), "Bearer good", { projectId: 5 }, now)).status).toBe(400);
    expect((await recordProjectOpened(fake(), "Bearer bad", { projectId: PROJECT }, now)).status).toBe(401);
  });
});

import { isPresentable } from "./clientShare";

describe("isPresentable", () => {
  const base = { id: "p1", deleted_at: null, lifecycle_status: "active" };
  it("shows an active project that is switched on, and one from before the column existed", () => {
    expect(isPresentable({ ...base, presentation_enabled: true })).toBe(true);
    expect(isPresentable({ ...base, presentation_enabled: undefined })).toBe(true);
  });
  it("hides a project that a manager switched off", () => {
    expect(isPresentable({ ...base, presentation_enabled: false })).toBe(false);
  });
  it("still hides deleted and archived projects", () => {
    expect(isPresentable({ ...base, deleted_at: "2026-11-01T00:00:00Z" })).toBe(false);
    expect(isPresentable({ ...base, lifecycle_status: "archived" })).toBe(false);
  });
});

describe("linkProjectScope", () => {
  const link = (scope: string, ids: string[] = []) => ({ project_id: PROJECT, scope, scope_project_ids: ids }) as Parameters<typeof linkProjectScope>[0];
  it("is unrestricted for scope all (every link sent before the feature)", () => {
    expect(linkProjectScope(link("all"))).toBeNull();
  });
  it("is only the link's own project for scope project", () => {
    expect(linkProjectScope(link("project"))).toEqual([PROJECT]);
    expect(linkProjectScope(link("project", [OTHER]))).toEqual([PROJECT]);
  });
  it("is the link's project plus the chosen ones for scope selected, without duplicates", () => {
    expect(linkProjectScope(link("selected", [OTHER, PROJECT, OTHER]))).toEqual([PROJECT, OTHER]);
  });
  it("fails closed on an unknown scope value", () => {
    expect(linkProjectScope(link("everything"))).toEqual([PROJECT]);
  });
});

describe("createShareLink scope", () => {
  const three = { projects: [{ id: PROJECT }, { id: OTHER }, { id: THIRD }], scope: [PROJECT, OTHER, THIRD] };
  const create = (data: Fake, extra: Record<string, unknown>) => createShareLink(data, "Bearer good", body({ apartmentIds: [], ...extra }), "https://app.example", now);

  it("limits the link to its own project when the app sends no scope", async () => {
    const data = fake(three);
    expect((await create(data, {})).status).toBe(201);
    expect(data.links[0]).toMatchObject({ scope: "project", scope_project_ids: [] });
  });
  it("stores scope all and ignores any project list with it", async () => {
    const data = fake({ ...three, role: "admin" });
    expect((await create(data, { scope: "all", projectIds: [OTHER] })).status).toBe(201);
    expect(data.links[0]).toMatchObject({ scope: "all", scope_project_ids: [] });
  });
  it("keeps a limited marketer's link inside their own projects when they choose all", async () => {
    const limited = fake({ ...three, scope: [PROJECT, OTHER] });
    expect((await create(limited, { scope: "all" })).status).toBe(201);
    expect(limited.links[0]).toMatchObject({ scope: "selected", scope_project_ids: [OTHER] });
    const single = fake({ ...three, scope: [PROJECT] });
    expect((await create(single, { scope: "all" })).status).toBe(201);
    expect(single.links[0]).toMatchObject({ scope: "project", scope_project_ids: [] });
    const admin = fake({ ...three, role: "admin" });
    expect((await create(admin, { scope: "all" })).status).toBe(201);
    expect(admin.links[0]).toMatchObject({ scope: "all", scope_project_ids: [] });
  });
  it("does not fail an all-projects link because one of the marketer's projects is switched off", async () => {
    const data = fake({ projects: [{ id: PROJECT }, { id: OTHER, presentation_enabled: false }], scope: [PROJECT, OTHER] });
    expect((await create(data, { scope: "all" })).status).toBe(201);
    expect(data.links[0]).toMatchObject({ scope: "selected", scope_project_ids: [OTHER] });
  });
  it("refuses scope all from a limited marketer with more projects than a link can list", async () => {
    const many = Array.from({ length: 22 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect((await create(fake({ ...three, scope: [PROJECT, ...many] }), { scope: "all" })).status).toBe(400);
  });
  it("stores the chosen projects for scope selected, without the link's own project or duplicates", async () => {
    const data = fake(three);
    expect((await create(data, { scope: "selected", projectIds: [OTHER, PROJECT, OTHER] })).status).toBe(201);
    expect(data.links[0]).toMatchObject({ scope: "selected", scope_project_ids: [OTHER] });
  });
  it("rejects scope selected with no extra project, a bad id, too many, or an unknown scope", async () => {
    const data = fake(three);
    for (const extra of [
      { scope: "selected" }, { scope: "selected", projectIds: [] }, { scope: "selected", projectIds: [PROJECT] },
      { scope: "selected", projectIds: ["nope"] }, { scope: "selected", projectIds: Array.from({ length: 21 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`) },
      { scope: "everything" },
    ]) expect((await create(data, extra)).status).toBe(400);
    expect(data.links).toHaveLength(0);
  });
  it("rejects a chosen project outside the marketer's projects, switched off, or unknown", async () => {
    expect((await create(fake({ ...three, scope: [PROJECT, OTHER] }), { scope: "selected", projectIds: [THIRD] })).status).toBe(400);
    const off = fake({ projects: [{ id: PROJECT }, { id: OTHER, presentation_enabled: false }], scope: [PROJECT, OTHER] });
    expect((await create(off, { scope: "selected", projectIds: [OTHER] })).status).toBe(400);
    expect((await create(fake(three), { scope: "selected", projectIds: ["44444444-4444-4444-8444-444444444444"] })).status).toBe(400);
  });
});

describe("client discovery follows the link's scope", () => {
  const token = "t".repeat(43);
  const projects = [{ id: PROJECT }, { id: OTHER }, { id: THIRD }];
  const ids = async (data: Fake, projectId?: string) => {
    const res = await loadClientDiscovery(data, token, projectId, now);
    return res.status === 200 ? ((res.body as { projects?: Array<{ id: string }> }).projects ?? []).map((p) => p.id) : res.status;
  };
  it("shows every project for scope all (links sent before the feature)", async () => {
    expect(await ids(fake({ projects, link: { token, scope: "all" } }))).toEqual([PROJECT, OTHER, THIRD]);
  });
  it("shows only the link's project for scope project, and refuses another project id", async () => {
    const data = fake({ projects, link: { token, scope: "project", scope_project_ids: [OTHER] } });
    expect(await ids(data)).toEqual([PROJECT]);
    expect(await ids(data, OTHER)).toBe(404);
    expect(await ids(data, PROJECT)).toEqual(expect.anything());
  });
  it("shows the link's project and the chosen ones for scope selected, and refuses the rest", async () => {
    const data = fake({ projects, link: { token, scope: "selected", scope_project_ids: [OTHER] } });
    expect(await ids(data)).toEqual([PROJECT, OTHER]);
    expect(await ids(data, THIRD)).toBe(404);
  });
  it("drops a chosen project that was switched off since, without breaking the link", async () => {
    const data = fake({ projects: [{ id: PROJECT }, { id: OTHER, presentation_enabled: false }], link: { token, scope: "selected", scope_project_ids: [OTHER] } });
    expect(await ids(data)).toEqual([PROJECT]);
  });
  it("tells the client app which scope its link has", async () => {
    const res = await loadSharedPresentation(fake({ link: { token, scope: "project" } }), token, now);
    expect(res.status === 200 && res.body.scope).toBe("project");
  });
});

describe("client attached to a link", () => {
  const lead = { leadId: LEAD, projectId: PROJECT, projectName: "ערבי נחל", name: "לקוח בדיקה", phone: "0500000000", email: "Client@Example.com" };
  const withLeads = (matches = [lead]) => {
    const data = fake();
    data.findLead = async (id) => matches.find((item) => item.leadId === id) ?? null;
    data.searchLeads = async () => matches;
    return data;
  };
  const create = (data: Fake, extra: Record<string, unknown>) => createShareLink(data, "Bearer good", body(extra), "https://app.example", now);
  const saved = (data: Fake) => data.links[0] as unknown as Record<string, unknown>;

  it("keeps the picked lead, its name and email", async () => {
    const data = withLeads();
    expect((await create(data, { leadId: LEAD })).status).toBe(201);
    expect(saved(data)).toMatchObject({ client_lead_id: LEAD, client_name: "לקוח בדיקה", client_email: "client@example.com" });
  });
  it("links a typed email to its only lead, and otherwise keeps just the email", async () => {
    const one = withLeads();
    await create(one, { leadId: null, clientEmail: "client@example.com" });
    expect(saved(one).client_lead_id).toBe(LEAD);
    const two = withLeads([lead, { ...lead, leadId: "bbbbbbbb-0000-4000-8000-000000000002" }]);
    expect((await create(two, { leadId: null, clientEmail: "client@example.com" })).status).toBe(400);
  });
  it("rejects a lead outside the marketer's scope, a bad email, and a link without a client", async () => {
    expect((await create(withLeads([]), { leadId: LEAD })).status).toBe(400);
    expect((await create(fake(), { clientEmail: "not-an-email" })).status).toBe(400);
    const data = fake();
    expect((await create(data, { leadId: null })).status).toBe(400);
    expect((await create(withLeads([]), { leadId: null, clientEmail: "nobody@example.com" })).status).toBe(400);
    expect(data.links).toEqual([]);
  });
  it("does not count a marketer's own open", async () => {
    const data = fake({ link: {} });
    await loadSharedPresentation(data, "t".repeat(43), now, false);
    expect(data.links[0].view_count).toBe(0);
    expect(data.events).toEqual([]);
  });
});
