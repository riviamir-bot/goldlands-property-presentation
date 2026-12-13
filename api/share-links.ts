import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createShareLink, searchShareLeads } from "./_lib/clientShare.js";
import { publicBaseUrl, respond } from "./_lib/http.js";
import { createMarketingData } from "./_lib/marketingClient.js";

/** POST creates a client link; GET ?q= finds a lead to attach to it. Both need a signed-in user. */
export default function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method === "GET") {
    return respond(request, response, "GET", "share-links", () =>
      searchShareLeads(createMarketingData(), request.headers.authorization, request.query.q),
    );
  }
  return respond(request, response, "POST", "share-links", () =>
    createShareLink(createMarketingData(), request.headers.authorization, request.body, publicBaseUrl(request)),
  );
}
