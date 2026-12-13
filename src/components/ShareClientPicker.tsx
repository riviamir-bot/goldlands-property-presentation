import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { searchShareLeads, type ShareLead } from "../services/presentationApi";

export interface ShareClient {
  query: string;
  lead: ShareLead | null;
  email: string;
}

interface Props {
  value: ShareClient;
  withToken: <T>(run: (token: string) => Promise<T>) => Promise<T | null>;
  onChange: (next: ShareClient) => void;
}

/** Optional: attach the link to a lead (search by name, phone or email) and keep the client's email. */
export function ShareClientPicker({ value, withToken, onChange }: Props) {
  const { t } = useI18n();
  const [results, setResults] = useState<ShareLead[]>([]);
  const tokenRef = useRef(withToken);
  tokenRef.current = withToken;
  // An email typed in the email box also looks for its lead.
  const term = value.lead ? "" : value.query.trim() || (value.email.includes("@") ? value.email.trim() : "");

  useEffect(() => {
    setResults([]);
    if (term.length < 2) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void tokenRef.current((token) => searchShareLeads(token, term)).then((found) => {
        if (!cancelled) setResults(found ?? []);
      });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [term]);

  const pick = (lead: ShareLead) => onChange({ query: "", lead, email: lead.email || value.email });

  return (
    <>
      {value.lead ? (
        <div className="share-dialog__field">
          <span>{t("share.client")}</span>
          <div className="share-dialog__client">
            <strong>{value.lead.name}</strong>
            <small>{value.lead.projectName}</small>
            <button className="icon-button" type="button" aria-label={t("share.clientClear")} onClick={() => onChange({ query: "", lead: null, email: "" })}>
              <X size={16} />
            </button>
          </div>
        </div>
      ) : (
        <label className="share-dialog__field">
          <span>{t("share.client")}</span>
          <input type="search" autoComplete="off" value={value.query} placeholder={t("share.clientSearch")} onChange={(event) => onChange({ ...value, query: event.currentTarget.value })} />
        </label>
      )}

      {results.length > 0 && (
        <ul className="share-dialog__results">
          {results.map((lead) => (
            <li key={lead.leadId}>
              <button type="button" onClick={() => pick(lead)}>
                <strong>{lead.name}</strong>
                <small>
                  {[lead.projectName, lead.phone, lead.email].filter(Boolean).join(" · ")}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="share-dialog__field">
        <span>{t("share.email")}</span>
        <input type="email" dir="ltr" autoComplete="off" value={value.email} onChange={(event) => onChange({ ...value, email: event.currentTarget.value })} placeholder="name@example.com" />
      </label>
    </>
  );
}
