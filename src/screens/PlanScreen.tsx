import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Columns2 } from "lucide-react";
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
import { apartmentRenders, projectOnlyRenders } from "../utils/apartment-renders";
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
function Pictures({ items, name, onOpen, shown, onShow }: { items: MediaItem[]; name: (item: MediaItem) => string; onOpen: (src: string) => void; shown?: string | null; onShow?: (src: string) => void }) {
  const { t, dir } = useI18n();
  const [chosen, setChosen] = useState<string | null>(null);
  /** Width / height of the large rendering, so its name can sit on the picture itself. */
  const [ratio, setRatio] = useState(1.6);
  const picture = items.find((item) => item.src === (shown ?? chosen)) ?? items[0];
  if (!picture) return null;
  const show = (src: string) => (onShow ?? setChosen)(src);
  const step = (delta: number) => show(items[(items.indexOf(picture) + delta + items.length) % items.length].src);
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <div className="gv-apt__rooms">
      <div className="gv-apt__big">
        <button type="button" onClick={() => onOpen(picture.src)}>
          <figure style={{ ["--ratio" as string]: ratio }}>
            <img src={picture.src} alt={name(picture)} onLoad={(event) => event.currentTarget.naturalHeight && setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)} />
            {/* a caption that only repeats the apartment number says nothing here */}
            {!/^דירה\s+[\d-]+$/.test(picture.caption) && <span>{name(picture)}</span>}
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
            <button type="button" aria-current={item === picture} title={name(item)} aria-label={name(item)} onClick={() => show(item.src)}>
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
  /** The viewer was opened with the "compare to the plan" button. */
  const [openCompare, setOpenCompare] = useState(false);
  const [chosenTab, setChosenTab] = useState<Tab | null>(null);
  const [hover, setHover] = useState<PlanCamera | null>(null);
  /** The rendering beside the plan: the camera last clicked, or the one the mouse is on. */
  const [beside, setBeside] = useState<string | null>(null);
  const plan = items.find((item) => item.cameras);
  const renders = items.filter((item) => item !== plan);
  const whole = renders.find((item) => item.whole);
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
    ? (picture: { width: number; height: number; scale: number }) => <PlanCameras cameras={plan.cameras!} {...picture} preview={false} onHover={setHover} onOpen={setBeside} />
    : undefined;

  const besidePlan = rooms.length ? rooms : whole ? [whole] : [];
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
            {besidePlan.length > 0 && <Pictures items={besidePlan} name={name} onOpen={setOpenSrc} shown={hover?.src ?? beside} onShow={setBeside} />}
          </div>
        )}
        {tab === "whole" && whole && (
          <div>
            <button type="button" className="gv-apt__whole" onClick={() => setOpenSrc(whole.src)}>
              <img src={whole.src} alt={name(whole)} />
            </button>
            {whole.comparePlan && (
              <button
                type="button"
                className="gallery-toolbar__button gallery-toolbar__button--text gallery-compare"
                onClick={() => {
                  setOpenCompare(true);
                  setOpenSrc(whole.src);
                }}
              >
                <Columns2 size={18} aria-hidden="true" />
                <span>{t("gallery.compare")}</span>
              </button>
            )}
          </div>
        )}
        {tab === "rooms" && <Pictures items={rooms} name={name} onOpen={setOpenSrc} />}
        {tab === "general" && <Pictures items={general} name={fullName} onOpen={setOpenSrc} />}
      </div>
      {openSrc && <MediaViewer items={tab === "general" ? general : ordered} initialSrc={openSrc} altPrefix={t("apartment.title", { n: apartment.number })} initialCompare={openCompare} onClose={() => { setOpenSrc(null); setOpenCompare(false); }} />}
    </>
  );
}

export function PlanScreen({ apartments, project, initialApartmentId, showPrices, selection, compare, onToggleSelection, onToggleCompare, onShowAll }: PlanScreenProps) {
  const { t, language, dir } = useI18n();
  const defaultApartment = useMemo(() => {
    const withWhole = apartments.filter((apartment) => apartmentRenders(project, apartment).some((render) => render.whole));
    return withWhole.find((apartment) => apartment.planUrl) ?? withWhole[0] ?? apartments.find((apartment) => apartment.planUrl) ?? apartments[0];
  }, [apartments, project]);
  const [activeId, setActiveId] = useState(initialApartmentId);

  useEffect(() => setActiveId(initialApartmentId), [initialApartmentId]);
  // with many apartments the picker scrolls sideways: keep the open one in sight
  const picker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = picker.current;
    const button = row?.querySelector('[aria-pressed="true"]');
    if (!row || !button) return;
    const at = button.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    if (at.left < box.left || at.right > box.right) row.scrollLeft += at.left + at.width / 2 - (box.left + box.width / 2);
  }, [activeId]);
  const { isFullscreen, toggle } = useFullscreen();
  const general = useMemo<MediaItem[]>(() => projectOnlyRenders(project, apartments).map(({ src, caption }) => ({ src, caption })), [project, apartments]);

  const active = apartments.find((apartment) => apartment.id === activeId) ?? defaultApartment;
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

  return (
    <section className="gv-aptpage" dir={dir}>
      <header className="gv-apt__head">
        <h2>{apartmentTitle(t, { ...active, rooms: 0, floor: 0 })}</h2>
        <p>
          {[
            active.rooms > 0 ? `${active.rooms} ${t("field.rooms")}` : "",
            active.floor > 0 ? `${t("field.floor")} ${active.floor}` : "",
            active.apartmentArea > 0 ? formatNumber(active.apartmentArea, t("unit.sqm")) : "",
            active.balconyArea > 0 ? `${t("field.balcony")} ${formatNumber(active.balconyArea, t("unit.sqm"))}` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          <StatusBadge status={active.status} />
        </p>
        {showPrices && !sold && <span className="gv-apt__price">{formatPrice(active.price, language)}</span>}
      </header>
      <div className="gv-apt__actions">
        {onToggleSelection && onToggleCompare && (
          <>
            {!sold && (
              <button type="button" aria-pressed={isSelected} onClick={() => onToggleSelection(active.id)}>
                {isSelected ? t("apartment.unselect") : t("apartment.select")}
              </button>
            )}
            <button type="button" aria-pressed={isCompared} disabled={compareFull} onClick={() => onToggleCompare(active.id)}>
              {t("apartment.compare")}
            </button>
          </>
        )}
        <button type="button" onClick={toggle} aria-label={isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}>
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>
      <ApartmentBoard key={active.id} apartment={active} project={project} general={general} />
      <div ref={picker} className="gv-apt__picker" role="group" aria-label={t("plans.pick")}>
        <span>{t("plans.pick")}</span>
        {apartments.map((apartment) => (
          <button key={apartment.id} type="button" aria-pressed={apartment.id === active.id} data-sold={apartment.status === "sold" || apartment.status === "unavailable" || undefined} onClick={() => setActiveId(apartment.id)}>
            {t("apartment.title", { n: apartment.number })}
          </button>
        ))}
        <button type="button" className="gv-apt__all" onClick={onShowAll}>{t("plans.all")}</button>
      </div>
    </section>
  );
}
