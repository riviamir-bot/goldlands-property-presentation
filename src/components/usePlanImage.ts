import { useEffect, useState } from "react";
import { pdfRenderScale } from "../utils/plans";

export type PlanImageState = { status: "loading" } | { status: "ready"; src: string } | { status: "failed" };

/** Draws the first page of a PDF as a PNG object URL (revoked on change/unmount). */
export function usePdfPageImage(url: string): PlanImageState {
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
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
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
  }, [url]);

  return state;
}
