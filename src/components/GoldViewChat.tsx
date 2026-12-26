import { Component, useEffect, useRef, type ReactNode } from "react";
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
    /** Set by the marketer's own screen before the chat starts: returns the signed-in session token, so the widget sends it with every request. */
    GoldlandsChatAuth?: () => Promise<string | null>;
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
  /** The marketer's own screen only: the sign-in the project proxy requires. Client links need none. */
  getAuthToken?: () => Promise<string | null>;
}

/**
 * The "יועץ דירה" chat from the marketing system, on every screen. It answers about every project
 * Gold View shows, always with prices. The lead-inbox secret stays behind the server proxy, and the
 * chat hides itself when the marketing system has no chat for the project. Leads are marked "תצוגה ללקוחות".
 *
 * Mount it at the same place in the tree on every screen, so it is created once and only told when
 * the screen changes.
 */
export function GoldViewChat({ apiPath, projectId, projectName, sessionKey, getAuthToken }: GoldViewChatProps) {
  const { language } = useI18n();
  const initial = useRef({ apiPath, projectId, projectName, language });
  const authRef = useRef(getAuthToken);
  authRef.current = getAuthToken;

  useEffect(() => {
    const first = initial.current;
    window.GoldlandsChat?.destroy();
    // Must exist before the widget loads: it asks for the chat settings as soon as it starts.
    if (authRef.current) window.GoldlandsChatAuth = () => (authRef.current ? authRef.current() : Promise.resolve(null));
    const script = document.createElement("script");
    script.src = "/chat-widget.js";
    script.async = true;
    script.dataset.api = first.apiPath;
    script.dataset.lang = first.language;
    script.dataset.projectId = first.projectId;
    script.dataset.projectName = first.projectName;
    script.dataset.sessionKey = sessionKey;
    script.dataset.color = "#232327";
    const stopPlacing = placeBottomRight();
    document.body.appendChild(script);
    document.body.classList.add("gv-has-chat");
    return () => {
      stopPlacing();
      safely(() => window.GoldlandsChat?.destroy());
      window.GoldlandsChatAuth = undefined;
      script.remove();
      document.body.classList.remove("gv-has-chat");
    };
  }, [sessionKey]);

  // Another screen: same conversation, new project on screen.
  useEffect(() => {
    safely(() => window.GoldlandsChat?.setProject?.({ api: apiPath, projectId, projectName }));
  }, [apiPath, projectId, projectName]);

  // The project's name is translated with the rest of Gold View.
  useEffect(() => {
    safely(() => window.GoldlandsChat?.setLang(language, projectName));
  }, [language, projectName]);

  return null;
}

/**
 * The widget sits bottom-left, over the share and meeting buttons. In Gold View it is a small round
 * button at the bottom right. The offsets are set in gold-view-v3.css (custom properties cross the
 * shadow root). Phones keep the widget's own full-screen panel.
 */
const PLACEMENT_CSS = `
.launcher{left:auto;right:var(--gv-chat-right,14px);bottom:var(--gv-chat-bottom,14px)}
.bubble{padding:4px;gap:0;animation:none}
.bubble .txt{display:none}
.icon{width:36px;height:36px}
.icon svg{width:20px;height:20px}
@media (min-width:481px){.panel{left:auto;right:var(--gv-chat-right,14px);bottom:calc(var(--gv-chat-bottom,14px) + 56px);max-height:calc(100vh - var(--gv-chat-bottom,14px) - 72px)}}
`;

/** Adds the placement rules to the widget each time it appears. Returns a function that stops watching. */
function placeBottomRight() {
  const observer = new MutationObserver(() => {
    const root = document.getElementById("goldlands-landing-chat")?.shadowRoot;
    if (!root || root.querySelector("[data-gv-placement]")) return;
    const style = document.createElement("style");
    style.dataset.gvPlacement = "";
    style.textContent = PLACEMENT_CSS;
    root.appendChild(style);
  });
  // The widget appends its host, then fills the shadow root in the same task: the observer runs after both.
  observer.observe(document.body, { childList: true });
  return () => observer.disconnect();
}

/** The chat is an add-on loaded from the marketing system: a failure in it must never take the presentation down. */
function safely(action: () => void) {
  try {
    action();
  } catch {
    // The chat keeps its current texts.
  }
}

class ChatBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The chat inside a safety net: if it fails, the presentation stays and only the chat disappears. */
export function SafeGoldViewChat(props: GoldViewChatProps) {
  return (
    <ChatBoundary>
      <GoldViewChat {...props} />
    </ChatBoundary>
  );
}
