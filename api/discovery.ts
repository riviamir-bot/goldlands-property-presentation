import type { VercelRequest, VercelResponse } from "@vercel/node";
import { loadClientDiscovery } from "./_lib/clientShare.js";
import { respond } from "./_lib/http.js";
import { createMarketingData } from "./_lib/marketingClient.js";

export default function handler(request: VercelRequest, response: VercelResponse) {
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  const token = typeof request.query.token === "string" ? request.query.token : "";
  const projectId = typeof request.query.projectId === "string" ? request.query.projectId : undefined;
  return respond(request, response, "GET", "discovery", () => loadClientDiscovery(createMarketingData(), token, projectId));
}
