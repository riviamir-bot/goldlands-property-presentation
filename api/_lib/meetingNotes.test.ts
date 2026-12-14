import { describe, expect, it, vi } from "vitest";
import { handleMeetingNote, phoneKey } from "./meetingNotes";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const LEAD = "22222222-2222-4222-8222-222222222222";
const lead = { leadId: LEAD, projectId: PROJECT, projectName: "P", name: "Test Client", phone: "050-000-0000", email: "" };

function setup(role = "admin") {
  const data = {
    verifyToken: vi.fn(async () => "auth"),
    getUserByAuthId: vi.fn(async () => ({ id: "u1", email: "a@b.c", full_name: "Agent", role, active: true, deleted_at: null })),
    getActiveMarketerId: vi.fn(async () => "m1"),
    getMarketerProjectIds: vi.fn(async () => [] as string[]),
    findLead: vi.fn(async () => lead),
    searchLeads: vi.fn(async () => [lead]),
    addLeadNote: vi.fn(async () => {}),
  };
  const intake = {
    listContactInboxes: vi.fn(async () => [{ project_id: PROJECT, source: "gold_view", token: "t" }]),
    deliverLead: vi.fn(async () => true),
  };
  const call = (body: unknown) => handleMeetingNote(data as never, intake, "Bearer x", body, new Date("2026-12-14T10:00:00Z"));
  return { data, intake, call };
}

describe("meeting notes", () => {
  it("matches the same phone however it was typed", () => {
    expect(phoneKey("+972 50-000-0000")).toBe(phoneKey("0500000000"));
  });

  it("returns only an exact phone match", async () => {
    const { call } = setup();
    expect((await call({ action: "find", phone: "0500000000" })).body).toEqual({ leads: [lead] });
    expect((await call({ action: "find", phone: "0500000001" })).body).toEqual({ leads: [] });
  });

  it("saves the note with the marketer and project", async () => {
    const { data, call } = setup();
    expect((await call({ action: "save", leadId: LEAD, text: "  wants\nfloor 3 ", projectName: "P" })).status).toBe(201);
    expect(data.addLeadNote).toHaveBeenCalledWith({ leadId: LEAD, userId: "u1", note: "פגישה – Gold View (Agent, P): wants floor 3", at: "2026-12-14T10:00:00.000Z" });
  });

  it("opens a lead through the project's Gold View inbox", async () => {
    const { intake, call } = setup();
    expect((await call({ action: "create", name: "Test Client", phone: "0500000000", projectId: PROJECT })).status).toBe(201);
    expect(intake.deliverLead).toHaveBeenCalledOnce();
  });

  it("refuses a marketer outside the project", async () => {
    const { intake, call } = setup("marketer");
    expect((await call({ action: "create", name: "Test Client", phone: "0500000000", projectId: PROJECT })).status).toBe(422);
    expect(intake.deliverLead).not.toHaveBeenCalled();
  });
});
