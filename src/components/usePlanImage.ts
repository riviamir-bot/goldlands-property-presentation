import { useEffect, useState } from "react";
import { pdfRenderScale } from "../utils/plans";

export type PlanImageState = { status: "loading" } | { status: "ready"; src: string } | { status: "failed" };

/** Pixels darker than this (all channels) can be part of a wall stroke. */
const WALL = 130;
/** Anything darker than this is drawn ink (anti-aliased edges included). */
const INK = 215;

/** Whites out every text run (title block, dimensions, labels) so only the drawing is left. */
async function eraseText(page: import("pdfjs-dist").PDFPageProxy, viewport: import("pdfjs-dist").PageViewport, context: CanvasRenderingContext2D) {
  const content = await page.getTextContent();
  context.fillStyle = "#ffffff";
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    const [a, b, , , e, f] = item.transform;
    const [x, y] = viewport.convertToViewportPoint(e, f);
    const width = item.width * viewport.scale;
    const height = (item.height || Math.hypot(a, b)) * viewport.scale;
    const pad = height * 0.25;
    context.fillRect(x - pad, y - height - pad, width + pad * 2, height + pad * 2);
  }
}

/**
 * Wipes small separate marks: letters, digits and dimension numbers. Plans often draw the title block as outlines
 * (not text), so it can't be found as text; but every glyph is a tiny island, unlike walls and furniture,
 * which join into big connected shapes.
 */
function eraseSpecks(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const total = width * height;
  const ink = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (data[o] < INK && data[o + 1] < INK && data[o + 2] < INK) ink[i] = 1;
  }
  const limit = Math.round(width * 0.022);
  const queue = new Int32Array(total);
  for (let start = 0; start < total; start++) {
    if (ink[start] !== 1) continue;
    let head = 0, tail = 0;
    queue[tail++] = start;
    ink[start] = 2;
    let minX = width, maxX = 0, minY = height, maxY = 0;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = (index - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (ink[next] === 1) {
            ink[next] = 2;
            queue[tail++] = next;
          }
        }
      }
    }
    if (Math.max(maxX - minX, maxY - minY) < limit) {
      for (let i = 0; i < tail; i++) {
        const o = queue[i] * 4;
        data[o] = data[o + 1] = data[o + 2] = 255;
      }
    }
  }
  context.putImageData(image, 0, 0);
}

/**
 * Crops the canvas to the apartment itself. Many plans arrive with the title block and logos drawn as outlines
 * (not text), so instead of looking for text we look for the thick dark wall strokes: they bound the apartment,
 * and a small margin keeps the balcony and dimension lines attached to it.
 */
function trimToContent(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const stride = width + 1;
  const sums = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] < WALL && data[i + 1] < WALL && data[i + 2] < WALL) row++;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const k = Math.max(4, Math.round(width / 300));
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y + k <= height; y++) {
    for (let x = 0; x + k <= width; x++) {
      const sum = sums[(y + k) * stride + x + k] - sums[y * stride + x + k] - sums[(y + k) * stride + x] + sums[y * stride + x];
      if (sum === k * k) {
        if (x < minX) minX = x;
        if (x + k > maxX) maxX = x + k;
        if (y < minY) minY = y;
        if (y + k > maxY) maxY = y + k;
      }
    }
  }
  if (maxX < 0) return canvas;
  // Search window: the walls plus a margin that keeps balcony railings; the crop itself is the tight box of ALL
  // drawing ink in that window, so the plan's outer edge is the apartment's outer edge.
  const margin = Math.round(width * 0.03);
  const wx0 = Math.max(0, minX - margin), wy0 = Math.max(0, minY - margin);
  const wx1 = Math.min(width, maxX + margin), wy1 = Math.min(height, maxY + margin);
  let left = wx1, top = wy1, right = wx0, bottom = wy0;
  for (let y = wy0; y < wy1; y++) {
    for (let x = wx0; x < wx1; x++) {
      const i = (y * width + x) * 4;
      if (data[i] < 215 && data[i + 1] < 215 && data[i + 2] < 215) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < left) return canvas;
  const out = document.createElement("canvas");
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  out.getContext("2d")?.drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/**
 * Draws the first page of a PDF as a PNG object URL (revoked on change/unmount).
 * `drawingOnly` (for comparing with a rendering): text removed and the empty margins trimmed away.
 */
export function usePdfPageImage(url: string, drawingOnly = false): PlanImageState {
  const [state, setState] = useState<PlanImageState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    setState({ status: "loading" });

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const doc = await pdfjs.getDocument({ url }).promise;
      try {
        const page = await doc.getPage(1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: pdfRenderScale(base.width) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no canvas");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        // "print" draws without waiting for animation frames, so it also finishes in a background tab.
        await page.render({ canvasContext: context, viewport, intent: "print" }).promise;
        let output = canvas;
        if (drawingOnly) {
          await eraseText(page, viewport, context);
          eraseSpecks(canvas);
          output = trimToContent(canvas);
        }
        const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("no image");
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setState({ status: "ready", src: objectUrl });
      } finally {
        void doc.destroy();
      }
    })().catch(() => {
      if (!cancelled) setState({ status: "failed" });
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, drawingOnly]);

  return state;
}
