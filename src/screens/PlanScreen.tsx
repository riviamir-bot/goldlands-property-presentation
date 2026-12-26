import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { useApartmentItems } from "../components/ApartmentMedia";
import { MediaViewer, type MediaItem } from "../components/MediaViewer";
import { PdfPlanImage } from "../components/PdfPlanImage";
import { PlanCameras } from "../components/PlanCameras";
import type { PlanCamera } from "../utils/planCameras";
import { ZoomableImage } from "../components/ZoomableImage";
import { useFullscreen } from "../hooks/useFullscreen";
import { translateCaption } from "../i18n/content-terms";
import { StatusBadge } from "../components/StatusBadge";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment, Project } from "../types";
import { formatNumber, formatPrice } from "../utils/format";
import { projectOnlyRenders } from "../utils/apartment-renders";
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

type Tab = "plan" | "whole" | "rooms" | "general";

/** Living spaces first, bathrooms last. */
const ROOM_ORDER = [/סלון/, /מרפסת|גינה/, /אוכל/, /מטבח/, /הורים/, /שינה|ילדים|ממ/, /רחצה|רחצה/, /שירותים/];
const roomRank = (caption: string) => {
  const rank = ROOM_ORDER.findIndex((pattern) => pattern.test(caption.split("·").slice(1).join(" ") || caption));
  return rank < 0 ? ROOM_ORDER.length : rank;
};

/** One rendering large, with the others as thumbnails beside it. */
function Pictures({ items, name, onOpen }: { items: MediaItem[]; name: (item: MediaItem) => string; onOpen: (src: string) => void }) {
  const { t, dir } = useI18n();
  const [index, setIndex] = useState(0);
  /** Width / height of the large rendering, so its name can sit on the picture itself. */
  const [ratio, setRatio] = useState(1.6);
  const picture = items[Math.min(index, items.length - 1)];
  if (!picture) return null;
  const step = (delta: number) => setIndex((value) => (value + delta + items.length) % items.length);
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <div className="gv-apt__rooms">
      <div className="gv-apt__big">
        <button type="button" onClick={() => onOpen(picture.src)}>
          <figure style={{ ["--ratio" as string]: ratio }}>
            <img src={picture.src} alt={name(picture)} onLoad={(event) => event.currentTarget.naturalHeight && setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)} />
            <span>{name(picture)}</span>
          </figure>
        </button>
        {items.length > 1 && (
          <>
            <button type="button" className="gv-apt__arrow gv-apt__arrow--prev" onClick={() => step(-1)} aria-label={t("gallery.prev")}>
              <Back size={22} />
            </button>
            <button type="button" className="gv-apt__arrow gv-apt__arrow--next" onClick={() => step(1)} aria-label={t("gallery.next")}>
              <Forward size={22} />
            </button>
          </>
        )}
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.src}>
            <button type="button" aria-current={item === picture} title={name(item)} aria-label={name(item)} onClick={() => setIndex(items.indexOf(item))}>
              <img src={item.src} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One apartment: the plan with cameras, the whole-apartment rendering or the room renderings, one at a time. */
function ApartmentBoard({ apartment, project, general }: { apartment: Apartment; project?: Project; general: MediaItem[] }) {
  const { t, language } = useI18n();
  const items = useApartmentItems(apartment, project);
  const [openSrc, setOpenSrc] = useState<string | null>(null);
  const [chosenTab, setChosenTab] = useState<Tab | null>(null);
  const [hover, setHover] = useState<PlanCamera | null>(null);
  const plan = items.find((item) => item.cameras);
  const renders = items.filter((item) => item !== plan);
  const whole = renders.find((item) => item.comparePlan) ?? renders.find((item) => !item.caption.includes("·") && item.caption.startsWith("דירה"));
  const others = renders.filter((item) => item !== whole);
  // With renderings of its own, the apartment does not repeat the general ones of its type.
  const own = others.filter((item) => !item.shared);
  const rooms = (own.length ? own : others).sort((a, b) => roomRank(a.caption) - roomRank(b.caption));
  const ordered = [plan, whole, ...rooms].filter((item): item is MediaItem => Boolean(item));
  const name = (item: MediaItem) => {
    const caption = translateCaption(item.caption, language);
    return caption.split("·").slice(1).join("·").trim() || caption || t("gallery.projectRender");
  };
  const fullName = (item: MediaItem) => translateCaption(item.caption, language) || t("gallery.projectRender");
  const overlay = plan?.cameras?.length
    ? (picture: { width: number; height: number; scale: number }) => <PlanCameras cameras={plan.cameras!} {...picture} preview={false} onHover={setHover} onOpen={setOpenSrc} />
    : undefined;

  const tabs: Array<[Tab, string]> = [
    ...(rooms.length ? [["rooms", t("apt.tab.rooms")] as [Tab, string]] : []),
    ...(plan ? [["plan", t("field.plan")] as [Tab, string]] : []),
    ...(whole ? [["whole", t("apt.tab.whole")] as [Tab, string]] : []),
    ...(general.length ? [["general", t("apt.tab.general")] as [Tab, string]] : []),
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
            <div className="gv-apt__frame">
              {plan.pdf ? <PdfPlanImage url={plan.src} alt={t("field.plan")} overlay={overlay} /> : <ZoomableImage src={plan.src} alt={t("field.plan")} overlay={overlay} />}
            </div>
            {hover && (
              <div className={hover.x > 0.5 ? "gv-apt__peek gv-apt__peek--left" : "gv-apt__peek gv-apt__peek--right"} aria-hidden="true">
                <img src={hover.src} alt="" />
                <span>{translateCaption(hover.label, language)}</span>
              </div>
            )}
          </div>
        )}
        {tab === "whole" && whole && (
          <button type="button" className="gv-apt__whole" onClick={() => setOpenSrc(whole.src)}>
            <img src={whole.src} alt={name(whole)} />
          </button>
        )}
        {tab === "rooms" && <Pictures items={rooms} name={name} onOpen={setOpenSrc} />}
        {tab === "general" && <Pictures items={general} name={fullName} onOpen={setOpenSrc} />}
      </div>
      {openSrc && <MediaViewer items={tab === "general" ? general : ordered} initialSrc={openSrc} altPrefix={t("apartment.title", { n: apartment.number })} onClose={() => setOpenSrc(null)} />}
    </>
  );
}

export function PlanScreen({ apartments, project, initialApartmentId, showPrices, selection, compare, onToggleSelection, onToggleCompare, onShowAll }: PlanScreenProps) {
  const { t, language, dir } = useI18n();
  const withPlans = useMemo(() => apartments.filter((apartment) => apartment.planUrl), [apartments]);
  const [activeId, setActiveId] = useState(initialApartmentId);

  useEffect(() => setActiveId(initialApartmentId), [initialApartmentId]);
  const { isFullscreen, toggle } = useFullscreen();
  const general = useMemo<MediaItem[]>(() => projectOnlyRenders(project, apartments).map(({ src, caption }) => ({ src, caption })), [project, apartments]);

  // The chosen apartment always opens, with or without a plan; only with no choice do we fall back to the first plan.
  const active = apartments.find((apartment) => apartment.id === activeId) ?? withPlans[0] ?? apartments[0];
  if (!active) {
    // no apartments to page through: the project's renderings are still shown
    if (general.length) return <MediaViewer items={general} altPrefix={project?.name ?? ""} />;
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
    <section className="gv-aptpage" dir={dir}>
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
        <button type="button" onClick={toggle} aria-label={isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}>
          {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </nav>
      </header>
      <ApartmentBoard key={active.id} apartment={active} project={project} general={general} />
    </section>
  );
}
