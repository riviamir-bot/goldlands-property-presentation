import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, type LucideIcon } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { translateConstructionStage, translateProjectType } from "../i18n/project-values";
import type { Project } from "../types";
import { formatMonthYear } from "../utils/format";
import { makeLightLogo } from "../utils/lightLogo";
import { BrandLogo } from "./BrandLogo";

/** Shared building blocks of the Gold View look, used by the client page and the marketer presentation. */

export interface GlassTile {
  id: string;
  icon: LucideIcon;
  title: string;
  hint: string;
}

export const present = (value: string | undefined): value is string => Boolean(value && value.trim() && value.trim() !== "0");

export function factValue(project: Project, label: string) {
  return project.facts?.find((fact) => fact.label.trim() === label)?.value ?? "";
}

/** Project logos drawn in dark colours get a light banner; logos with white lettering stay on the dark glass. */
const DARK_LOGO_PROJECTS = new Set([
  "00d6a62b-e824-4b2a-a841-de2af840c84a",
  "0ae2e699-4c14-4d88-a0ae-46c7e9768d92",
  "3888b8cc-3af5-4c63-a84c-d5abe146da6f",
  "530ad0a3-0419-4b47-8abc-a5be8844a056",
  "7a50f821-d3b7-4c14-a512-340730023ee2",
  "bef0becc-dcde-44a9-adc7-a977f6a8de40",
  "fce2d2e9-cfbb-46a7-be94-f1d6363d596a"
]);

/** The project's own logo, kept in public/project-logos/<project id>.png. Falls back to the project name. */
export function ProjectLogo({ project }: { project: Project }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img className="gv-project-logo" src={`/project-logos/${project.id}.png`} alt={project.name} onError={() => setFailed(true)} />;
}

/** The project's logo in the light Gold View look. A hand-made `<id>-light.png` wins when it exists; otherwise the ordinary logo is recolored automatically, so every project, new ones included, gets it. */
export function LightLogo({ project, className }: { project: Project; className: string }) {
  const [src, setSrc] = useState<string | null>(`/project-logos/${project.id}-light.png`);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setSrc(`/project-logos/${project.id}-light.png`);
    setFailed(false);
  }, [project.id]);
  const fallback = () => {
    makeLightLogo(`/project-logos/${project.id}.png`).then(setSrc, () => setFailed(true));
    setSrc(null);
  };
  if (failed || !src) return failed ? <span className="gv-head__name" dir="auto">{project.name}</span> : <span className={`${className} gv-head__logo--pending`} aria-hidden="true" />;
  return <img className={className} src={src} alt={project.name} onError={src.endsWith("-light.png") ? fallback : () => setFailed(true)} />;
}

/** Large project logo with the estimated completion under it; used on the home page with a building render. */
export function ProjectHead({ project }: { project: Project }) {
  const { t, language } = useI18n();
  const completion = formatMonthYear(project.details?.constructionCompletionDate ?? "", language) || factValue(project, "צפי סיום עבודה");
  return (
    <div className="gv-head">
      <LightLogo project={project} className="gv-head__logo" />
      {completion && <p className="gv-head__date" dir="auto">{`${t("gv.completion")} ${completion}`}</p>}
    </div>
  );
}

/** Top of every Gold View screen: GOLDLANDS, and under it the project banner (logo and title) that stays on all project pages. */
export function GvHeader({ project, onBrandClick }: { project?: Project; onBrandClick?: () => void }) {
  // On the project home screen no project is passed: the banner sits above the tiles there instead.
  return (
    <>
      <header className="gv-header" dir="rtl">
        <span />
        <BrandLogo compact surface="gold" onClick={onBrandClick} />
      </header>
      {project && <ProjectBanner project={project} />}
    </>
  );
}

export function ProjectBanner({ project }: { project: Project }) {
  const { t, language } = useI18n();
  const summary = projectSummary(project, t, language);
  return (
    <div className={`gv-banner${DARK_LOGO_PROJECTS.has(project.id) ? " gv-banner--light" : ""}`}>
      <ProjectLogo key={project.id} project={project} />
      <div className="gv-banner__text">
        <h1 dir="auto">{project.location || project.name}</h1>
        {summary && <p dir="auto">{summary}</p>}
      </div>
    </div>
  );
}

/** The render behind every Gold View screen; dimmed and blurred behind section screens. */
export function GlassBackdrop({ image, dim }: { image?: string; dim?: boolean }) {
  return (
    <div className={`gv-backdrop${dim ? " gv-backdrop--dim" : ""}`} aria-hidden="true">
      {image && <img src={image} alt="" />}
    </div>
  );
}

export function projectSummary(project: Project, t: ReturnType<typeof useI18n>["t"], language: ReturnType<typeof useI18n>["language"]) {
  const completion = formatMonthYear(project.details?.constructionCompletionDate ?? "", language) || factValue(project, "צפי סיום עבודה");
  return [present(project.stats.units) ? `${project.stats.units} ${t("gv.units")}` : "", completion ? `${t("gv.completion")} ${completion}` : ""]
    .filter(Boolean)
    .join(" · ");
}

export function TileGrid({ label, tiles, onOpen }: { label: string; tiles: GlassTile[]; onOpen?: (id: string) => void }) {
  return (
    <nav className="gv-tiles" aria-label={label}>
      {tiles.map(({ id, icon: Icon, title, hint }, index) => {
        const content = (
          <>
            <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
            <strong>{title}</strong>
            <span>{hint}</span>
          </>
        );
        return onOpen ? (
          <button key={id} type="button" className="gv-tile" style={{ ["--i" as string]: index }} onClick={() => onOpen(id)}>
            {content}
          </button>
        ) : (
          <a key={id} className="gv-tile" style={{ ["--i" as string]: index }} href={`#${id}`}>
            {content}
          </a>
        );
      })}
    </nav>
  );
}

