import { useEffect, useState } from "react";
import { pdfRenderScale } from "../utils/plans";

export type PlanImageState = { status: "loading" } | { status: "ready"; src: string } | { status: "failed" };

/** Near-white (paper) pixels count as empty when trimming. */
const PAPER = 246;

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

/** Crops the canvas to the drawing: everything that isn't blank paper. */
function trimToContent(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] < PAPER || data[i + 1] < PAPER || data[i + 2] < PAPER) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas;
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")?.drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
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
