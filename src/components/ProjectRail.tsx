import { useState } from "react";
import { Ellipsis, House, LayoutGrid } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import type { GlassTile } from "./GoldViewParts";

/** The slim vertical menu of a project: one icon per section, the opening page first. The GV mark leads back to all projects. */
export function ProjectRail({ tiles, current, onSelect, onBrand }: { tiles: GlassTile[]; current: string; onSelect: (id: string) => void; onBrand: () => void }) {
  const { t } = useI18n();
  const [more, setMore] = useState(false);
  const MAIN = new Set(["", "apartments", "plans", "gallery"]);
  const items = [{ id: "", icon: House, title: t("gv.v3.home") }, ...tiles.map(({ id, icon, title }) => ({ id, icon, title }))];
  return (
    <nav className={more ? "gv3-rail is-more" : "gv3-rail"} aria-label={t("gv.v3.menu")}>
      <button type="button" className="gv3-rail__brand" onClick={onBrand} title={t("gv.allProjects")} aria-label={t("gv.allProjects")}>
        <LayoutGrid size={21} strokeWidth={1.3} aria-hidden="true" />
        <span>{t("gv.allProjects")}</span>
      </button>
      <ul>
        {items.map(({ id, icon: Icon, title }) => (
          <li key={id || "home"} className={MAIN.has(id) ? undefined : "gv3-rail__secondary"}>
            <button type="button" className={id === current ? "is-on" : ""} aria-current={id === current ? "page" : undefined} onClick={() => { setMore(false); onSelect(id); }}>
              <Icon size={21} strokeWidth={1.3} aria-hidden="true" />
              <span>{title}</span>
            </button>
          </li>
        ))}
        <li className="gv3-rail__morebtn">
          <button type="button" className={more ? "is-on" : ""} aria-expanded={more} onClick={() => setMore((value) => !value)}>
            <Ellipsis size={21} strokeWidth={1.3} aria-hidden="true" />
            <span>{t("gv.v3.more")}</span>
          </button>
        </li>
      </ul>
      {more && (
        <ul className="gv3-rail__sheet">
          {items.filter(({ id }) => !MAIN.has(id)).map(({ id, icon: Icon, title }) => (
            <li key={id}>
              <button type="button" className={id === current ? "is-on" : ""} onClick={() => { setMore(false); onSelect(id); }}>
                <Icon size={21} strokeWidth={1.3} aria-hidden="true" />
                <span>{title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
