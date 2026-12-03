import { hashToken, linkProjectScope } from "./clientShare.js";
import { authenticate, type MarketingData } from "./loadPresentation.js";
import type { ShareScope } from "./types.js";

/**
 * Proxy between the Gold View chat bubble and the marketing system's chat
 * (POST /api/landing-chat/{token}). The project's "gold_view" inbox token
 * stays on the server. The chat answers about every shown project and always uses prices.
 */

/** Signing in is the marketer's own: the same checks as the presentation itself. */
export interface ChatData extends Pick<MarketingData, "verifyToken" | "getUserByAuthId" | "getActiveMarketerId" | "getMarketerProjectIds"> {
  findShareLink(tokenHash: string): Promise<{ project_id: string; scope: ShareScope; scope_project_ids: string[]; expires_at: string; revoked_at: string | null } | null>;
  /** The project's active "gold_view" intake token, or null. */
  findChatToken(projectId: string): Promise<string | null>;
  /** Forwards to the marketing system; returns its status and JSON body. */
  forward(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<{ status: number; body: unknown }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHARE_TOKEN = /^(?:[A-Za-z0-9_-]{12}|[A-Za-z0-9_-]{43})$/;
const LANGS = new Set(["he", "en", "fr"]);

export interface ChatRequest {
  kind: string;
  id: string;
  op: string;
  method: string;
  lang: string;
  /** The project's name in the visitor's language, for the chat's greeting. */
  name?: string;
  body: unknown;
  /** The Authorization header: needed for the marketer's own screen (kind p), ignored for client links. */
  bearer?: string;
}

type Result = { status: number; body: unknown };
const notFound: Result = { status: 404, body: { ok: false, error: "not_found" } };

async function resolveTarget(data: ChatData, kind: string, id: string, now: number, bearer: string | undefined) {
  if (kind === "p" && UUID.test(id)) {
    // Not public: a client holding a link must not reach the whole catalog through this address.
    const auth = await authenticate(data, bearer);
    if (!auth.ok) return "unauthorized" as const;
    if (auth.scope !== null && !auth.scope.includes(id)) return null;
    return { projectId: id, allowedProjectIds: auth.scope };
  }
  if (kind === "s" && SHARE_TOKEN.test(id)) {
    const link = await data.findShareLink(hashToken(id));
    if (!link || link.revoked_at || Date.parse(link.expires_at) <= now) return null;
    // Which projects the chat may answer about is decided by the link; the marketing system applies it.
    return { projectId: link.project_id, allowedProjectIds: linkProjectScope(link) };
  }
  return null;
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

/** The browser never decides which projects the chat covers: its value is removed and the link's own list is set. */
function withAllowed(value: unknown, allowedProjectIds: string[] | null) {
  const body = asObject(value);
  delete body.allowedProjectIds;
  if (allowedProjectIds) body.allowedProjectIds = allowedProjectIds;
  return body;
}

export async function handleChat(data: ChatData, request: ChatRequest, now = Date.now()): Promise<Result> {
  const target = await resolveTarget(data, request.kind, request.id, now, request.bearer);
  if (target === "unauthorized") return { status: 401, body: { ok: false, error: "unauthorized" } };
  if (!target) return notFound;
  const token = await data.findChatToken(target.projectId);
  if (!token) return notFound;
  const base = `/api/landing-chat/${encodeURIComponent(token)}`;

  if (request.op === "lead") {
    if (request.method !== "POST") return { status: 405, body: { ok: false, error: "method_not_allowed" } };
    return data.forward(`${base}/lead`, { method: "POST", body: withAllowed(request.body, target.allowedProjectIds) });
  }
  if (request.method === "GET") {
    const lang = LANGS.has(request.lang) ? request.lang : "he";
    const name = (request.name ?? "").trim().slice(0, 80);
    const allowed = target.allowedProjectIds ? `&allowed=${target.allowedProjectIds.join(",")}` : "";
    return data.forward(`${base}?lang=${lang}${name ? `&name=${encodeURIComponent(name)}` : ""}${allowed}`, { method: "GET" });
  }
  if (request.method === "POST") {
    const body = withAllowed(request.body, target.allowedProjectIds);
    delete body.hidePrices;
    return data.forward(base, { method: "POST", body });
  }
  return { status: 405, body: { ok: false, error: "method_not_allowed" } };
}
