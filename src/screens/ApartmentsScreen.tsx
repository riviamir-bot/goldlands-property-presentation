import { useEffect } from "react";
import { Columns3, Star } from "lucide-react";
import { BuildingFacade } from "../components/BuildingFacade";
import { StatusBadge } from "../components/StatusBadge";
import { useI18n } from "../i18n/LanguageContext";
import { formatNumber, formatPrice } from "../utils/format";
import { apartmentTypeLabel } from "../utils/apartmentTitle";
import type { Apartment } from "../types";

export interface ApartmentTableProps {
  apartments: Apartment[];
  showPrices: boolean;
  selection: Set<string>;
  compare: string[];
  onOpenApartment: (apartmentId: string) => void;
  onToggleSelection: (apartmentId: string) => void;
  onToggleCompare: (apartmentId: string) => void;
  onOpenCompare: () => void;
}

type ApartmentsScreenProps = ApartmentTableProps & { focusFloor?: string | null; onFocusFloorDone?: () => void };

export const MAX_COMPARE = 3;

type FloorKey = number | "ground" | "top" | null;

interface FloorGroup {
  floor: FloorKey;
  apartments: Apartment[];
}

const FLOOR_ORDER = (key: FloorKey) => (key === "ground" ? -1 : key === "top" ? 1e6 : key === null ? 2e6 : key);

/** Ground floor first (floor 0 or a garden apartment), then numbered floors, then a penthouse without a floor, then unknown. */
function floorKey(apartment: Apartment): FloorKey {
  const floor = apartment.floor;
  if (Number.isFinite(floor) && floor > 0) return floor;
  if (apartment.apartmentType === "garden" || floor === 0) return "ground";
  if (apartment.apartmentType === "penthouse") return "top";
  return null;
}

export function groupByFloor(apartments: Apartment[]): FloorGroup[] {
  const byFloor = new Map<FloorKey, Apartment[]>();
  for (const apartment of apartments) {
    const key = floorKey(apartment);
    byFloor.set(key, [...(byFloor.get(key) ?? []), apartment]);
  }
  return [...byFloor.entries()]
    .sort(([a], [b]) => FLOOR_ORDER(a) - FLOOR_ORDER(b))
    .map(([floor, items]) => ({
      floor,
      apartments: [...items].sort((x, y) => String(x.number ?? "").localeCompare(String(y.number ?? ""), undefined, { numeric: true })),
    }));
}

type TFn = ReturnType<typeof useI18n>["t"];

export function buildFacadeFloors(apartments: Apartment[], t: TFn) {
  return groupByFloor(apartments).map((group) => ({
    key: String(group.floor ?? "none"),
    label: group.floor === null ? "—" : group.floor === "ground" ? t("apartments.floorGround") : group.floor === "top" ? t("apartments.floorTop") : String(group.floor),
    total: group.apartments.length,
    available: group.apartments.filter((apartment) => apartment.status === "available").length,
  }));
}

/** Scroll to a floor's row and let it glow for a moment. */
export function flashFloorRow(key: string) {
  const row = document.getElementById(`gv-floor-${key}`);
  if (!row) return;
  row.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  row.classList.remove("gv-flash");
  void row.offsetWidth;
  row.classList.add("gv-flash");
  window.setTimeout(() => row.classList.remove("gv-flash"), 2600);
}

