import type { VercelRequest, VercelResponse } from "@vercel/node";
import { cleanSecret, describeErrorForLog } from "./_lib/safety.js";

/** Serves the marketing system's chat bubble script from this origin. */
export default async function handler(_request: VercelRequest, response: VercelResponse) {
  const base = cleanSecret(process.env.MARKETING_APP_URL);
  try {
    if (!base) throw new Error("MARKETING_APP_URL is not configured");
    const upstream = await fetch(new URL("/landing-chat.js", base), { signal: AbortSignal.timeout(8000) });
    if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
    response.setHeader("Content-Type", "application/javascript; charset=utf-8");
    response.setHeader("Cache-Control", "public, max-age=300");
    response.status(200).send(await upstream.text());
  } catch (error) {
    console.error("[chat-widget] failed", describeErrorForLog(error));
    response.setHeader("Cache-Control", "no-store");
    response.status(503).send("/* chat unavailable */");
  }
}
