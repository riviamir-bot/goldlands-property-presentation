import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Columns2, Maximize2, Minimize2, X } from "lucide-react";
import { CompareSlider } from "./CompareSlider";
import { PdfPlanImage } from "./PdfPlanImage";
import { PlanCameras, PlanLocator } from "./PlanCameras";
import { ZoomableImage } from "./ZoomableImage";
import { useFullscreen } from "../hooks/useFullscreen";
import { useI18n } from "../i18n/LanguageContext";
import { translateCaption } from "../i18n/content-terms";
import type { Apartment } from "../types";
import type { PlanCamera } from "../utils/planCameras";

export interface MediaItem {
  src: string;
  /** Caption as stored (Hebrew); translated for display. */
  caption: string;
  /** Apartment whose plan this rendering can be compared against, if any. */
  comparePlan?: Apartment | null;
  /** A rendering of the whole apartment. */
  whole?: boolean;
  /** A PDF plan: drawn as an image instead of a plain <img>. */
  pdf?: boolean;
  /** Shown instead of the generic "project rendering" when there is no caption, e.g. "תוכנית". */
  fallbackCaption?: string;
  /** False for a plan: no "illustrative only" note. */
  illustrative?: boolean;
  /** Text shown in the thumbnail instead of the image (a PDF plan has no image to show). */
  thumbLabel?: string;
  /** On a plan: camera points, each opening another item of this viewer. */
  cameras?: PlanCamera[];
  /** A rendering shared by several apartments. */
  shared?: boolean;
}

interface MediaViewerProps {
  items: MediaItem[];
  /** Prefix for alt text, e.g. the project name. */
  altPrefix: string;
  /** Row above the frame (gallery groups, plan/renderings tabs); stays in full screen. */
  header?: ReactNode;
  /** Changing it goes back to the first item. */
  resetKey?: string;
  className?: string;
  /** Arrow keys move between items. Off where several viewers share a page; full screen always allows it. */
  keyboard?: boolean;
  /** The item to open on. */
  initialSrc?: string;
  /** When set, the viewer is a full-window layer and closing it (button, Escape, "back to the plan") calls this. */
  onClose?: () => void;
  /** Open with the comparison to the plan already on. */
  initialCompare?: boolean;
}

