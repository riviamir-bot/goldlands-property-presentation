/** The lead this meeting is about, kept for this browser tab only. */
const KEY = "gv-meeting-lead";

export function readMeetingLead(): string {
  try {
    return window.sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeMeetingLead(leadId: string) {
  try {
    if (leadId) window.sessionStorage.setItem(KEY, leadId);
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // private mode: the marketer picks the lead again
  }
}

/** Reads ?lead=… set by "start meeting" in the marketing system, then takes it out of the address bar. */
export function captureMeetingLead() {
  const url = new URL(window.location.href);
  const leadId = url.searchParams.get("lead");
  // A fresh launch from the marketing system never inherits the previous client.
  if (url.hash.startsWith("#handoff=")) storeMeetingLead("");
  if (!leadId) return;
  storeMeetingLead(leadId);
  url.searchParams.delete("lead");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}
