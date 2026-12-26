import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { useApartmentItems } from "../components/ApartmentMedia";
import { MediaViewer, type MediaItem } from "../components/MediaViewer";
import { PdfPlanImage } from "../components/PdfPlanImage";
import { PlanCameras } from "../components/PlanCameras";
import { ZoomableImage } from "../components/ZoomableImage";
import { translateCaption } from "../i18n/content-terms";
import { StatusBadge } from "../components/StatusBadge";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment, Project } from "../types";
import { formatNumber, formatPrice } from "../utils/format";
import { apartmentTitle } from "../utils/apartmentTitle";

interface PlanScreenProps {
  apartments: Apartment[];
  /** The project, for the renderings shown with each plan. */
  project?: Project;
  initialApartmentId: string | null;
  showPrices: boolean;
  /** Marketer presentation only: pick or compare the open apartment right from its plan. */
  selection?: Set<string>;
  compare?: string[];
  onToggleSelection?: (apartmentId: string) => void;
  onToggleCompare?: (apartmentId: string) => void;
  onShowAll: () => void;
}

const MAX_COMPARE = 3;

type Tab = "plan" | "whole" | "rooms";

/** Living spaces first, bathrooms last. */
const ROOM_ORDER = [/סלון/, /מרפסת|גינה/, /אוכל/, /מטבח/, /הורים/, /שינה|ילדים|ממ/, /רחצה|רחצה/, /שירותים/];
const roomRank = (caption: string) => {
  const rank = ROOM_ORDER.findIndex((pattern) => pattern.test(caption.split("·").slice(1).join(" ") || caption));
  return rank < 0 ? ROOM_ORDER.length : rank;
};