/** The project gallery viewer: swipe, arrows, counter, plan comparison, full screen and thumbnails. */
export function MediaViewer({ items, altPrefix, header, resetKey, className, keyboard = true, initialSrc, onClose, initialCompare = false }: MediaViewerProps) {
  const { t, dir, language } = useI18n();
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex((item) => item.src === initialSrc)));
  const [drag, setDrag] = useState(0);
  const [controlsHost, setControlsHost] = useState<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [comparing, setComparing] = useState(initialCompare);
  const fullscreen = useFullscreen();
  const isFullscreen = onClose ? true : fullscreen.isFullscreen;
  const toggle = onClose ?? fullscreen.toggle;
  const lastResetKey = useRef(resetKey);
  const trackRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const current = Math.min(index, Math.max(items.length - 1, 0));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isFullscreen || !dialog || dialog.open) return;
    // A modal dialog is in the browser's top layer, above the chat widget and every page overlay.
    if (typeof dialog.showModal === "function") {
      try {
        dialog.showModal();
      } catch {
        dialog.open = true;
      }
    } else {
      dialog.open = true;
    }
  }, [isFullscreen]);

  useEffect(() => {
    if (lastResetKey.current === resetKey) return;
    lastResetKey.current = resetKey;
    setIndex(0);
  }, [resetKey]);

  // As a layer it owns the page: Escape closes it and the page behind does not scroll.
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("has-fullscreen-layer");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("has-fullscreen-layer");
    };
  }, [onClose]);

  // Another picture or project ends the comparison.
  const comparedAt = useRef(`${index}|${resetKey}`);
  useEffect(() => {
    if (comparedAt.current === `${index}|${resetKey}`) return;
    comparedAt.current = `${index}|${resetKey}`;
    setComparing(false);
  }, [index, resetKey]);

  const step = (delta: number) => setIndex((value) => (Math.min(value, items.length - 1) + delta + items.length) % items.length);

  useEffect(() => {
    if (items.length < 2 || !(keyboard || isFullscreen)) return undefined;
    // The arrow that points in the reading direction moves forward.
    const forwardKey = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backKey = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === forwardKey) step(1);
      if (event.key === backKey) step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, items.length, keyboard, isFullscreen]);

  const onSwipeMove = (dx: number) => {
    setDragging(true);
    setDrag(dx);
  };
  const onSwipeEnd = (dx: number, velocity: number) => {
    setDragging(false);
    setDrag(0);
    const width = trackRef.current?.getBoundingClientRect().width ?? 600;
    if (Math.abs(dx) > width * 0.18 || Math.abs(velocity) > 0.4) step((dx < 0) === (dir === "rtl") ? -1 : 1);
  };

  if (items.length === 0) return null;

  const active = items[current];
  const caption = translateCaption(active.caption, language) || active.fallbackCaption || t("gallery.projectRender");
  const alt = `${altPrefix} - ${caption}`;
  const comparePlan = active.comparePlan ?? null;

  const planIndex = items.findIndex((item) => item.cameras && item.cameras.length > 0);
  const plan = planIndex >= 0 ? items[planIndex] : null;
  const openCamera = (src: string) => {
    const target = items.findIndex((item) => item.src === src);
    if (target >= 0) setIndex(target);
  };
  const camerasOf = (item: MediaItem) =>
    item.cameras && item.cameras.length > 0
      ? (picture: { width: number; height: number; scale: number }) => <PlanCameras cameras={item.cameras!} {...picture} onOpen={openCamera} />
      : undefined;
  /** The spot on the plan the open rendering was taken from. */
  const activeCamera = plan && current !== planIndex ? plan.cameras!.find((camera) => camera.src === active.src) : undefined;

  const PrevIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = dir === "rtl" ? ChevronLeft : ChevronRight;
  const rootClass = ["gallery-screen", className ?? "", isFullscreen ? "gallery-screen--fullscreen" : ""].filter(Boolean).join(" ");

  const content = (
    <section className={rootClass}>
      {!isFullscreen && header}

      <div className={current === planIndex ? "gallery-frame gallery-frame--cameras" : "gallery-frame"}>
        <div className="zoomable__host" ref={setControlsHost} />
        {comparing && comparePlan ? (
          <CompareSlider key={active.src} renderSrc={active.src} apartment={comparePlan} alt={alt} />
        ) : active.pdf ? (
          <div className="gallery-track">
            <div className="gallery-slide">
              <PdfPlanImage url={active.src} alt={alt} overlay={camerasOf(active)} />
            </div>
          </div>
        ) : (
          <div className="gallery-track" ref={trackRef}>
            {items.map((item, itemIndex) => {
              const count = items.length;
              const offset = count > 2 ? ((itemIndex - current + count + 1) % count) - 1 : itemIndex - current;
              if (Math.abs(offset) > 1) return null;
              const place = offset * (dir === "rtl" ? -1 : 1) * 100;
              return (
                <div
                  key={itemIndex}
                  // As a layer, a room rendering fills the window; plans and whole-apartment pictures stay complete.
                  className={onClose && item.illustrative !== false && !item.comparePlan ? "gallery-slide gallery-slide--fill" : "gallery-slide"}
                  // fill only when the picture's shape is close to the window's; a tall one would be cut off
                  onLoadCapture={(event) => {
                    const image = event.target as HTMLImageElement;
                    const shape = image.naturalWidth / image.naturalHeight / (window.innerWidth / window.innerHeight);
                    image.toggleAttribute("data-fill", Math.min(shape, 1 / shape) > 0.8);
                  }}
                  style={{
                    transform: `translate3d(calc(${place}% + ${drag}px), 0, 0)`,
                    transition: dragging ? "none" : "transform 0.35s cubic-bezier(0.22, 0.8, 0.3, 1)",
                  }}
                  aria-hidden={offset !== 0}
                >
                  {offset === 0 ? (
                    <ZoomableImage
                      key={item.src}
                      controlsHost={controlsHost}
                      src={item.src}
                      alt={alt}
                      overlay={camerasOf(item)}
                      onSwipeMove={count > 1 ? onSwipeMove : undefined}
                      onSwipeEnd={count > 1 ? onSwipeEnd : undefined}
                    />
                  ) : item.pdf ? null : (
                    <img src={item.src} alt="" draggable={false} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* While comparing, the slider's own two labels sit in these corners. */}
        {!comparing && (
          <div className="render-caption" aria-live="polite">
            <span className="render-caption__title" dir="auto">{caption}</span>
            {active.illustrative !== false && <span className="render-caption__note">{t("gallery.illustrative")}</span>}
          </div>
        )}

        {items.length > 1 && !comparing && (
          <>
            <button className="gallery-arrow gallery-arrow--prev" onClick={() => step(-1)} aria-label={t("gallery.prev")}>
              <PrevIcon size={26} />
            </button>
            <button className="gallery-arrow gallery-arrow--next" onClick={() => step(1)} aria-label={t("gallery.next")}>
              <NextIcon size={26} />
            </button>
          </>
        )}

        {plan && activeCamera && !comparing && <PlanLocator planSrc={plan.src} pdf={Boolean(plan.pdf)} camera={activeCamera} onBack={onClose ?? (() => setIndex(planIndex))} />}

        {comparePlan && (
          <button
            className={comparing ? "gallery-toolbar__button gallery-toolbar__button--text gallery-compare active" : "gallery-toolbar__button gallery-toolbar__button--text gallery-compare"}
            type="button"
            aria-pressed={comparing}
            onClick={() => setComparing((value) => !value)}
          >
            <Columns2 size={18} aria-hidden="true" />
            <span>{comparing ? t("gallery.compareExit") : t("gallery.compare")}</span>
          </button>
        )}

        <div className="gallery-toolbar">
          {items.length > 1 && (
            <span className="gallery-counter">
              {current + 1} / {items.length}
            </span>
          )}
          <button
            className="gallery-toolbar__button"
            type="button"
            onClick={toggle}
            aria-label={onClose ? t("common.close") : isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}
            title={onClose ? t("common.close") : isFullscreen ? t("gallery.exitFullscreen") : t("gallery.fullscreen")}
          >
            {onClose ? <X size={20} /> : isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>

      {!isFullscreen && items.length > 1 && (
        <div className="gallery-thumbs" aria-label={t("section.gallery")}>
          {items.map((item, itemIndex) => (
            <button
              key={item.src}
              className={itemIndex === current ? "gallery-thumb active" : "gallery-thumb"}
              onClick={() => setIndex(itemIndex)}
              aria-label={translateCaption(item.caption, language) || item.fallbackCaption || t("gallery.image", { n: itemIndex + 1 })}
              title={translateCaption(item.caption, language) || item.fallbackCaption || undefined}
              aria-current={itemIndex === current}
            >
              {item.thumbLabel ? <span className="gallery-thumb__label">{item.thumbLabel}</span> : <img src={item.src} alt="" loading="lazy" />}
            </button>
          ))}
        </div>
      )}
      {!isFullscreen && <p className="gallery-hint">{plan && current === planIndex ? t("plan.camerasHint") : t("gallery.zoomHint")}</p>}
    </section>
  );

  // Escape scrolling containers and stacking contexts (especially in mobile Safari).
  // Keep the ordinary viewer layout intact when leaving the full-screen presentation.
  if (isFullscreen) {
    return createPortal(
      <dialog
        ref={dialogRef}
        className="gv gallery-fullscreen-dialog"
        dir={dir}
        aria-label={t("gallery.fullscreen")}
        onCancel={(event) => {
          event.preventDefault();
          toggle();
        }}
      >
        {content}
      </dialog>,
      document.body,
    );
  }
  return content;
}
