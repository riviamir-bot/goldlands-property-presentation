import { useEffect, useMemo, useRef, useState } from "react";
import { bandCenter, type FacadeConfig } from "../data/facades";
import { useI18n } from "../i18n/LanguageContext";
import { formatNumber, formatPrice } from "../utils/format";
import { StatusBadge } from "./StatusBadge";
import type { Apartment } from "../types";

function floorKeyOf(apartment: Apartment) {
  const floor = apartment.floor;
  if (Number.isFinite(floor) && floor > 0) return String(floor);
  if (apartment.apartmentType === "garden" || floor === 0) return "ground";
  return null;
}

const floorLabel = (key: string) => (key === "ground" ? "0" : key);
const xRange = (points: string) => {
  const xs = points.split(" ").map((pair) => Number(pair.split(",")[0]));
  return [Math.min(...xs), Math.max(...xs)] as const;
};

/** The project render edge to edge. Pick a floor and a thin straight line marks it; its apartments are pins on the building. Filter by rooms or slide through the floors. */
export function BuildingExplorer({
  config,
  apartments,
  showPrices,
  alt,
  onOpenApartment,
  onShowTable,
}: {
  config: FacadeConfig;
  apartments: Apartment[];
  showPrices: boolean;
  alt: string;
  onOpenApartment: (id: string) => void;
  onShowTable?: () => void;
}) {
  const { t, language } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const [rooms, setRooms] = useState<number | null>(null);
  const touched = useRef(false);
  const generic = Boolean(config.generic);
  const u = config.width / 1400;

  const byFloor = useMemo(() => {
    const map = new Map<string, Apartment[]>();
    for (const apartment of apartments) {
      const key = floorKeyOf(apartment);
      if (!key || (!generic && !config.bands[key])) continue;
      map.set(key, [...(map.get(key) ?? []), apartment].sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })));
    }
    return map;
  }, [apartments, config, generic]);

  /** Floors from the lowest up. */
  const floors = useMemo(() => [...byFloor.keys()].sort((a, b) => (a === "ground" ? -1 : b === "ground" ? 1 : Number(a) - Number(b))), [byFloor]);
  const roomOptions = useMemo(() => [...new Set(apartments.map((a) => a.rooms).filter((n) => n > 0))].sort((a, b) => a - b), [apartments]);

  // After load, mark one floor so it is clear the floors can be switched.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      if (!touched.current) setSelected((current) => current ?? floors[Math.floor(floors.length / 2)] ?? null);
    }, reduce ? 0 : 900);
    return () => window.clearTimeout(timer);
  }, [floors]);

  const pick = (key: string) => {
    touched.current = true;
    setSelected(key);
  };

  const all = selected ? byFloor.get(selected) ?? [] : [];
  const shown = all.filter((a) => rooms === null || a.rooms === rooms);
  const band = selected && !generic ? config.bands[selected] : null;
  let line: { x0: number; x1: number; y: number } | null = null;
  if (band && selected) {
    const [minX, maxX] = xRange(band);
    line = { x0: Math.max(0, minX - config.width * 0.03), x1: Math.min(maxX + config.width * 0.07, config.width * 0.94), y: bandCenter(config, selected, (minX + maxX) / 2) };
  }
  const pinX = (index: number, count: number) => {
    const set = config.pins[String(count)] ?? config.pins[String(Math.min(count, 2))] ?? [config.width / 2];
    return set[index % set.length] ?? config.width / 2;
  };
  const floorTitle = selected ? floorLabel(selected) : "";

  return (
    <section className="gvx" aria-label={t("section.apartments")}>
      <img className="gvx__img" src={config.image} alt={alt} draggable={false} />
      <div className="gvx__shade" aria-hidden="true" />
      <svg className="gvx__svg" viewBox={`0 0 ${config.width} ${config.height}`} preserveAspectRatio="xMidYMid slice">
        {!generic &&
          floors.map((key) => (
            <polygon key={key} className="gvx-band" points={config.bands[key]} onPointerEnter={(e) => e.pointerType === "mouse" && pick(key)} onClick={() => pick(key)} />
          ))}
        {line && selected && (
          <g key={selected} className="gvx-line">
            <line x1={line.x0} x2={line.x1} y1={line.y} y2={line.y} pathLength={1} />
            <circle cx={line.x1} cy={line.y} r={9 * u} />
            <circle cx={line.x1} cy={line.y} r={3.6 * u} className="gvx-line__core" />
            <text x={line.x1} y={line.y - 24 * u} style={{ fontSize: 30 * u }}>{floorTitle}</text>
          </g>
        )}
        {!generic &&
          shown.map((apartment) => {
            const index = all.indexOf(apartment);
            const x = pinX(index, all.length);
            const y = selected ? bandCenter(config, selected, x) : 0;
            const sold = apartment.status === "sold" || apartment.status === "unavailable";
            return (
              <g key={apartment.id} className={`gv-pin${sold ? " is-sold" : ""}`} style={{ animationDelay: `${index * 110}ms` }} onClick={() => onOpenApartment(apartment.id)}>
                <rect x={x - 40 * u} y={y - 50 * u} width={80 * u} height={90 * u} fill="transparent" />
                {!sold && <circle className="gv-pin__ring" cx={x} cy={y} r={11 * u} style={{ strokeWidth: 2 * u }} />}
                <circle className="gv-pin__dot" cx={x} cy={y} r={(sold ? 7 : 6.5) * u} style={{ strokeWidth: 2.4 * u }} />
                <rect className="gv-pin__label" x={x - 28 * u} y={y - 56 * u} width={56 * u} height={34 * u} rx={17 * u} style={{ strokeWidth: 1.2 * u }} />
                <text x={x} y={y - 32 * u} style={{ fontSize: 22 * u }}>{apartment.number}</text>
              </g>
            );
          })}
      </svg>

      {selected && (
        <aside className="gvx__panel" key={selected}>
          <small>{t("gv.facade.floor")}</small>
          <b>{floorTitle}</b>
          <h2>{t("gv.v3.floorApts", { n: floorTitle })}</h2>
          {shown.length === 0 ? (
            <p>{t("gv.v3.noneOnFloor")}</p>
          ) : (
            <ul>
              {shown.map((apartment, i) => (
                <li key={apartment.id} style={{ animationDelay: `${i * 70}ms` }}>
                  <button type="button" onClick={() => onOpenApartment(apartment.id)}>
                    <b>{apartment.number}</b>
                    <span>
                      <strong>{t("overview.roomsN", { n: apartment.rooms })}</strong>
                      <small>
                        {formatNumber(apartment.apartmentArea, t("unit.sqm"))}
                        {showPrices && apartment.price > 0 ? ` · ${formatPrice(apartment.price, language)}` : ""}
                      </small>
                    </span>
                    <StatusBadge status={apartment.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}

      <div className="gvx__bar">
        <label className="gvx__field">
          <span>{t("gv.facade.floor")}</span>
          <input
            type="range"
            min={0}
            max={Math.max(0, floors.length - 1)}
            step={1}
            value={selected ? Math.max(0, floors.indexOf(selected)) : 0}
            disabled={floors.length < 2}
            aria-label={t("gv.facade.floor")}
            onChange={(e) => pick(floors[Number(e.target.value)] ?? floors[0])}
          />
          <output>{floorTitle || "–"}</output>
        </label>
        {roomOptions.length > 1 && (
          <div className="gvx__field" role="group" aria-label={t("gv.v3.rooms")}>
            <span>{t("gv.v3.rooms")}</span>
            <div className="gvx__chips">
              <button type="button" className={rooms === null ? "is-on" : ""} aria-pressed={rooms === null} onClick={() => setRooms(null)}>{t("gv.v3.all")}</button>
              {roomOptions.map((n) => (
                <button key={n} type="button" className={rooms === n ? "is-on" : ""} aria-pressed={rooms === n} onClick={() => setRooms(rooms === n ? null : n)}>{n}</button>
              ))}
            </div>
          </div>
        )}
        {onShowTable && (
          <button type="button" className="gvx__table" onClick={onShowTable}>{t("gv.v3.viewTable")}</button>
        )}
      </div>
    </section>
  );
}
