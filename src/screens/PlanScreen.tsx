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

/** Living spaces first, bathrooms last. */
const ROOM_ORDER = [/סלון/, /מרפסת|גינה/, /אוכל/, /מטבח/, /הורים/, /שינה|ילדים|ממ/, /רחצה|רחצה/, /שירותים/];
const roomRank = (caption: string) => {
  const rank = ROOM_ORDER.findIndex((pattern) => pattern.test(caption.split("·").slice(1).join(" ") || caption));
  return rank < 0 ? ROOM_ORDER.length : rank;
};

/** One apartment on one screen: details, plan with cameras, the whole-apartment rendering and the room renderings. */
function ApartmentBoard({ apartment, project }: { apartment: Apartment; project?: Project }) {
  const { t, language } = useI18n();
  const items = useApartmentItems(apartment, project);
  const [openSrc, setOpenSrc] = useState<string | null>(null);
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

  return (
    <>
      <div className="gv-apt__plan">
        {plan ? (
          <>
            <div className="gv-apt__frame">
              {plan.pdf ? <PdfPlanImage url={plan.src} alt={t("field.plan")} overlay={overlay} /> : <ZoomableImage src={plan.src} alt={t("field.plan")} overlay={overlay} />}
            </div>
            <div className="gv-apt__caption">
              <span>{overlay ? t("plan.camerasHint") : t("field.plan")}</span>
              <button type="button" onClick={() => setOpenSrc(plan.src)} aria-label={t("gallery.fullscreen")}>
                <Maximize2 size={18} />
              </button>
            </div>
          </>
        ) : (
          <div className="plan-viewer plan-viewer--empty">{t("plans.noneForApartment")}</div>
        )}
      </div>
      {whole && (
        <button type="button" className="gv-apt__whole" onClick={() => setOpenSrc(whole.src)}>
          <img src={whole.src} alt={name(whole)} />
          <span>{name(whole)}</span>
        </button>
      )}
      {rooms.length > 0 && (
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
      <ApartmentBoard key={active.id} apartment={active} project={project} />
      <aside className="gv-plans__details">
        <h2>{apartmentTitle(t, active)}</h2>
        {showPrices && !sold && (
          <div className="gv-plans__price">
            <span>{t("field.price")}</span>
            <b>{formatPrice(active.price, language)}</b>
          </div>
        )}
        <dl>
          <div>
            <dt>{t("field.floor")}</dt>
            <dd>{active.floor}</dd>
          </div>
          <div>
            <dt>{t("field.rooms")}</dt>
            <dd>{formatNumber(active.rooms)}</dd>
          </div>
          <div>
            <dt>{t("field.area")}</dt>
            <dd>{formatNumber(active.apartmentArea, t("unit.sqm"))}</dd>
          </div>
          <div>
            <dt>{t("field.balcony")}</dt>
            <dd>{formatNumber(active.balconyArea, t("unit.sqm"))}</dd>
          </div>
          <div>
            <dt>{t("field.status")}</dt>
            <dd>
              <StatusBadge status={active.status} />
            </dd>
          </div>
        </dl>
        {onToggleSelection && onToggleCompare && (
          <div className="gv-plans__actions">
            {!sold && (
              <button type="button" className={isSelected ? "gv-plans__btn gv-plans__btn--gold active" : "gv-plans__btn gv-plans__btn--gold"} aria-pressed={isSelected} onClick={() => onToggleSelection(active.id)}>
                {isSelected ? t("apartment.unselect") : t("apartment.select")}
              </button>
            )}
            <button type="button" className={isCompared ? "gv-plans__btn active" : "gv-plans__btn"} aria-pressed={isCompared} disabled={compareFull} onClick={() => onToggleCompare(active.id)}>
              {t("apartment.compare")}
            </button>
          </div>
        )}
      </aside>
    </section>
  );
}