/** One apartment: the plan with cameras, the whole-apartment rendering or the room renderings, one at a time. */
function ApartmentBoard({ apartment, project }: { apartment: Apartment; project?: Project }) {
  const { t, language } = useI18n();
  const items = useApartmentItems(apartment, project);
  const [openSrc, setOpenSrc] = useState<string | null>(null);
  const [chosenTab, setChosenTab] = useState<Tab | null>(null);
  const plan = items.find((item) => item.cameras);
  const renders = items.filter((item) => item !== plan);
  const whole = renders.find((item) => item.comparePlan) ?? renders.find((item) => !item.caption.includes("·") && item.caption.startsWith("דירה"));
  const rooms = renders.filter((item) => item !== whole).sort((a, b) => roomRank(a.caption) - roomRank(b.caption));
  const ordered = [plan, whole, ...rooms].filter((item): item is MediaItem => Boolean(item));
  const name = (item: MediaItem) => {
    const caption = translateCaption(item.caption, language);
    return caption.split("·").slice(1).join("·").trim() || caption || t("gallery.projectRender");
  };
  const overlay = plan?.cameras?.length
    ? (picture: { width: number; height: number; scale: number }) => <PlanCameras cameras={plan.cameras!} {...picture} preview={false} onOpen={setOpenSrc} />
    : undefined;

  const tabs: Array<[Tab, string]> = [
    ...(plan ? [["plan", t("field.plan")] as [Tab, string]] : []),
    ...(whole ? [["whole", t("apt.tab.whole")] as [Tab, string]] : []),
    ...(rooms.length ? [["rooms", t("apt.tab.rooms")] as [Tab, string]] : []),
  ];
  const tab = tabs.find(([id]) => id === chosenTab)?.[0] ?? tabs[0]?.[0];

  return (
    <>
      <div className="gv-apt__tabs">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={id === tab} onClick={() => setChosenTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="gv-apt__stage">
        {!tab && <div className="plan-viewer plan-viewer--empty">{t("apartment.noPlan")}</div>}
        {tab === "plan" && plan && (
          <div className="gv-apt__plan">
            <p>{overlay ? t("plan.camerasHint") : ""}</p>
            <div className="gv-apt__frame">
              {plan.pdf ? <PdfPlanImage url={plan.src} alt={t("field.plan")} overlay={overlay} /> : <ZoomableImage src={plan.src} alt={t("field.plan")} overlay={overlay} />}
            </div>
          </div>
        )}
        {tab === "whole" && whole && (
          <button type="button" className="gv-apt__whole" onClick={() => setOpenSrc(whole.src)}>
            <img src={whole.src} alt={name(whole)} />
          </button>
        )}
        {tab === "rooms" && (
          <ul className="gv-apt__rooms">
            {rooms.map((item) => (
              <li key={item.src}>
                <button type="button" onClick={() => setOpenSrc(item.src)}>
                  <img src={item.src} alt="" loading="lazy" />
                  <span>{name(item)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {openSrc && <MediaViewer items={ordered} initialSrc={openSrc} altPrefix={t("apartment.title", { n: apartment.number })} onClose={() => setOpenSrc(null)} />}
    </>
  );
}

export function PlanScreen({ apartments, project, initialApartmentId, showPrices, selection, compare, onToggleSelection, onToggleCompare, onShowAll }: PlanScreenProps) {
  const { t, language, dir } = useI18n();
  const withPlans = useMemo(() => apartments.filter((apartment) => apartment.planUrl), [apartments]);
  const [activeId, setActiveId] = useState(initialApartmentId);

  useEffect(() => setActiveId(initialApartmentId), [initialApartmentId]);

  // The chosen apartment always opens, with or without a plan; only with no choice do we fall back to the first plan.
  const active = apartments.find((apartment) => apartment.id === activeId) ?? withPlans[0] ?? apartments[0];
  if (!active) {
    return (
      <div className="empty-state compact-empty-state">
        <h2>{t("plans.none")}</h2>
      </div>
    );
  }

  const sold = active.status === "sold" || active.status === "unavailable";
  const isSelected = selection?.has(active.id) ?? false;
  const isCompared = compare?.includes(active.id) ?? false;
  const compareFull = !isCompared && (compare?.length ?? 0) >= MAX_COMPARE;

  const at = apartments.findIndex((apartment) => apartment.id === active.id);
  const previous = apartments[at - 1];
  const next = apartments[at + 1];
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;

  return (
    <section className="gv-apt">
      <header className="gv-apt__head">
        <div className="gv-apt__title">
          <h2>{apartmentTitle(t, active)}</h2>
          <p>
            {[
              `${t("field.area")} ${formatNumber(active.apartmentArea, t("unit.sqm"))}`,
              `${t("field.balcony")} ${formatNumber(active.balconyArea, t("unit.sqm"))}`,
            ].join(" · ")}
            <StatusBadge status={active.status} />
          </p>
        </div>
        <div className="gv-apt__side">
          {showPrices && !sold && <b>{formatPrice(active.price, language)}</b>}
          {onToggleSelection && onToggleCompare && (
            <div>
              {!sold && (
                <button type="button" aria-pressed={isSelected} onClick={() => onToggleSelection(active.id)}>
                  {isSelected ? t("apartment.unselect") : t("apartment.select")}
                </button>
              )}
              <button type="button" aria-pressed={isCompared} disabled={compareFull} onClick={() => onToggleCompare(active.id)}>
                {t("apartment.compare")}
              </button>
            </div>
          )}
        </div>
      </header>
      <ApartmentBoard key={active.id} apartment={active} project={project} />
      <nav className="gv-apt__nav" aria-label={t("plans.pick")}>
        <button type="button" disabled={!previous} onClick={() => previous && setActiveId(previous.id)}>
          <Back size={18} aria-hidden="true" />
          {previous && t("apartment.title", { n: previous.number })}
        </button>
        <button type="button" className="gv-apt__all" onClick={onShowAll}>{t("plans.all")}</button>
        <button type="button" disabled={!next} onClick={() => next && setActiveId(next.id)}>
          {next && t("apartment.title", { n: next.number })}
          <Forward size={18} aria-hidden="true" />
        </button>
      </nav>
    </section>
  );
}
