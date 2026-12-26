import type { ComponentProps } from "react";
import { ZoomableImage } from "./ZoomableImage";
import { useI18n } from "../i18n/LanguageContext";
import { usePdfPageImage } from "./usePlanImage";

/**
 * Draws the first page of a PDF plan as a sharp image, so it zooms like a rendering
 * instead of opening in the browser's PDF viewer (often Adobe on Windows).
 * Falls back to the browser viewer only if drawing fails.
 */
export function PdfPlanImage({ url, alt, overlay }: { url: string; alt: string; overlay?: ComponentProps<typeof ZoomableImage>["overlay"] }) {
  const { t } = useI18n();
  const state = usePdfPageImage(url);

  if (state.status === "ready") return <ZoomableImage src={state.src} alt={alt} resetKey={url} overlay={overlay} />;
  if (state.status === "failed") return <iframe src={`${url}#view=FitH`} title={alt} />;
  return <div className="plan-viewer__loading">{t("plan.loading")}</div>;
}
