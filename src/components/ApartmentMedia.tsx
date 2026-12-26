import { useMemo } from "react";
import { MediaViewer, type MediaItem } from "./MediaViewer";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment, Project } from "../types";
import { apartmentRenders } from "../utils/apartment-renders";
import { planCameras } from "../utils/planCameras";
import { planKind } from "../utils/plans";

/**
 * Everything about one apartment in one viewer, like the project gallery:
 * the plan first, then the whole-apartment rendering, then the other renderings.
 */
export function ApartmentMedia({ apartment, project, keyboard = false, renderFirst = false }: { apartment: Apartment; project?: Project; keyboard?: boolean; renderFirst?: boolean }) {
  const { t } = useI18n();
  const renders = useMemo(() => apartmentRenders(project, apartment), [project, apartment]);
  const kind = planKind(apartment);
  const hasPlan = kind !== "none";
  const title = t("apartment.title", { n: apartment.number });

  const items = useMemo<MediaItem[]>(() => {
    const plan: MediaItem[] =
      hasPlan && apartment.planUrl
        ? [{
            src: apartment.planUrl,
            caption: "",
            fallbackCaption: t("field.plan"),
            pdf: kind === "pdf",
            illustrative: false,
            cameras: planCameras(apartment.planUrl, renders.map((render) => render.src)),
            thumbLabel: kind === "pdf" ? t("field.plan") : undefined,
          }]
        : [];
    const renderItems = renders.map((render) => ({
      src: render.src,
      caption: render.caption,
      comparePlan: hasPlan && render.whole ? apartment : null,
    }));
    return renderFirst && renderItems.length > 0 ? [...renderItems, ...plan] : [...plan, ...renderItems];
  }, [apartment, hasPlan, kind, renders, renderFirst, t]);

  if (items.length === 0) return <div className="plan-viewer plan-viewer--empty">{t("apartment.noPlan")}</div>;

  return <MediaViewer className="apt-media" items={items} altPrefix={title} resetKey={apartment.id} keyboard={keyboard} />;
}
