import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NotebookPen, X } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { meetingNoteRequest, type ShareLead } from "../services/presentationApi";
import type { Project } from "../types";
import { readMeetingLead, storeMeetingLead } from "../utils/meetingLead";

interface Props {
  /** The project on screen; undefined on the all-projects screen. */
  project?: Project;
  projects: Project[];
  withToken: <T>(run: (token: string) => Promise<T>) => Promise<T | null>;
  iconOnly?: boolean;
}

/**
 * The marketer's private note during a meeting. The client can see this screen, so the button shows no name,
 * only a full phone number finds a lead, and earlier notes are never displayed.
 */
export function MeetingNote({ iconOnly, ...props }: Props) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`gv-meeting-bar__button ${iconOnly ? "gv-meeting-bar__button--icon" : "gv-meeting-bar__button--labelled"}`}
        onClick={() => setIsOpen(true)}
        aria-label={t("note.button")}
        title={t("note.button")}
      >
        <NotebookPen size={18} aria-hidden="true" />
        {!iconOnly && <span>{t("note.button")}</span>}
      </button>
      {/* Outside the toolbar: its blur would otherwise trap the window inside the bar. */}
      {isOpen &&
        createPortal(<MeetingNoteDialog {...props} onClose={() => setIsOpen(false)} />, document.querySelector(".gv") ?? document.body)}
    </>
  );
}

function readDraft(leadId: string) {
  try {
    return window.sessionStorage.getItem(`gv-note:${leadId}`) ?? "";
  } catch {
    return "";
  }
}

function writeDraft(leadId: string, value: string) {
  try {
    if (value) window.sessionStorage.setItem(`gv-note:${leadId}`, value);
    else window.sessionStorage.removeItem(`gv-note:${leadId}`);
  } catch {
    // the text stays on screen
  }
}

function MeetingNoteDialog({ project, projects, withToken, onClose }: Omit<Props, "iconOnly"> & { onClose: () => void }) {
  const { t, dir } = useI18n();
  const [lead, setLead] = useState<ShareLead | null>(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(readMeetingLead()));
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState(project?.id ?? "");
  const [matches, setMatches] = useState<ShareLead[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const tokenRef = useRef(withToken);
  tokenRef.current = withToken;

  const send = async <T,>(body: Record<string, string>) => {
    const result = await tokenRef.current((token) => meetingNoteRequest<T>(token, body));
    return result ?? { kind: "error" as const, message: "" };
  };

  const attach = (next: ShareLead) => {
    storeMeetingLead(next.leadId);
    setLead(next);
    setNote(readDraft(next.leadId));
    setMatches(null);
    setError("");
  };

  useEffect(() => {
    const stored = readMeetingLead();
    if (!stored) return;
    void send<{ lead: ShareLead }>({ action: "lead", leadId: stored }).then((result) => {
      if (result.kind === "ok") attach(result.body.lead);
      else setError(result.message || t("note.failed"));
      setIsLoading(false);
    });
    // Runs once when the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    await work();
    setBusy(false);
  };

  const find = () =>
    run(async () => {
      const result = await send<{ leads: ShareLead[] }>({ action: "find", phone });
      if (result.kind === "ok") setMatches(result.body.leads);
      else setError(result.message || t("note.failed"));
    });

  const create = () =>
    run(async () => {
      const result = await send<{ lead: ShareLead }>({ action: "create", name, phone, projectId });
      if (result.kind === "ok") attach(result.body.lead);
      else setError(result.message || t("note.failed"));
    });

  const save = () =>
    run(async () => {
      if (!lead) return;
      const result = await send({ action: "save", leadId: lead.leadId, text: note, projectName: project?.name ?? lead.projectName });
      if (result.kind !== "ok") return setError(result.message || t("note.failed"));
      writeDraft(lead.leadId, "");
      setNote("");
      setSaved(true);
      window.setTimeout(onClose, 900);
    });

  const changeLead = () => {
    storeMeetingLead("");
    setLead(null);
    setNote("");
    setError("");
  };

  return (
    <div className="drawer-backdrop drawer-backdrop--center" onClick={onClose} role="presentation">
      <section className="share-dialog" role="dialog" aria-modal="true" aria-label={t("note.title")} dir={dir} onClick={(event) => event.stopPropagation()}>
        <header className="apartment-drawer__header">
          <h2>{t("note.title")}</h2>
          <button className="icon-button" type="button" onClick={onClose} aria-label={t("common.close")}>
            <X size={18} />
          </button>
        </header>

        <div className="share-dialog__body">
          {saved ? (
            <p role="status">{t("note.saved")}</p>
          ) : isLoading ? (
            <p role="status">{t("app.loading")}</p>
          ) : lead ? (
            <>
              <div className="share-dialog__client">
                <strong>{lead.name}</strong>
                <button type="button" className="gv-note__change" onClick={changeLead}>
                  {t("note.change")}
                </button>
              </div>
              <label className="share-dialog__field">
                <span>{t("note.label")}</span>
                <textarea
                  className="gv-note__text"
                  rows={5}
                  maxLength={1500}
                  autoFocus
                  value={note}
                  onChange={(event) => {
                    setNote(event.currentTarget.value);
                    writeDraft(lead.leadId, event.currentTarget.value);
                  }}
                />
              </label>
              <button className="gold-button gold-button--wide" type="button" disabled={busy || !note.trim()} onClick={() => void save()}>
                {t("note.save")}
              </button>
            </>
          ) : (
            <form
              className="gv-note__form"
              onSubmit={(event) => {
                event.preventDefault();
                void (matches?.length === 0 ? create() : find());
              }}
            >
              <label className="share-dialog__field">
                <span>{t("note.phone")}</span>
                <input
                  type="tel"
                  dir="ltr"
                  autoComplete="off"
                  autoFocus
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.currentTarget.value);
                    setMatches(null);
                  }}
                />
              </label>
              {matches?.length === 0 && (
                <>
                  <p>{t("note.newLead")}</p>
                  <label className="share-dialog__field">
                    <span>{t("note.name")}</span>
                    <input autoComplete="off" value={name} onChange={(event) => setName(event.currentTarget.value)} />
                  </label>
                  {!project && (
                    <label className="share-dialog__field">
                      <span>{t("note.project")}</span>
                      <select value={projectId} onChange={(event) => setProjectId(event.currentTarget.value)}>
                        <option value="" />
                        {projects.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}
              {matches && matches.length > 0 && (
                <ul className="share-dialog__results">
                  {matches.map((match) => (
                    <li key={match.leadId}>
                      <button type="button" onClick={() => attach(match)}>
                        <strong>{match.name}</strong>
                        <small>{match.projectName}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                className="gold-button gold-button--wide"
                type="submit"
                disabled={busy || !phone.trim() || (matches?.length === 0 && (!name.trim() || !projectId))}
              >
                {matches?.length === 0 ? t("note.create") : t("note.find")}
              </button>
            </form>
          )}
          {error && !saved && (
            <p role="alert" className="share-dialog__error">
              {error}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
