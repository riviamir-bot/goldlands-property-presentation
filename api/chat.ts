import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleChat } from "./_lib/chat.js";
import { createChatData } from "./_lib/marketingClient.js";
import { describeErrorForLog } from "./_lib/safety.js";

/**
 * Gold View chat proxy. Reached through rewrites:
 *   /api/chat/p/{projectId}[/lead]   presentation (marketer's screen)
 *   /api/chat/s/{shareToken}[/lead]  client link
 */
export default async function handler(request: VercelRequest, response: VercelResponse) {
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  const query = (key: string) => (typeof request.query[key] === "string" ? (request.query[key] as string) : "");
  try {
    const result = await handleChat(createChatData(), {
      kind: query("kind"),
      id: query("id"),
      op: query("op"),
      method: request.method ?? "GET",
      lang: query("lang"),
      name: query("name"),
      body: request.body,
      bearer: request.headers.authorization,
    });
    response.status(result.status).json(result.body);
  } catch (error) {
    console.error("[chat] failed", describeErrorForLog(error));
    response.status(503).json({ ok: false, error: "temporarily_unavailable" });
  }
}