export function SectionBar({ title, onBack, project, children }: { title: string; onBack?: () => void; project?: Project; children?: ReactNode }) {
  const { t, dir } = useI18n();
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;
  return (
    <header className="gv-section-bar">
      {onBack && (
        <button type="button" className="gv-back" onClick={onBack}>
          <BackIcon size={20} aria-hidden="true" />
          {t("nav.back")}
        </button>
      )}
      <h1 dir="auto">{title}</h1>
      {project && <LightLogo project={project} className="gv-section-bar__logo" />}
      {children && <div className="gv-section-bar__end">{children}</div>}
    </header>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return <section className="gv-panel">{children}</section>;
}

export function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\n+/)
        .filter(Boolean)
        .map((paragraph, index) => (
          <p key={index} dir="auto">
            {paragraph}
          </p>
        ))}
    </>
  );
}

/** "About the project": description, key facts, developer. Internal details never appear here. */
const TAGLINES_HE: Record<string, string> = {
  "boutique living in the heart of tel aviv": "בוטיק במרכז תל אביב",
};
/** The tagline is stored in English for some projects; show a Hebrew line in the Hebrew view. */
function hebrewTagline(text: string) {
  if (/[\u0590-\u05FF]/.test(text)) return text;
  return /^boutiq\w* living in the heart of tel aviv\W*$/i.test(text.trim()) ? "בוטיק במרכז תל אביב" : text;
}

export function AboutSection({ project }: { project: Project }) {
  const { t, language } = useI18n();
  const details = project.details;
  const facts = (
    [
      [t("gv.units"), project.stats.units],
      [t("gv.floors"), factValue(project, "קומות") || project.stats.floors],
      [t("gv.stage"), translateConstructionStage(details?.constructionStage ?? "", language)],
      [t("gv.completion"), formatMonthYear(details?.constructionCompletionDate ?? "", language) || factValue(project, "צפי סיום עבודה")],
      [t("overview.developer"), details?.developerCompany ?? ""],
      [t("overview.paymentTerms"), details?.paymentTerms ?? ""],
      [t("overview.architect"), project.architect ?? ""],
    ] as Array<[string, string]>
  ).filter(([, value]) => present(value));
  const shared = project.sharedDetails;
  const sharedFacts = (
    shared
      ? [
          [t("overview.type"), shared.projectType ? translateProjectType(shared.projectType, language) : ""],
          [t("overview.companyNumber"), shared.companyNumber ?? ""],
          [t("overview.bank"), shared.financingBank ?? ""],
          [t("overview.block"), shared.block ?? ""],
          [t("overview.parcel"), shared.parcel ?? ""],
          [t("overview.buildings"), shared.buildingCount ?? ""],
          [t("overview.existingUnits"), shared.existingUnits ?? ""],
          [t("overview.newUnits"), shared.newUnits ?? ""],
          [t("overview.start"), formatMonthYear(shared.constructionStartDate ?? "", language)],
        ]
      : []
  ).filter((entry): entry is [string, string] => present(entry[1]));
  const allFacts = [...facts, ...sharedFacts];
  const links = [
    [t("overview.priceList"), shared?.links?.priceList],
    [t("overview.presentation"), shared?.links?.presentation],
    [t("overview.registrationForm"), shared?.links?.registrationForm],
    [t("overview.website"), shared?.links?.website],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  return (
    <div className="gv-about">
      <div className="gv-about__text">
        {project.tagline && (
          <p className="gv-lead" dir="auto">
            {language === "he" ? hebrewTagline(project.tagline) : project.tagline}
          </p>
        )}
        <Paragraphs text={project.description} />
        {links.length > 0 && (
          <div className="gv-links">
            {links.map(([label, url]) => (
              <a key={label} className="gv-cta gv-cta--compact" href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            ))}
          </div>
        )}
        {project.developerAbout && (
          <>
            <h2>{t("overview.aboutDeveloper")}</h2>
            <Paragraphs text={project.developerAbout} />
          </>
        )}
      </div>
      {allFacts.length > 0 && (
        <dl className="gv-facts">
          {allFacts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd dir="auto">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {project.heroImage && (
        <div className="gv-about__img">
          <img src={project.heroImage} alt={project.name} loading="lazy" />
        </div>
      )}
    </div>
  );
}

/** Disclaimer shown at the bottom of the client page. */
export function LegalFooter() {
  const { t } = useI18n();
  return (
    <footer className="gv-legal" aria-label={t("legal.heading")}>
      <nav aria-label={t("legal.heading")}>
        <a href="https://www.goldlands.co.il/מדיניות-הפרטיות/" target="_blank" rel="noopener noreferrer">{t("legal.privacy")}</a>
        <a href="https://www.goldlands.co.il/הצהרת-נגישות/" target="_blank" rel="noopener noreferrer">{t("legal.accessibility")}</a>
        <a href="#contact">{t("legal.contact")}</a>
      </nav>
      <details>
        <summary>{t("legal.transparency")}</summary>
        <p>{t("legal.tracking")}</p>
      </details>
      <details>
        <summary>{t("legal.terms")}</summary>
        <p dir="auto">{t("legal.disclaimer")}</p>
      </details>
    </footer>
  );
}
