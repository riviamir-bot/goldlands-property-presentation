import { hashToken } from "./clientShare.js";

/**
 * Proxy between the Gold View chat bubble and the marketing system's chat
 * (POST /api/landing-chat/{token}). The project's "gold_view" inbox token
 * stays on the server, and a client link sent without prices always hides them.
 */

export interface ChatData {
  findShareLink(tokenHash: string): Promise<{ project_id: string; show_prices: boolean; expires_at: string; revoked_at: string | null } | null>;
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
}

type Result = { status: number; body: unknown };
const notFound: Result = { status: 404, body: { ok: false, error: "not_found" } };

async function resolveTarget(data: ChatData, kind: string, id: string, now: number) {
  if (kind === "p" && UUID.test(id)) return { projectId: id, forceHidePrices: false };
  if (kind === "s" && SHARE_TOKEN.test(id)) {
    const link = await data.findShareLink(hashToken(id));
    if (!link || link.revoked_at || Date.parse(link.expires_at) <= now) return null;
    return { projectId: link.project_id, forceHidePrices: !link.show_prices };
  }
  return null;
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

export async function handleChat(data: ChatData, request: ChatRequest, now = Date.now()): Promise<Result> {
  const target = await resolveTarget(data, request.kind, request.id, now);
  if (!target) return notFound;
  const token = await data.findChatToken(target.projectId);
  if (!token) return notFound;
  const base = `/api/landing-chat/${encodeURIComponent(token)}`;

  if (request.op === "lead") {
    if (request.method !== "POST") return { status: 405, body: { ok: false, error: "method_not_allowed" } };
    return data.forward(`${base}/lead`, { method: "POST", body: asObject(request.body) });
  }
  if (request.method === "GET") {
    const lang = LANGS.has(request.lang) ? request.lang : "he";
    const name = (request.name ?? "").trim().slice(0, 80);
    return data.forward(`${base}?lang=${lang}${name ? `&name=${encodeURIComponent(name)}` : ""}`, { method: "GET" });
  }
  if (request.method === "POST") {
    const body = asObject(request.body);
    if (target.forceHidePrices) body.hidePrices = true;
    return data.forward(base, { method: "POST", body });
  }
  return { status: 405, body: { ok: false, error: "method_not_allowed" } };
}
