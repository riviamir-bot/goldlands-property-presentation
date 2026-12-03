import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MoveHorizontal } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import type { Apartment } from "../types";
import { planKind } from "../utils/plans";
import { clampSplit, FULL_BOX, measureRenderBox, type Box } from "../utils/render-plan";
import { usePdfPageImage, type PlanImageState } from "./usePlanImage";

interface CompareSliderProps {
  renderSrc: string;
  apartment: Apartment;
  alt: string;
}

/** A rendering laid over the apartment's 2D plan; a draggable bar decides how much of each shows. */
export function CompareSlider({ renderSrc, apartment, alt }: CompareSliderProps) {
  if (planKind(apartment) === "image" && apartment.planUrl) {
    return <SliderView renderSrc={renderSrc} alt={alt} plan={{ status: "ready", src: apartment.planUrl }} />;
  }
  return <PdfSlider renderSrc={renderSrc} alt={alt} url={apartment.planUrl ?? ""} />;
}

function PdfSlider({ renderSrc, alt, url }: { renderSrc: string; alt: string; url: string }) {
  return <SliderView renderSrc={renderSrc} alt={alt} plan={usePdfPageImage(url, true)} />;
}

function SliderView({ renderSrc, alt, plan }: { renderSrc: string; alt: string; plan: PlanImageState }) {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(50);
  const [box, setBox] = useState<Box>(FULL_BOX);

  // Where the apartment sits inside the rendering (it is surrounded by background); the plan is fitted to that box.
  useEffect(() => {
    let cancelled = false;
    setBox(FULL_BOX);
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.onload = () => {
      if (!cancelled) setBox(measureRenderBox(probe) ?? FULL_BOX);
    };
    probe.src = renderSrc;
    return () => {
      cancelled = true;
    };
  }, [renderSrc]);

  const moveTo = (clientX: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (rect && rect.width > 0) setSplit(clampSplit(((clientX - rect.left) / rect.width) * 100));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event.clientX);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 15 : 5;
    if (event.key === "ArrowLeft") setSplit((value) => clampSplit(value - step));
    else if (event.key === "ArrowRight") setSplit((value) => clampSplit(value + step));
    else if (event.key === "Home") setSplit(0);
    else if (event.key === "End") setSplit(100);
    else return;
    event.preventDefault();
  };

  return (
    <div className="compare-slider" dir="ltr">
      <div ref={frame} className="compare-slider__stage" onPointerDown={onPointerDown} onPointerMove={onPointerMove}>
        {/* The plan is stretched to the rendering's exact box, so a point on one lines up with the same point on the other. */}
        <div className="compare-slider__plan">
          {plan.status === "ready" && (
            <img
              src={plan.src}
              alt=""
              draggable={false}
              style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
            />
          )}
          {plan.status === "loading" && <span className="compare-slider__note">{t("plan.loading")}</span>}
          {plan.status === "failed" && <span className="compare-slider__note">{t("gallery.compareFailed")}</span>}
        </div>
        <img
          className="compare-slider__render"
          src={renderSrc}
          alt={alt}
          draggable={false}
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        />
        <span className="compare-slider__tag compare-slider__tag--render">{t("gallery.compareRender")}</span>
      <div
        className="compare-slider__handle"
        style={{ left: `${split}%` }}
        role="slider"
        tabIndex={0}
        aria-label={t("gallery.compareSlider")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        onKeyDown={onKeyDown}
      >
        <span className="compare-slider__grip">
          <MoveHorizontal size={18} aria-hidden="true" />
        </span>
      </div>
      </div>
    </div>
  );
}
