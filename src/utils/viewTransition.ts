import { flushSync } from "react-dom";

type TransitionDocument = Document & { startViewTransition?: (update: () => void) => { finished: Promise<unknown> } };

/** Runs a screen change inside a browser view transition (smooth zoom between screens). Falls back to a plain update. */
export function navigateWithTransition(direction: "forward" | "back", update: () => void) {
  const doc = document as TransitionDocument;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.gvNav = direction;
  const transition = doc.startViewTransition(() => {
    flushSync(update);
  });
  void transition.finished.catch(() => undefined).finally(() => {
    delete root.dataset.gvNav;
  });
}
