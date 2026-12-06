import { Columns3, FileSearch, Star } from "lucide-react";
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
}

type ApartmentsScreenProps = ApartmentTableProps;

export const MAX_COMPARE = 3;

export function ApartmentsScreen({
  apartments,
  showPrices,
  selection,
  compare,
  onOpenApartment,
  onToggleSelection,
  onToggleCompare,
}: ApartmentsScreenProps) {
  const { t, language } = useI18n();
  const heading = t("apartments.heading");
  const eyebrow = t("apartments.eyebrow");
  const empty = t("apartments.none");

  return (
    <section className="gv-apt-section">
      <div className="gv-apt-head">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{heading}</h2>
        </div>
        <span className="count-pill">{t("count.apartments", { count: apartments.length })}</span>
      </div>

      {apartments.length > 0 ? (
        <ul className={`gv-apt-list gv-apt-list--available`}>
          {apartments.map((apartment) => {
            const isSold = apartment.status === "sold";
            const isSelected = selection.has(apartment.id);
            const isCompared = compare.includes(apartment.id);
            const compareFull = !isCompared && compare.length >= MAX_COMPARE;
            const typeLabel = apartmentTypeLabel(t, apartment);
            const hasRooms = Number.isFinite(apartment.rooms) && apartment.rooms > 0;
            const keyFacts: Array<[string, string]> = [[t("field.floor"), String(apartment.floor || "—")]];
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
                    <h3>{typeLabel || (hasRooms ? t("apartment.roomsHeading", { n: apartment.rooms }) : t("apartment.title", { n: apartment.number || "—" }))}</h3>
                    <StatusBadge status={apartment.status} />
                  </header>
                  {(hasRooms || typeLabel) && <p className="gv-apt__number">{typeLabel && hasRooms ? `${t("apartment.roomsHeading", { n: apartment.rooms })} · ` : ""}{t("apartment.numbered", { n: apartment.number || "—" })}</p>}
                  <dl className="gv-apt__facts gv-apt__facts--key">
                    {keyFacts.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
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
                    {apartment.planUrl && (
                      <span className="gv-apt__plan">
                        <FileSearch size={16} aria-hidden="true" /> {t("field.plan")}
                      </span>
                    )}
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
      ) : (
        <div className="empty-state compact-empty-state">
          <h3>{empty}</h3>
        </div>
      )}
    </section>
  );
}
