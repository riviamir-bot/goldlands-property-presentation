import { useMemo, useState } from "react";
import { MediaViewer, type MediaItem } from "./MediaViewer";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment, Project } from "../types";
import { apartmentRenders } from "../utils/apartment-renders";
import { planKind } from "../utils/plans";

type Tab = "plan" | "renders";

/** One apartment's plan and renderings, in the same viewer as the project gallery. */
export function ApartmentMedia({ apartment, project, keyboard = false }: { apartment: Apartment; project?: Project; keyboard?: boolean }) {
  const { t } = useI18n();
  const renders = useMemo(() => apartmentRenders(project, apartment), [project, apartment]);
  const kind = planKind(apartment);
  const hasPlan = kind !== "none";
  const [chosenTab, setChosenTab] = useState<{ id: string; tab: Tab } | null>(null);
  const tab: Tab = chosenTab?.id === apartment.id ? chosenTab.tab : hasPlan ? "plan" : "renders";
  const title = t("apartment.title", { n: apartment.number });

  const planItems = useMemo<MediaItem[]>(
    () =>
      hasPlan && apartment.planUrl
        ? [{ src: apartment.planUrl, caption: "", fallbackCaption: t("field.plan"), pdf: kind === "pdf", illustrative: false }]
        : [],
    [apartment.planUrl, hasPlan, kind, t],
  );
  const renderItems = useMemo<MediaItem[]>(
    () => renders.map((render) => ({ src: render.src, caption: render.caption, comparePlan: hasPlan && render.whole ? apartment : null })),
    [apartment, hasPlan, renders],
  );

  if (!hasPlan && renders.length === 0) return <div className="plan-viewer plan-viewer--empty">{t("apartment.noPlan")}</div>;

  const showRenders = tab === "renders" && renders.length > 0;
  const header =
    hasPlan && renders.length > 0 ? (
      <div className="apt-media__tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!showRenders} className={!showRenders ? "active" : undefined} onClick={() => setChosenTab({ id: apartment.id, tab: "plan" })}>
          {t("field.plan")}
        </button>
        <button type="button" role="tab" aria-selected={showRenders} className={showRenders ? "active" : undefined} onClick={() => setChosenTab({ id: apartment.id, tab: "renders" })}>
          {t("apartment.tabRenders")} <span className="apt-media__count">{renders.length}</span>
        </button>
      </div>
    ) : null;

  return (
    <MediaViewer
      className="apt-media"
      items={showRenders ? renderItems : planItems}
      altPrefix={title}
      header={header}
      resetKey={`${apartment.id}:${showRenders ? "renders" : "plan"}`}
      keyboard={keyboard}
    />
  );
}
