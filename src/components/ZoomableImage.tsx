import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { IDENTITY, panBy, toggleZoom, zoomAt, type View } from "../utils/zoom";

interface ZoomableImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Zoom and pan reset when this changes (defaults to `src`); keep it fixed when only the picture's sharpness changes. */
  resetKey?: string;
  /** Sideways drag of a one-finger gesture on an un-zoomed image: live travel in px while dragging, then the final travel and speed (px/ms). */
  onSwipeMove?: (deltaX: number) => void;
  onSwipeEnd?: (deltaX: number, velocity: number) => void;
  /** When set, the zoom buttons render there (e.g. outside a sliding slide) so they stay put while the picture moves. */
  controlsHost?: HTMLElement | null;
  /** Drawn over the picture itself (not the empty bands around it) and moves with it when zoomed. Gets the picture's own pixel size and the current zoom. */
  overlay?: (picture: { width: number; height: number; scale: number }) => ReactNode;
}

type Point = { x: number; y: number };

/** An image that zooms with the wheel, double click or pinch, and pans by dragging when zoomed. */
export function ZoomableImage({ src, alt, className, resetKey, onSwipeMove, onSwipeEnd, controlsHost, overlay }: ZoomableImageProps) {
  const { t } = useI18n();
  const frameRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(IDENTITY);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastPinch = useRef<{ distance: number; center: Point } | null>(null);
  const lastDrag = useRef<Point | null>(null);
  /** Start of a one-finger gesture that began on an un-zoomed image; null once a second finger joins. */
  const swipe = useRef<(Point & { time: number; horizontal: boolean }) | null>(null);
  const scaleRef = useRef(1);
  scaleRef.current = view.scale;

  useEffect(() => setView(IDENTITY), [resetKey ?? src]);

  const size = () => {
    const rect = frameRef.current?.getBoundingClientRect();
    return { width: rect?.width ?? 1, height: rect?.height ?? 1 };
  };
  const fromCentre = (clientX: number, clientY: number): Point => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 };
  };

  // React's onWheel is passive, so preventDefault needs a native listener.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      setView((current) => zoomAt(current, factor, fromCentre(event.clientX, event.clientY), size()));
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => frame.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    lastDrag.current = { x: event.clientX, y: event.clientY };
    lastPinch.current = null;
    swipe.current = pointers.current.size === 1 && scaleRef.current === 1 ? { x: event.clientX, y: event.clientY, time: Date.now(), horizontal: false } : null;
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const active = Array.from(pointers.current.values());

    if (active.length >= 2) {
      swipe.current = null;
      const [a, b] = active;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const center = fromCentre((a.x + b.x) / 2, (a.y + b.y) / 2);
      const previous = lastPinch.current;
      if (previous && previous.distance > 0) {
        setView((current) => {
          const zoomed = zoomAt(current, distance / previous.distance, center, size());
          return panBy(zoomed, center.x - previous.center.x, center.y - previous.center.y, size());
        });
      }
      lastPinch.current = { distance, center };
      return;
    }

    const gesture = swipe.current;
    if (gesture && onSwipeMove) {
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.horizontal && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) gesture.horizontal = true;
      if (gesture.horizontal) {
        onSwipeMove(dx);
        lastDrag.current = { x: event.clientX, y: event.clientY };
        return;
      }
    }

    const last = lastDrag.current;
    if (last) setView((current) => panBy(current, event.clientX - last.x, event.clientY - last.y, size()));
    lastDrag.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    if (start?.horizontal && onSwipeEnd) {
      const dx = event.type === "pointerup" ? event.clientX - start.x : 0;
      onSwipeEnd(dx, dx / Math.max(1, Date.now() - start.time));
    }
    swipe.current = null;
    pointers.current.delete(event.pointerId);
    lastPinch.current = null;
    const remaining = Array.from(pointers.current.values())[0];
    lastDrag.current = remaining ?? null;
  };

  const zoomBy = useCallback((factor: number) => setView((current) => zoomAt(current, factor, { x: 0, y: 0 }, size())), []);

  const controls = (
    <div className="zoomable__controls">
        <button type="button" onClick={() => zoomBy(1.5)} aria-label={t("gallery.zoomIn")} title={t("gallery.zoomIn")}>
          <Plus size={18} />
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.5)} aria-label={t("gallery.zoomOut")} title={t("gallery.zoomOut")} disabled={view.scale <= 1}>
          <Minus size={18} />
        </button>
        <button type="button" onClick={() => setView(IDENTITY)} aria-label={t("gallery.resetZoom")} title={t("gallery.resetZoom")} disabled={view.scale <= 1}>
          <RotateCcw size={16} />
        </button>
      </div>
  );
  const placedControls = controlsHost ? createPortal(controls, controlsHost) : controls;

  return (
    <div className={["zoomable", view.scale > 1 ? "zoomable--zoomed" : "", className ?? ""].join(" ")}>
      <div
        ref={frameRef}
        className="zoomable__frame"
        onDoubleClick={(event) => setView((current) => toggleZoom(current, fromCentre(event.clientX, event.clientY), size()))}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={overlay ? (event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight }) : undefined}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
        {overlay && natural && (
          <div className="zoomable__overlay" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
            <div className="zoomable__overlay-box" style={{ ["--ratio" as string]: natural.width / natural.height }}>
              {overlay({ ...natural, scale: view.scale })}
            </div>
          </div>
        )}
      </div>
      {placedControls}
    </div>
  );
}
