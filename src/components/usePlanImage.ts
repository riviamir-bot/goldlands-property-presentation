import { useEffect, useState } from "react";
import type { PDFPageProxy } from "pdfjs-dist";
import { pdfPreviewScale, pdfRenderScale } from "../utils/plans";
import { createPlanCache } from "../utils/planCache";

export type PlanImageState =
  | { status: "loading" }
  | { status: "ready"; src: string; sharp?: boolean }
  | { status: "failed" };

const loadPdfEngine = () =>
  Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });

/** Starts loading the PDF engine in the background so the first plan opens sooner. */
export function warmPdfEngine() {
  void loadPdfEngine().catch(() => undefined);
}

async function drawPage(page: PDFPageProxy, scale: number): Promise<string> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  // "print" draws without waiting for animation frames, so it also finishes in a background tab.
  await page.render({ canvasContext: context, viewport, intent: "print" }).promise;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("no image");
  return URL.createObjectURL(blob);
}

/** Draws a quick preview first (reported through onPreview), then the sharp picture. */
async function renderPdfPlan(url: string, onPreview: (objectUrl: string) => void): Promise<string> {
  const pdfjs = await loadPdfEngine();
  const doc = await pdfjs.getDocument({ url }).promise;
  try {
    const page = await doc.getPage(1);
    const width = page.getViewport({ scale: 1 }).width;
    const sharpScale = pdfRenderScale(width);
    const previewScale = pdfPreviewScale(width);
    if (previewScale < sharpScale) onPreview(await drawPage(page, previewScale));
    return await drawPage(page, sharpScale);
  } finally {
    void doc.destroy();
  }
}

const planCache = createPlanCache(renderPdfPlan, (objectUrl) => URL.revokeObjectURL(objectUrl));

/** Draws the first page of a PDF as a PNG object URL; drawn plans are kept, so reopening is instant. */
export function usePdfPageImage(url: string): PlanImageState {
  const [state, setState] = useState<PlanImageState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    planCache
      .get(url, (preview) => {
        if (!cancelled) setState((current) => (current.status === "ready" && current.sharp ? current : { status: "ready", src: preview, sharp: false }));
      })
      .then((src) => {
        if (!cancelled) setState({ status: "ready", src, sharp: true });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "failed" });
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return state;
}
