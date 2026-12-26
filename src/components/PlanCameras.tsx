import { useState, type SyntheticEvent } from "react";
import { usePdfPageImage } from "./usePlanImage";
import { useI18n } from "../i18n/LanguageContext";
import { translateCaption } from "../i18n/content-terms";
import { previewSide, type PlanCamera } from "../utils/planCameras";

/** Keeps a press on a camera from also starting a pan, a swipe or a double-click zoom of the plan. */
const keepFromPlan = (event: SyntheticEvent) => event.stopPropagation();

/** A soft wedge of light from the camera, in the plan's own pixels. */
function Beam({ camera, width, height, reach }: { camera: PlanCamera; width: number; height: number; reach: number }) {
  const half = (30 * Math.PI) / 180;
  const dx = reach * Math.cos(half);
  const dy = reach * Math.sin(half);
  return (
    <g transform={`translate(${camera.x * width} ${camera.y * height}) rotate(${camera.angle})`}>
      <path d={`M0 0 L${dx} ${-dy} A${reach} ${reach} 0 0 1 ${dx} ${dy} Z`} />
    </g>
  );
}

/** Camera buttons laid over an apartment plan; each opens the rendering taken from that point. */
export function PlanCameras({ cameras, width, height, scale, onOpen, preview = true, onHover, current }: { /** The rendering on show beside the plan: its camera stays lit. */ current?: string | null; onHover?: (camera: PlanCamera | null) => void; preview?: boolean; cameras: PlanCamera[]; width: number; height: number; scale: number; onOpen: (src: string) => void }) {
  const { t, language, dir } = useI18n();
  const [hot, setHot] = useState<PlanCamera | null>(null);
  const reach = width * 0.13;
  const lit = hot ?? cameras.find((camera) => camera.src === current);

  return (
    <div className="plan-cams">
      {lit && (
        <svg className="plan-cams__beam" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <defs>
            <radialGradient id="plan-cam-beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r={reach}>
              <stop offset="0" stopColor="#c39a45" stopOpacity="0.62" />
              <stop offset="1" stopColor="#c39a45" stopOpacity="0" />
            </radialGradient>
          </defs>
          <Beam camera={lit} width={width} height={height} reach={reach} />
        </svg>
      )}
      {cameras.map((camera) => {
        const label = translateCaption(camera.label, language);
        const enter = () => {
          setHot(camera);
          onHover?.(camera);
        };
        const leave = () => {
          setHot((current) => (current === camera ? null : current));
          onHover?.(null);
        };
        return (
          <button
            key={camera.src}
            type="button"
            className={camera.src === current ? "plan-cam plan-cam--on" : "plan-cam"}
            style={{ left: `${camera.x * 100}%`, top: `${camera.y * 100}%`, transform: `translate(-50%, -50%) scale(${1 / scale})` }}
            aria-label={t("plan.openCamera", { name: label })}
            onPointerDown={keepFromPlan}
            onDoubleClick={keepFromPlan}
            onPointerEnter={(event) => event.pointerType === "mouse" && enter()}
            onPointerLeave={leave}
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && enter()}
            onBlur={leave}
            onClick={(event) => {
              event.stopPropagation();
              leave();
              onOpen(camera.src);
            }}
          >
            <svg viewBox="-26 -26 52 52" aria-hidden="true">
              <path className="plan-cam__tip" d="M13.4 -7.4 L25 0 L13.4 7.4 Z" transform={`rotate(${camera.angle})`} />
              <circle className="plan-cam__disc" r="16" />
              <g className="plan-cam__glyph">
                <path d="M-7.6 -3.4 h3 l1.6 -2.4 h6 l1.6 2.4 h3 a1 1 0 0 1 1 1 v7.4 a1 1 0 0 1 -1 1 h-15.2 a1 1 0 0 1 -1 -1 v-7.4 a1 1 0 0 1 1 -1 Z" />
                <circle cy="1.1" r="2.7" />
              </g>
            </svg>
          </button>
        );
      })}
      {preview && hot && (
        <div
          className={`plan-cams__preview plan-cams__preview--${previewSide(hot)}`}
          style={{ left: `${hot.x * 100}%`, top: `${hot.y * 100}%`, ["--unzoom" as string]: 1 / scale }}
          dir={dir}
          aria-hidden="true"
        >
          <img src={hot.src} alt="" draggable={false} />
          <span>{translateCaption(hot.label, language)}</span>
        </div>
      )}
    </div>
  );
}

function MiniPlan({ src, camera, onBack }: { src: string; camera: PlanCamera; onBack: () => void }) {
  const { t } = useI18n();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  return (
    <button type="button" className="plan-mini" onClick={onBack} aria-label={t("plan.back")}>
      <span className="plan-mini__picture">
        <img src={src} alt="" draggable={false} onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
        {size && (
          <svg viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
            <Beam camera={camera} width={size.width} height={size.height} reach={size.width * 0.2} />
            <circle cx={camera.x * size.width} cy={camera.y * size.height} r={size.width * 0.02} strokeWidth={size.width * 0.006} />
          </svg>
        )}
      </span>
      <span className="plan-mini__text">{t("plan.back")}</span>
    </button>
  );
}

function PdfMiniPlan({ url, camera, onBack }: { url: string; camera: PlanCamera; onBack: () => void }) {
  const state = usePdfPageImage(url);
  return state.status === "ready" ? <MiniPlan src={state.src} camera={camera} onBack={onBack} /> : null;
}

/** Shown over an open rendering: a small plan with the spot it was taken from; pressing it returns to the plan. */
export function PlanLocator({ planSrc, pdf, camera, onBack }: { planSrc: string; pdf: boolean; camera: PlanCamera; onBack: () => void }) {
  return pdf ? <PdfMiniPlan url={planSrc} camera={camera} onBack={onBack} /> : <MiniPlan src={planSrc} camera={camera} onBack={onBack} />;
}
