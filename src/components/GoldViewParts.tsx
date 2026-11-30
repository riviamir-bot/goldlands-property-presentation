import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, type LucideIcon } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { translateConstructionStage, translateProjectType } from "../i18n/project-values";
import type { Project } from "../types";
import { formatMonthYear } from "../utils/format";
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

/** The project's own logo, kept in public/project-logos/<project id>.png. Falls back to the project name. */
export function ProjectLogo({ project }: { project: Project }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="gv-project-name">{project.name}</span>;
  return <img className="gv-project-logo" src={`/project-logos/${project.id}.png`} alt={project.name} onError={() => setFailed(true)} />;
}

/** Top bar on every Gold View screen: project logo and GOLDLANDS, each on its own side, in their original colours. */
export function GvHeader({ project, onBrandClick }: { project?: Project; onBrandClick?: () => void }) {
  return (
    <header className="gv-header" dir="rtl">
      {project ? <ProjectLogo project={project} /> : <span />}
      <BrandLogo compact surface="gold" onClick={onBrandClick} />
    </header>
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
      {tiles.map(({ id, icon: Icon, title, hint }) => {
        const content = (
          <>
            <Icon size={24} strokeWidth={1.5} aria-hidden="true" />
            <strong>{title}</strong>
            <span>{hint}</span>
          </>
        );
        return onOpen ? (
          <button key={id} type="button" className="gv-tile" onClick={() => onOpen(id)}>
            {content}
          </button>
        ) : (
          <a key={id} className="gv-tile" href={`#${id}`}>
            {content}
          </a>
        );
      })}
    </nav>
  );
}

export function SectionBar({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  const { t, dir } = useI18n();
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;
  return (
    <header className="gv-section-bar">
      <button type="button" className="gv-back" onClick={onBack}>
        <BackIcon size={20} aria-hidden="true" />
        {t("nav.back")}
      </button>
      <h1 dir="auto">{title}</h1>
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
    <>
      <Panel>
        {project.tagline && (
          <p className="gv-lead" dir="auto">
            {project.tagline}
          </p>
        )}
        <Paragraphs text={project.description} />
      </Panel>
      {allFacts.length > 0 && (
        <Panel>
          <dl className="gv-facts">
            {allFacts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd dir="auto">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}
      {links.length > 0 && (
        <Panel>
          <div className="gv-links">
            {links.map(([label, url]) => (
              <a key={label} className="gv-cta gv-cta--compact" href={url} target="_blank" rel="noreferrer">
                {label}
              </a>
            ))}
          </div>
        </Panel>
      )}
      {project.developerAbout && (
        <Panel>
          <h2>{t("overview.aboutDeveloper")}</h2>
          <Paragraphs text={project.developerAbout} />
        </Panel>
      )}
    </>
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
