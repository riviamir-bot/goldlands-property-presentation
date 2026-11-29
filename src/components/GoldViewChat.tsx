import { useEffect } from "react";
import { useI18n } from "../i18n/LanguageContext";

type ChatControls = { setLang(code: string): void; destroy(): void };

declare global {
  interface Window {
    GoldlandsChat?: ChatControls;
  }
}

/**
 * The "יועץ דירה" chat from the marketing system, for one project.
 * apiPath is this app's server proxy (/api/chat/p/{projectId} or /api/chat/s/{shareToken}),
 * so the lead-inbox secret never reaches the browser. The chat hides itself when the
 * project has no chat or no Gold View lead address. Leads are marked "תצוגה ללקוחות".
 */
export function GoldViewChat({ apiPath, hidePrices }: { apiPath: string; hidePrices: boolean }) {
  const { language } = useI18n();

  // A new project or price setting starts a fresh chat.
  useEffect(() => {
    window.GoldlandsChat?.destroy();
    const script = document.createElement("script");
    script.src = "/chat-widget.js";
    script.async = true;
    script.dataset.api = apiPath;
    script.dataset.lang = language;
    script.dataset.color = "#232327";
    if (hidePrices) script.dataset.hidePrices = "1";
    document.body.appendChild(script);
    document.body.classList.add("gv-has-chat");
    return () => {
      window.GoldlandsChat?.destroy();
      script.remove();
      document.body.classList.remove("gv-has-chat");
    };
    // The language is followed below without restarting the conversation.
  }, [apiPath, hidePrices]);

  useEffect(() => {
    window.GoldlandsChat?.setLang(language);
  }, [language]);

  return null;
}