export function ApartmentsScreen({
  apartments,
  showPrices,
  selection,
  compare,
  onOpenApartment,
  onToggleSelection,
  onToggleCompare,
  onOpenCompare,
  focusFloor,
  onFocusFloorDone,
}: ApartmentsScreenProps) {
  const { t, language } = useI18n();
  const heading = t("apartments.heading");
  const eyebrow = t("apartments.eyebrow");
  const empty = t("apartments.none");
  const floorLabel = (floor: FloorKey) =>
    floor === null ? t("apartments.floorUnknown") : floor === "ground" ? t("apartments.floorGround") : floor === "top" ? t("apartments.floorTop") : t("apartments.floorHeading", { n: floor });

  const floorGroups = groupByFloor(apartments);
  const facadeFloors = buildFacadeFloors(apartments, t);
  const pickFloor = flashFloorRow;
  useEffect(() => {
    if (!focusFloor) return;
    const timer = window.setTimeout(() => {
      flashFloorRow(focusFloor);
      onFocusFloorDone?.();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [focusFloor, onFocusFloorDone]);

  return (
    <section className="gv-apt-section">
      <div className="gv-apt-head">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{heading}</h2>
        </div>
        <div className="gv-apt-head__tools">
          <span className="count-pill">{t("count.apartments", { count: apartments.length })}</span>
        </div>
      </div>

      {facadeFloors.length > 0 && <BuildingFacade floors={facadeFloors} hint={heading} onPick={pickFloor} />}

      {apartments.length > 0 ? (
        floorGroups.map((group, groupIndex) => (
        <div key={group.floor ?? "none"} id={`gv-floor-${group.floor ?? "none"}`} className="gv-apt-floor" style={{ ["--i" as string]: groupIndex }}>
        <h3 className="gv-apt-floor__title" aria-label={floorLabel(group.floor)}>
          <span className="gv-apt-floor__label">{typeof group.floor === "number" || group.floor === null ? t("field.floor") : ""}</span>
          <span className={typeof group.floor === "number" ? "gv-apt-floor__num" : "gv-apt-floor__num gv-apt-floor__num--word"}>
            {group.floor === null ? "—" : group.floor === "ground" ? t("apartments.floorGround") : group.floor === "top" ? t("apartments.floorTop") : group.floor}
          </span>
        </h3>
        <ul className={`gv-apt-list gv-apt-list--available`}>
          {group.apartments.map((apartment) => {
            const isSold = (apartment.status === "sold" || apartment.status === "unavailable");
            const isSelected = selection.has(apartment.id);
            const isCompared = compare.includes(apartment.id);
            const compareFull = !isCompared && compare.length >= MAX_COMPARE;
            const typeLabel = apartmentTypeLabel(t, apartment);
            const hasRooms = Number.isFinite(apartment.rooms) && apartment.rooms > 0;
            const numberLabel = t("apartment.numbered", { n: apartment.number || "—" });
            // Apartment number always comes before the room count.
            const details = [typeLabel ? numberLabel : "", hasRooms ? t("apartment.roomsHeading", { n: apartment.rooms }) : ""].filter(Boolean).join(" · ");
            const facts: Array<[string, string]> = [
              [t("field.area"), formatNumber(apartment.apartmentArea, t("unit.sqm"))],
              [t("field.balcony"), formatNumber(apartment.balconyArea, t("unit.sqm"))],
            ];
            return (
              <li key={apartment.id} className="gv-apt-item">
                <article
                  className={["gv-apt", isSold ? "gv-apt--sold" : "", isSelected ? "gv-apt--selected" : ""].filter(Boolean).join(" ")}
                  onClick={() => onOpenApartment(apartment.id)}
                >
                  <header className="gv-apt__head">
                    <h3>{typeLabel || numberLabel}</h3>
                    <StatusBadge status={apartment.status} />
                  </header>
                  {details && <p className="gv-apt__number">{details}</p>}
                  <dl className="gv-apt__facts">
                    {facts.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {showPrices && <p className="gv-apt__price">{isSold ? "—" : formatPrice(apartment.price, language)}</p>}
                  <footer className="gv-apt__actions">
                    {!isSold && (
                      <button
                        type="button"
                        className={isSelected ? "row-icon active" : "row-icon"}
                        aria-pressed={isSelected}
                        aria-label={isSelected ? t("apartment.unselect") : t("apartment.select")}
                        title={isSelected ? t("apartment.unselect") : t("apartment.select")}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleSelection(apartment.id);
                        }}
                      >
                        <Star size={18} fill={isSelected ? "currentColor" : "none"} />
                      </button>
                    )}
                    <button
                      type="button"
                      className={isCompared ? "row-icon active" : "row-icon"}
                      aria-pressed={isCompared}
                      disabled={compareFull}
                      aria-label={t("apartment.compare")}
                      title={compareFull ? t("compare.limit") : t("apartment.compare")}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleCompare(apartment.id);
                      }}
                    >
                      <Columns3 size={18} />
                    </button>
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
        </div>
        ))
      ) : (
        <div className="empty-state compact-empty-state">
          <h3>{empty}</h3>
        </div>
      )}
      {compare.length > 0 && (
        <div className="gv-apt-comparebar" role="region" aria-label={t("compare.title")}>
          <span className="gv-apt-comparebar__text">
            {compare.length > 1 ? t("compare.selected", { count: compare.length }) : t("apartments.comparePickMore")}
          </span>
          {compare.length > 1 && (
            <button type="button" className="gv-meeting-bar__button gv-meeting-bar__button--primary" onClick={onOpenCompare}>
              <Columns3 size={16} aria-hidden="true" />
              <span>{t("compare.button", { count: compare.length })}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
