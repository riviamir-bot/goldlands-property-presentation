import { useEffect, useRef } from "react";
import { useI18n } from "../i18n/LanguageContext";

type ChatControls = {
  setLang(code: string, projectName?: string): void;
  /** Newer widget versions: move to another screen without restarting the conversation. */
  setProject?(info: { api: string; projectId: string; projectName: string }): void;
  destroy(): void;
};

declare global {
  interface Window {
    GoldlandsChat?: ChatControls;
  }
}

interface GoldViewChatProps {
  /** This app's server proxy: /api/chat/p/{projectId} or /api/chat/s/{shareToken}. */
  apiPath: string;
  /** The project on screen, or "" on an all-projects screen. Default project in the chat's details form. */
  projectId: string;
  projectName: string;
  /** Keeps one conversation across every screen of the same app. */
  sessionKey: "gold-view-app" | "gold-view-share";
}

/**
 * The "יועץ דירה" chat from the marketing system, on every screen. It answers about every project
 * Gold View shows, always with prices. The lead-inbox secret stays behind the server proxy, and the
 * chat hides itself when the marketing system has no chat for the project. Leads are marked "תצוגה ללקוחות".
 *
 * Mount it at the same place in the tree on every screen, so it is created once and only told when
 * the screen changes.
 */
export function GoldViewChat({ apiPath, projectId, projectName, sessionKey }: GoldViewChatProps) {
  const { language } = useI18n();
  const initial = useRef({ apiPath, projectId, projectName, language });

  useEffect(() => {
    const first = initial.current;
    window.GoldlandsChat?.destroy();
    const script = document.createElement("script");
    script.src = "/chat-widget.js";
    script.async = true;
    script.dataset.api = first.apiPath;
    script.dataset.lang = first.language;
    script.dataset.projectId = first.projectId;
    script.dataset.projectName = first.projectName;
    script.dataset.sessionKey = sessionKey;
    script.dataset.color = "#232327";
    document.body.appendChild(script);
    document.body.classList.add("gv-has-chat");
    return () => {
      window.GoldlandsChat?.destroy();
      script.remove();
      document.body.classList.remove("gv-has-chat");
    };
  }, [sessionKey]);

  // Another screen: same conversation, new project on screen.
  useEffect(() => {
    window.GoldlandsChat?.setProject?.({ api: apiPath, projectId, projectName });
  }, [apiPath, projectId, projectName]);

  // The project's name is translated with the rest of Gold View.
  useEffect(() => {
    window.GoldlandsChat?.setLang(language, projectName);
  }, [language, projectName]);

  return null;
}
