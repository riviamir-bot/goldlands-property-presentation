import { useEffect, useState } from "react";
import { pdfRenderScale } from "../utils/plans";

export type PlanImageState = { status: "loading" } | { status: "ready"; src: string } | { status: "failed" };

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
 * Crops the canvas to the apartment itself. Ink is grouped into clusters (marks closer than a few percent of the
 * page join up: walls, furniture, balcony railings); the cluster with the most ink is the apartment, so the
 * compass, logo and anything else drawn apart from it are left out. The crop is the tight box of that cluster.
 */
function trimToContent(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const cell = Math.max(4, Math.round(width / 220));
  const gw = Math.ceil(width / cell), gh = Math.ceil(height / cell);
  const weight = new Uint32Array(gw * gh);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] < INK && data[i + 1] < INK && data[i + 2] < INK) weight[Math.floor(y / cell) * gw + Math.floor(x / cell)]++;
    }
  }
  const label = new Int32Array(gw * gh).fill(-1);
  const reach = 3; // cells: gaps up to this wide still belong to the same drawing
  const stack: number[] = [];
  let best = -1, bestWeight = 0, count = 0;
  const weights: number[] = [];
  for (let seed = 0; seed < weight.length; seed++) {
    if (!weight[seed] || label[seed] >= 0) continue;
    let sum = 0;
    label[seed] = count;
    stack.push(seed);
    while (stack.length) {
      const index = stack.pop() as number;
      sum += weight[index];
      const cx = index % gw, cy = (index - cx) / gw;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const next = ny * gw + nx;
          if (weight[next] && label[next] < 0) {
            label[next] = count;
            stack.push(next);
          }
        }
      }
    }
    weights.push(sum);
    if (sum > bestWeight) {
      bestWeight = sum;
      best = count;
    }
    count++;
  }
  if (best < 0) return canvas;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    const rowBase = Math.floor(y / cell) * gw;
    for (let x = 0; x < width; x++) {
      if (label[rowBase + Math.floor(x / cell)] !== best) continue;
      const i = (y * width + x) * 4;
      if (data[i] < INK && data[i + 1] < INK && data[i + 2] < INK) {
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
