import { useEffect, useMemo, useState } from "react";
import { PlanViewer } from "../components/PlanViewer";
import { StatusBadge } from "../components/StatusBadge";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment } from "../types";
import { formatNumber, formatPrice } from "../utils/format";
import { apartmentTitle } from "../utils/apartmentTitle";

interface PlanScreenProps {
  apartments: Apartment[];
  initialApartmentId: string | null;
  showPrices: boolean;
  /** Marketer presentation only: pick or compare the open apartment right from its plan. */
  selection?: Set<string>;
  compare?: string[];
  onToggleSelection?: (apartmentId: string) => void;
  onToggleCompare?: (apartmentId: string) => void;
}

const MAX_COMPARE = 3;

export function PlanScreen({ apartments, initialApartmentId, showPrices, selection, compare, onToggleSelection, onToggleCompare }: PlanScreenProps) {
  const { t, language } = useI18n();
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

  return (
    <section className="gv-plans">
      <ul className="gv-plans__list" aria-label={t("plans.pick")}>
        {apartments.map((apartment) => (
          <li key={apartment.id}>
            <button type="button" className={apartment.id === active.id ? "gv-plans__item active" : "gv-plans__item"} aria-pressed={apartment.id === active.id} onClick={() => setActiveId(apartment.id)}>
              <b>{apartment.number || "—"}</b>
              <span>
                <strong>{Number.isFinite(apartment.rooms) && apartment.rooms > 0 ? t("apartment.roomsHeading", { n: apartment.rooms }) : apartmentTitle(t, apartment)}</strong>
                <small>{`${formatNumber(apartment.apartmentArea, t("unit.sqm"))} · ${t("field.floor")} ${apartment.floor}`}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="gv-plans__viewer">
        {active.planUrl ? (
          <PlanViewer apartment={active} />
        ) : (
          <div className="empty-state compact-empty-state">
            <h2>{t("plans.noneForApartment")}</h2>
          </div>
        )}
      </div>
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
