import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createShareLink, searchShareLeads } from "./_lib/clientShare.js";
import { publicBaseUrl, respond } from "./_lib/http.js";
import { createMarketingData } from "./_lib/marketingClient.js";

/**
 * POST creates a client link; POST { search } finds a lead to attach to it. Both need a signed-in user.
 * The search text travels in the body, so names and phones never appear in request URLs or logs.
 */
export default function handler(request: VercelRequest, response: VercelResponse) {
  return respond(request, response, "POST", "share-links", () => {
    const search = (request.body as { search?: unknown } | null | undefined)?.search;
    if (search !== undefined) return searchShareLeads(createMarketingData(), request.headers.authorization, search);
    return createShareLink(createMarketingData(), request.headers.authorization, request.body, publicBaseUrl(request));
  });
}
