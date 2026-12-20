import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment } from "../types";

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const frame = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value]);
  return <>{shown}</>;
}

/** Three numbers under the project banner that count up when the page opens. */
export function ProjectCounters({ apartments }: { apartments: Apartment[] }) {
  const { t } = useI18n();
  if (apartments.length === 0) return null;
  const floors = new Set(apartments.map((a) => a.floor).filter((f) => f !== null && f !== undefined)).size;
  const available = apartments.filter((a) => a.status === "available").length;
  const items = [
    { value: apartments.length, label: t("gv.units") },
    { value: floors, label: t("gv.floors") },
    { value: available, label: t("gv.availableNow") },
  ].filter((item) => item.value > 0);
  return (
    <div className="gv-counters" role="group">
      {items.map((item, index) => (
        <div key={item.label} className="gv-counters__item" style={{ ["--i" as string]: index }}>
          <b><CountUp value={item.value} /></b>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
