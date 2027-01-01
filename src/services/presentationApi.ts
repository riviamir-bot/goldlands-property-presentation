import type { SharedPresentationPayload } from "../../api/_lib/clientShare";
import type { PresentationPayload } from "../../api/_lib/loadPresentation";

export type { PresentationPayload, SharedPresentationPayload };

export type PresentationFetchResult =
  | { kind: "ok"; payload: PresentationPayload }
  | { kind: "unauthenticated" }
  | { kind: "forbidden" }
  | { kind: "error"; message: string };

const loadFailedMessage = "לא ניתן לטעון את הנתונים כרגע.";

function isPayload(value: unknown): value is PresentationPayload {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PresentationPayload>;
  return Boolean(candidate.user) && Array.isArray(candidate.projects) && Array.isArray(candidate.apartments);
}

export async function fetchPresentation(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PresentationFetchResult> {
  try {
    const response = await fetchImpl("/api/presentation", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (response.status === 401) return { kind: "unauthenticated" };
    if (response.status === 403) return { kind: "forbidden" };
    if (!response.ok) return { kind: "error", message: loadFailedMessage };

    const body: unknown = await response.json();
    if (!isPayload(body)) return { kind: "error", message: loadFailedMessage };

    return { kind: "ok", payload: body };
  } catch {
    return { kind: "error", message: "אין חיבור לשרת. הנתונים המוצגים הם מהטעינה האחרונה." };
  }
}

export interface ShareLinkInput {
  projectId: string;
  apartmentIds: string[];
  showPrices: boolean;
  language: "he" | "en" | "fr";
  /** Which projects the client may open from the link. "selected" also needs projectIds. */
  scope: "project" | "all" | "selected";
  projectIds?: string[];
  leadId?: string;
  clientEmail?: string;
  general?: boolean;
}

export interface ShareLead {
  leadId: string;
  projectId: string;
  projectName: string;
  name: string;
  phone: string;
  email: string;
}

export async function searchShareLeads(token: string, query: string, fetchImpl: typeof fetch = fetch): Promise<ShareLead[]> {
  try {
    const response = await fetchImpl("/api/share-links", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ search: query }),
      cache: "no-store",
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { leads?: ShareLead[] };
    return Array.isArray(body.leads) ? body.leads : [];
  } catch {
    return [];
  }
}

/** True in a browser where a marketer is signed in: opening a link there is not a client view. */
function isStaffBrowser() {
  try {
    return Boolean(globalThis.localStorage?.getItem("goldlands-presentation-auth"));
  } catch {
    return false;
  }
}

async function errorMessage(response: Response, fallback: string) {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === "string" && body.error ? body.error : fallback;
}

export async function createShareLink(
  token: string,
  input: ShareLinkInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ kind: "ok"; url: string } | { kind: "error"; message: string }> {
  try {
    const response = await fetchImpl("/api/share-links", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!response.ok) return { kind: "error", message: await errorMessage(response, "") };
    const body = (await response.json()) as { url?: unknown };
    return typeof body.url === "string" ? { kind: "ok", url: body.url } : { kind: "error", message: "" };
  } catch {
    return { kind: "error", message: "" };
  }
}

export async function fetchSharedPresentation(
  shareToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ kind: "ok"; payload: SharedPresentationPayload } | { kind: "expired" } | { kind: "error" }> {
  try {
    const response = await fetchImpl(`/api/share?token=${encodeURIComponent(shareToken)}${isStaffBrowser() ? "&preview=1" : ""}`, { cache: "no-store" });
    if (response.status === 404 || response.status === 410) return { kind: "expired" };
    if (!response.ok) return { kind: "error" };
    return { kind: "ok", payload: (await response.json()) as SharedPresentationPayload };
  } catch {
    return { kind: "error" };
  }
}

/** Best effort: a failed usage log never interrupts a presentation. */
export async function logProjectOpened(token: string, projectId: string, fetchImpl: typeof fetch = fetch) {
  try {
    await fetchImpl("/api/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
      keepalive: true,
    });
  } catch {
    // ignored
  }
}

/** Meeting notes: find or open the client's lead and save a note on it. */
export async function meetingNoteRequest<T = unknown>(
  token: string,
  body: Record<string, string>,
  fetchImpl: typeof fetch = fetch,
): Promise<{ kind: "ok"; body: T } | { kind: "error"; message: string }> {
  try {
    const response = await fetchImpl("/api/meeting-notes", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) return { kind: "error", message: await errorMessage(response, "") };
    return { kind: "ok", body: (await response.json()) as T };
  } catch {
    return { kind: "error", message: "" };
  }
}
