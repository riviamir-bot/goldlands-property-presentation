import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { bandCenter, type FacadeConfig } from "../data/facades";
import { useI18n } from "../i18n/LanguageContext";
import { formatNumber, formatPrice } from "../utils/format";
import { StatusBadge } from "./StatusBadge";
import type { Apartment } from "../types";

const RAIL_KEYS = ["8", "7", "6", "5", "4", "3", "2", "1", "ground"];

function floorKeyOf(apartment: Apartment) {
  const floor = apartment.floor;
  if (Number.isFinite(floor) && floor > 0) return String(floor);
  if (apartment.apartmentType === "garden" || floor === 0) return "ground";
  return null;
}

const railLabel = (key: string) => (key === "ground" ? "0" : key);

/** The project's real building render. It opens as the photo, then redraws itself as a gold architectural drawing. Pick a floor, then an apartment. */
export function BuildingRender({
  config,
  apartments,
  showPrices,
  alt,
  onOpenApartment,
  panelTop,
}: {
  config: FacadeConfig;
  apartments: Apartment[];
  showPrices: boolean;
  alt: string;
  onOpenApartment: (id: string) => void;
  /** Shown at the top of the floor panel (the three project counters). */
  panelTop?: ReactNode;
}) {
  const { t, language } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [flying, setFlying] = useState<{ x: number; y: number } | null>(null);
  const touched = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);

  const generic = Boolean(config.generic);
  /** Calibrated from a JSON file: floors come from the data, the rail sits at config.railX. */
  const dynamic = generic || !config.drawing;
  const byFloor = useMemo(() => {
    const map = new Map<string, Apartment[]>();
    for (const apartment of apartments) {
      const key = floorKeyOf(apartment);
      if (!key || !config.bands[key]) continue;
      map.set(key, [...(map.get(key) ?? []), apartment].sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })));
    }
    return map;
  }, [apartments, config]);

  const keys = useMemo(() => {
    if (!dynamic) return RAIL_KEYS.filter((key) => byFloor.has(key));
    return [...byFloor.keys()].sort((a, b) => (a === "ground" ? 1 : b === "ground" ? -1 : Number(b) - Number(a)));
  }, [dynamic, byFloor]);

  // After load, light one floor so it is clear the floors can be switched.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      if (!touched.current) setSelected((current) => current ?? (byFloor.has("4") && !dynamic ? "4" : dynamic ? (keys[Math.floor(keys.length / 2)] ?? null) : null));
    }, reduce ? 0 : 1100);
    return () => window.clearTimeout(timer);
  }, [byFloor, generic, keys]);

  const floorTitle = (key: string) => (key === "ground" ? t("apartments.floorGround") : key === "8" && !dynamic ? t("apartments.floorTop") : t("apartments.floorHeading", { n: key }));
  const list = selected ? byFloor.get(selected) ?? [] : [];

  const railPos = config.railX ?? config.width - 200;
  const railTop = 150;
  const railBottom = config.height - 166;
  const railCenter = (key: string) => {
    if (generic) {
      const i = keys.indexOf(key);
      return keys.length < 2 ? (railTop + railBottom) / 2 : railTop + 30 + ((railBottom - railTop - 60) * i) / (keys.length - 1);
    }
    if (!config.drawing) return bandCenter(config, key, railPos);
    return key === "8" ? 240 : bandCenter(config, key, 1040);
  };
  const centers = keys.map(railCenter);
  const railLineTop = !dynamic || generic ? 150 : Math.min(...centers, 9999) - 50;
  const railLineBottom = generic ? railBottom : !dynamic ? 1100 : Math.max(...centers, 0) + 50;
  const railX = generic ? config.width - 1243 : config.drawing ? 0 : railPos - 1000;

  const scrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const y = ((event.clientY - box.top) / box.height) * config.height;
    let best: string | null = null;
    let distance = Infinity;
    for (const key of keys) {
      const d = Math.abs(railCenter(key) - y);
      if (d < distance) {
        distance = d;
        best = key;
      }
    }
    if (best && best !== selected) {
      touched.current = true;
      setSelected(best);
      try {
        navigator.vibrate?.(8);
      } catch {
        /* not supported */
      }
    }
  };

  const open = (apartment: Apartment, x: number, y: number) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      onOpenApartment(apartment.id);
      return;
    }
    setFlying({ x: (x / config.width) * 100, y: (y / config.height) * 100 });
    window.setTimeout(() => {
      onOpenApartment(apartment.id);
      window.setTimeout(() => setFlying(null), 600);
    }, 1050);
  };

  const pinX = (key: string, index: number, count: number) => {
    if (key === "8" && config.drawing) return 560;
    const set = config.pins[String(count)] ?? config.pins[String(Math.min(count, 2))] ?? [600];
    return set[index % set.length] ?? 600;
  };

  return (
    <section className="gv-render" aria-label={t("apartments.heading")}>
      <div className="gv-render__stage" ref={stage} dir="ltr" style={{ "--ar": config.width / config.height } as CSSProperties}>
        <div
          className={`gv-render__world${flying ? " is-flying" : ""}`}
          style={flying ? ({ ["--ox" as string]: `${flying.x}%`, ["--oy" as string]: `${flying.y}%` } as React.CSSProperties) : undefined}
        >
          <img src={config.image} alt={alt} width={config.width} height={config.height} draggable={false} />
          <svg className="gv-render__ui" viewBox={`0 0 ${config.width} ${config.height}`}>
            {selected && !generic && <path className="gv-shade" fillRule="evenodd" d={`M0 0H${config.width}V${config.height}H0Z M${config.bands[selected].split(" ").join(" L")}Z`} />}
            {!generic && keys.map((key) => (
              <polygon
                key={key}
                className={`gv-band${hovered === key && selected !== key ? " is-hover" : ""}`}
                points={config.bands[key]}
                onPointerEnter={(e) => { setHovered(key); if (e.pointerType === "mouse") { touched.current = true; setSelected(key); } }}
                onPointerLeave={() => setHovered((current) => (current === key ? null : current))}
                onClick={() => { touched.current = true; setSelected(key); }}
              />
            ))}
            {selected && !generic && <polygon className="gv-edge" points={config.bands[selected]} />}
            <g transform={`translate(${railX} 0)`}>
            <text className="gv-rail__title" x="1000" y={railLineTop - 30}>{t("gv.facade.floor")}</text>
            <line className="gv-rail__line" x1="1010" x2="1010" y1={railLineTop} y2={railLineBottom} />
            {keys.map((key) => {
              const cy = railCenter(key);
              const on = selected === key;
              return (
                <g key={key} className={`gv-rail${on ? " is-on" : ""}`} onClick={() => { touched.current = true; setSelected(key); }}>
                  <rect x="990" y={cy - 26} width="110" height="52" fill="transparent" />
                  <line x1="1006" x2={on ? 1040 : 1024} y1={cy} y2={cy} />
                  <text x="1056" y={cy + 14}>{railLabel(key)}</text>
                </g>
              );
            })}
            </g>
            {selected && !generic &&
              list.map((apartment, index) => {
                const x = pinX(selected, index, list.length);
                const y = bandCenter(config, selected, x);
                const sold = apartment.status === "sold" || apartment.status === "unavailable";
                return (
                  <g key={apartment.id} className={`gv-pin${sold ? " is-sold" : ""}`} style={{ animationDelay: `${index * 110}ms` }} onClick={() => open(apartment, x, y)}>
                    <rect x={x - 50} y={y - 60} width="100" height="110" fill="transparent" />
                    {!sold && <circle className="gv-pin__ring" cx={x} cy={y} r="14" />}
                    <circle className="gv-pin__dot" cx={x} cy={y} r={sold ? 9 : 8} />
                    <rect className="gv-pin__label" x={x - 42} y={y - 78} width="84" height="52" rx="26" />
                    <text x={x} y={y - 40}>{apartment.number}</text>
                  </g>
                );
              })}
          </svg>
        </div>
        <div className="gv-render__scrub" onPointerDown={(e) => { scrubbing.current = true; e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }} onPointerMove={(e) => scrubbing.current && scrub(e)} onPointerUp={() => (scrubbing.current = false)} onPointerCancel={() => (scrubbing.current = false)} />
      </div>
      <div className="gv-render__panel">
        {panelTop && <div className="gv-render__panelhead">{panelTop}</div>}
        <h2>{t("gv.facade.choose")}</h2>
        <p className="gv-render__touch">{t("gv.facade.scrub")}</p>
        <input
          className="gv-render__slider"
          type="range"
          min={0}
          max={Math.max(0, keys.length - 1)}
          step={1}
          value={selected ? keys.length - 1 - keys.indexOf(selected) : 0}
          aria-label={t("gv.facade.floor")}
          onChange={(e) => { touched.current = true; setSelected(keys[keys.length - 1 - Number(e.target.value)] ?? null); }}
        />
        {!selected ? null : (
          <>
            <div className="gv-render__big" key={selected}>
              <small>{t("gv.facade.floor")}</small>
              <b>{railLabel(selected)}</b>
              <span>{[...new Set(list.map((a) => a.rooms))].sort((x, y) => x - y).map((n) => t("overview.roomsN", { n })).join(" · ")}</span>
            </div>
            <ul className="gv-render__apts">
              {list.map((apartment, index) => {
                const x = generic ? 0 : pinX(selected, index, list.length);
                return (
                  <li key={apartment.id} style={{ animationDelay: `${index * 80}ms` }}>
                    <button type="button" onClick={() => open(apartment, generic ? config.width / 2 : x, generic ? railCenter(selected) : bandCenter(config, selected, x))}>
                      <b className="gv-render__num">{apartment.number}</b>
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
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
