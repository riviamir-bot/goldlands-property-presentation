import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Columns3, Star } from "lucide-react";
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

const remembered: { projectId: string; floor: string | null; rooms: number | null; available: boolean; scroll: number } = { projectId: "", floor: null, rooms: null, available: false, scroll: 0 };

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
  const { t, language, dir } = useI18n();
  const Arrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const projectKey = apartments[0]?.projectId ?? "";
  if (remembered.projectId !== projectKey) Object.assign(remembered, { projectId: projectKey, floor: null, rooms: null, available: false, scroll: 0 });
  // Filters and scroll position survive a visit to a plan page and the way back to the table.
  const [floorFilter, setFloorFilter] = useState<string | null>(remembered.floor);
  const [roomsFilter, setRoomsFilter] = useState<number | null>(remembered.rooms);
  const [availableOnly, setAvailableOnly] = useState(remembered.available);
  useEffect(() => {
    remembered.floor = floorFilter;
    remembered.rooms = roomsFilter;
    remembered.available = availableOnly;
  }, [floorFilter, roomsFilter, availableOnly]);
  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>(".gv-section-view");
    if (scroller && remembered.scroll) scroller.scrollTop = remembered.scroll;
    return () => {
      if (scroller) remembered.scroll = scroller.scrollTop;
    };
  }, []);
  const empty = t("apartments.none");

  const floorOptions = useMemo(() => groupByFloor(apartments).map((group) => ({ key: String(group.floor ?? "none"), floor: group.floor })), [apartments]);
  const roomOptions = useMemo(() => [...new Set(apartments.map((apartment) => apartment.rooms).filter((rooms) => Number.isFinite(rooms) && rooms > 0))].sort((x, y) => x - y), [apartments]);
  const availableCount = apartments.filter((apartment) => apartment.status === "available").length;
  const floorChip = (floor: FloorKey) =>
    floor === null ? "—" : floor === "ground" ? t("apartments.floorGround") : floor === "top" ? t("apartments.floorTop") : String(floor);

  const visible = apartments.filter(
    (apartment) =>
      (floorFilter === null || String(floorKey(apartment) ?? "none") === floorFilter) &&
      (roomsFilter === null || apartment.rooms === roomsFilter) &&
      (!availableOnly || apartment.status === "available"),
  );
  const floorGroups = groupByFloor(visible);
  const rows = floorGroups.flatMap((group) => group.apartments);

  useEffect(() => {
    if (!focusFloor) return;
    const timer = window.setTimeout(() => {
      flashFloorRow(focusFloor);
      onFocusFloorDone?.();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [focusFloor, onFocusFloorDone]);

  const chip = (label: string, active: boolean, onClick: () => void) => (
    <button type="button" className={active ? "gv-chip active" : "gv-chip"} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <section className="gv-apts">
      <aside className="gv-apts__filters" aria-label={t("filter.title")}>
        <h2>{t("filter.title")}</h2>
        {floorOptions.length > 1 && (
          <div className="gv-apts__group">
            <span>{t("field.floor")}</span>
            <div className="gv-apts__chips">
              {chip(t("filter.all"), floorFilter === null, () => setFloorFilter(null))}
              {floorOptions.map((option) => chip(floorChip(option.floor), floorFilter === option.key, () => setFloorFilter(option.key)))}
            </div>
          </div>
        )}
        {roomOptions.length > 1 && (
          <div className="gv-apts__group">
            <span>{t("filter.rooms")}</span>
            <div className="gv-apts__chips">
              {chip(t("filter.all"), roomsFilter === null, () => setRoomsFilter(null))}
              {roomOptions.map((rooms) => chip(String(rooms), roomsFilter === rooms, () => setRoomsFilter(rooms)))}
            </div>
          </div>
        )}
        <div className="gv-apts__group">
          <span>{t("field.status")}</span>
          <div className="gv-apts__chips">
            {chip(t("filter.all"), !availableOnly, () => setAvailableOnly(false))}
            {chip(t("filter.availableOnly"), availableOnly, () => setAvailableOnly(true))}
          </div>
        </div>
        <p className="gv-apts__count">{t("filter.availableCount", { available: availableCount, total: apartments.length })}</p>
      </aside>

      {rows.length > 0 ? (
        <div className="gv-apts__table" role="list">
          <div className="gv-apthead" aria-hidden="true">
            <span className="gv-apthead__floor">{t("field.floor")}</span>
            <div className="gv-aptrow gv-aptrow--head">
              <span>{t("field.apartment")}</span>
              <span>{t("field.rooms")}</span>
              <span>{t("field.area")}</span>
              <span>{t("field.balcony")}</span>
              <span>{showPrices ? t("field.price") : ""}</span>
              <span>{t("field.status")}</span>
              <span />
              <span />
            </div>
          </div>
          {floorGroups.map((group) => {
            const floor = group.floor;
            const availableHere = group.apartments.filter((a) => a.status === "available").length;
            return (
              <div className="gv-aptgroup" key={String(floor ?? "none")}>
                <div className="gv-aptgroup__floor" id={`gv-floor-${floor ?? "none"}`}>
                  <small>{t("field.floor")}</small>
                  <b className={floor !== null && !/^\d+$/.test(String(floorChip(floor))) ? "is-word" : undefined}>{floor === null ? "—" : floorChip(floor)}</b>
                  <span className={availableHere > 0 ? "has" : ""}>{availableHere > 0 ? t("apartments.floorAvail", { n: availableHere }) : t("apartments.floorNone")}</span>
                </div>
                <div className="gv-aptgroup__rows">
                  {group.apartments.map((apartment) => {
            const index = rows.indexOf(apartment);
            const isSold = apartment.status === "sold" || apartment.status === "unavailable";
            const isSelected = selection.has(apartment.id);
            const isCompared = compare.includes(apartment.id);
            const compareFull = !isCompared && compare.length >= MAX_COMPARE;
            const typeLabel = apartmentTypeLabel(t, apartment);
            const hasRooms = Number.isFinite(apartment.rooms) && apartment.rooms > 0;
            return (
              <article
                key={apartment.id}
                role="listitem"
                tabIndex={0}
                className={["gv-aptrow", isSold ? "gv-aptrow--sold" : "", isSelected ? "gv-aptrow--selected" : ""].filter(Boolean).join(" ")}
                style={{ ["--i" as string]: index }}
                onClick={() => onOpenApartment(apartment.id)}
                onKeyDown={(event) => {
                  if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault();
                    onOpenApartment(apartment.id);
                  }
                }}
              >
                <span className="gv-aptrow__num">
                  <b>{apartment.number || "—"}</b>
                  {typeLabel && <small>{typeLabel}</small>}
                </span>
                <span className="gv-aptrow__cell" data-label={t("field.rooms")}>{hasRooms ? formatNumber(apartment.rooms) : "—"}</span>
                <span className="gv-aptrow__cell" data-label={t("field.area")}>{formatNumber(apartment.apartmentArea, t("unit.sqm"))}</span>
                <span className="gv-aptrow__cell gv-aptrow__cell--muted" data-label={t("field.balcony")}>{apartment.balconyArea > 0 ? formatNumber(apartment.balconyArea, t("unit.sqm")) : "—"}</span>
                <span className="gv-aptrow__price">{showPrices ? (isSold ? "—" : formatPrice(apartment.price, language)) : ""}</span>
                <span className="gv-aptrow__status"><StatusBadge status={apartment.status} /></span>
                <span className="gv-aptrow__actions">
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
                </span>
                <Arrow className="gv-aptrow__go" size={20} strokeWidth={1.4} aria-hidden="true" />
              </article>
            );
                  })}
                </div>
              </div>
            );
          })}
        </div>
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
