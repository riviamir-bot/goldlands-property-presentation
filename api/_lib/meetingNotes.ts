import { authenticate, type LeadMatch, type MarketingData } from "./loadPresentation.js";
import { normalizePhone, type ContactData } from "./contact.js";

/** Notes a signed-in marketer writes during a meeting, saved on the client's lead in the marketing system. */

export interface MeetingNoteData {
  /** Appends to the lead's note history and records it in the lead's activity log. */
  addLeadNote(input: { leadId: string; userId: string; note: string; at: string }): Promise<void>;
}

type Data = MarketingData & MeetingNoteData;
type Intake = Pick<ContactData, "listContactInboxes" | "deliverLead">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NOTE = 1500;

/** The same number however it was typed: digits only, without the leading 0 or 972. */
export function phoneKey(phone: string) {
  return phone.replace(/\D/g, "").replace(/^972/, "").replace(/^0/, "");
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const fail = (status: number, error: string) => ({ status, body: { error } });

async function findByPhone(data: Data, phone: string, scope: string[] | null): Promise<LeadMatch[]> {
  const key = phoneKey(phone);
  // Only a full number finds anything, so the screen never lists other clients while a number is being typed.
  if (key.length < 8) return [];
  const found = (await data.searchLeads?.(phone, scope, 20)) ?? [];
  return found.filter((lead) => phoneKey(lead.phone) === key);
}

export async function handleMeetingNote(
  data: Data,
  intake: Intake,
  bearer: string | undefined,
  body: unknown,
  now = new Date(),
): Promise<{ status: number; body: unknown }> {
  const auth = await authenticate(data, bearer);
  if (!auth.ok) return fail(auth.status, auth.body.error);
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const leadId = text(input.leadId, 40);
  const lead = async () => (UUID.test(leadId) ? ((await data.findLead?.(leadId, auth.scope)) ?? null) : null);

  if (input.action === "lead") {
    const match = await lead();
    return match ? { status: 200, body: { lead: match } } : fail(404, "הליד לא נמצא.");
  }

  if (input.action === "find") {
    const phone = normalizePhone(text(input.phone, 40));
    if (!phone) return fail(422, "נא למלא מספר טלפון תקין.");
    return { status: 200, body: { leads: await findByPhone(data, phone, auth.scope) } };
  }

  if (input.action === "create") {
    const name = text(input.name, 120);
    const phone = normalizePhone(text(input.phone, 40));
    const projectId = text(input.projectId, 40);
    if (name.length < 2) return fail(422, "נא למלא שם מלא.");
    if (!phone) return fail(422, "נא למלא מספר טלפון תקין.");
    if (!UUID.test(projectId) || (auth.scope !== null && !auth.scope.includes(projectId))) return fail(422, "נא לבחור פרויקט.");
    const inboxes = await intake.listContactInboxes([projectId]);
    const inbox = inboxes.find((row) => row.source === "gold_view") ?? inboxes[0];
    const delivered =
      inbox &&
      (await intake
        .deliverLead(inbox.token, {
          name,
          phone,
          message: `נוצר בפגישה ב-Gold View על ידי ${auth.user.name}`,
          utm_source: "gold_view",
          utm_medium: "meeting",
        })
        .catch(() => false));
    if (!delivered) return fail(503, "לא הצלחנו לפתוח את הליד. אפשר לנסות שוב.");
    const matches = await findByPhone(data, phone, auth.scope);
    const created = matches.find((row) => row.projectId === projectId) ?? matches[0];
    return created ? { status: 201, body: { lead: created } } : fail(503, "הליד נשלח אך עדיין לא נמצא. אפשר לחפש שוב בעוד רגע.");
  }

  if (input.action === "save") {
    const note = text(input.text, MAX_NOTE).replace(/\s+/g, " ");
    if (!note) return fail(422, "ההערה ריקה.");
    const match = await lead();
    if (!match) return fail(404, "הליד לא נמצא.");
    const project = text(input.projectName, 80).replace(/\s+/g, " ");
    const heading = `פגישה – Gold View (${[auth.user.name, project].filter(Boolean).join(", ")})`;
    await data.addLeadNote({ leadId: match.leadId, userId: auth.user.id, note: `${heading}: ${note}`, at: now.toISOString() });
    return { status: 201, body: { ok: true } };
  }

  return fail(400, "הבקשה אינה תקינה.");
}
