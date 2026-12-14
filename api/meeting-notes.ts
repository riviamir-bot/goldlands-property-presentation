import type { VercelRequest, VercelResponse } from "@vercel/node";
import { respond } from "./_lib/http.js";
import { createContactData, createMarketingData, createMeetingNoteData } from "./_lib/marketingClient.js";
import { handleMeetingNote } from "./_lib/meetingNotes.js";

/** Meeting notes for a signed-in marketer. Everything travels in the body, so names and phones stay out of logs. */
export default function handler(request: VercelRequest, response: VercelResponse) {
  return respond(request, response, "POST", "meeting-notes", () =>
    handleMeetingNote(
      { ...createMarketingData(), ...createMeetingNoteData() },
      createContactData(),
      request.headers.authorization,
      request.body,
    ),
  );
}
