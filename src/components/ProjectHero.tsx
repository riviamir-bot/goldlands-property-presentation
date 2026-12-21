import type { CSSProperties } from "react";
import { useI18n } from "../i18n/LanguageContext";
import type { Project } from "../types";
import { LightLogo, projectSummary } from "./GoldViewParts";

export interface HeroStat {
  value: string;
  label: string;
}

/** Opening page of a project: the render edge to edge, the project logo, one line about the project, and one way in. */
export function ProjectHero({ project, image, stats, onEnter }: { project: Project; image?: string; stats: HeroStat[]; onEnter?: () => void }) {
  const { t, language } = useI18n();
  const summary = projectSummary(project, t, language);
  const step = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <section className="gv3-hero" aria-label={project.name}>
      {image && <img className="gv3-hero__img" src={image} alt={project.name} />}
      <div className="gv3-hero__logo" style={step(0)}>
        <LightLogo project={project} className="gv3-hero__logoimg" />
      </div>
      <div className="gv3-hero__text">
        <h1 dir="auto" style={step(1)}>{project.location || project.name}</h1>
        {summary && <p dir="auto" style={step(2)}>{summary}</p>}
        {onEnter && (
          <button type="button" className="gv3-hero__cta" style={step(3)} onClick={onEnter}>
            {t("gv.v3.enter")}
          </button>
        )}
      </div>
      {stats.length > 0 && (
        <dl className="gv3-hero__stats">
          {stats.map((stat, i) => (
            <div key={stat.label} style={step(4 + i)}>
              <dd>{stat.value}</dd>
              <dt>{stat.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
