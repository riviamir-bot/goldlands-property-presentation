import { useEffect, useMemo, useState } from "react";
import { Columns2, Maximize2, Minimize2 } from "lucide-react";
import { CompareSlider } from "./CompareSlider";
import { PlanViewer } from "./PlanViewer";
import { ZoomableImage } from "./ZoomableImage";
import { useFullscreen } from "../hooks/useFullscreen";
import { useI18n } from "../i18n/LanguageContext";
import { translateCaption } from "../i18n/content-terms";
import type { Apartment, Project } from "../types";
import { apartmentRenders } from "../utils/apartment-renders";
import { planKind } from "../utils/plans";

type Tab = "plan" | "renders";

/** One apartment's plan and renderings (the whole-apartment one first), so a client sees all of it in one place. */
export function ApartmentMedia({ apartment, project }: { apartment: Apartment; project?: Project }) {
  const { t, language } = useI18n();
  const renders = useMemo(() => apartmentRenders(project, apartment), [project, apartment]);
  const hasPlan = planKind(apartment) !== "none";
  const [tab, setTab] = useState<Tab>(hasPlan ? "plan" : "renders");
  const [index, setIndex] = useState(0);
  const [comparing, setComparing] = useState(false);
  const { isFullscreen, toggle: toggleFullscreen, exit: exitFullscreen } = useFullscreen();

  useEffect(() => {
    setTab(hasPlan ? "plan" : "renders");
    setIndex(0);
    setComparing(false);
    exitFullscreen();
  }, [apartment.id, hasPlan, exitFullscreen]);

  if (renders.length === 0) return <PlanViewer apartment={apartment} />;

  const active = renders[Math.min(index, renders.length - 1)];
  const caption = translateCaption(active.caption, language) || t("gallery.projectRender");
  const canCompare = hasPlan && active.whole;
  const showRenders = tab === "renders" || !hasPlan;
  const fullscreenLabel = isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen");

  return (
    <div className="apt-media">
      {hasPlan && (
        <div className="apt-media__tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!showRenders} className={!showRenders ? "active" : undefined} onClick={() => setTab("plan")}>
            {t("field.plan")}
          </button>
          <button type="button" role="tab" aria-selected={showRenders} className={showRenders ? "active" : undefined} onClick={() => setTab("renders")}>
            {t("apartment.tabRenders")} <span className="apt-media__count">{renders.length}</span>
          </button>
        </div>
      )}

      {!showRenders ? (
        <PlanViewer apartment={apartment} />
      ) : (
        <div className={isFullscreen ? "apt-media__viewer apt-media__viewer--fullscreen" : "apt-media__viewer"}>
          <div className="apt-media__stage">
            {comparing && canCompare ? (
              <CompareSlider key={active.src} renderSrc={active.src} apartment={apartment} alt={caption} />
            ) : (
              <ZoomableImage key={active.src} src={active.src} alt={caption} />
            )}
            <button type="button" className="plan-viewer__open" onClick={toggleFullscreen} title={fullscreenLabel} aria-label={fullscreenLabel}>
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
          <div className="apt-media__caption">
            <span dir="auto">{caption}</span>
            <small>{t("gallery.illustrative")}</small>
            {canCompare && (
              <button type="button" className={comparing ? "mini-button active" : "mini-button"} aria-pressed={comparing} onClick={() => setComparing((value) => !value)}>
                <Columns2 size={15} />
                {comparing ? t("gallery.compareExit") : t("gallery.compare")}
              </button>
            )}
          </div>
          {renders.length > 1 && (
            <ul className="apt-media__thumbs">
              {renders.map((render, renderIndex) => (
                <li key={render.src}>
                  <button
                    type="button"
                    className={renderIndex === index ? "active" : undefined}
                    aria-label={translateCaption(render.caption, language) || t("gallery.projectRender")}
                    aria-pressed={renderIndex === index}
                    onClick={() => {
                      setIndex(renderIndex);
                      setComparing(false);
                    }}
                  >
                    <img src={render.src} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
