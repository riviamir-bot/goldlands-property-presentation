import { BrandLogo } from "./components/BrandLogo";
import { SafeGoldViewChat as GoldViewChat } from "./components/GoldViewChat";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Columns3, FileText, Link2, Send } from "lucide-react";
import { ApartmentDrawer } from "./components/ApartmentDrawer";
import { CompareDialog } from "./components/CompareDialog";
import { GlassBackdrop, LightLogo, SectionBar, type GlassTile } from "./components/GoldViewParts";
import { ProjectRail } from "./components/ProjectRail";
import { ProjectHero, type HeroStat } from "./components/ProjectHero";
import { Building3D, building3dUrl } from "./components/Building3D";
import { BuildingExplorer } from "./components/BuildingExplorer";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { MeetingNote } from "./components/MeetingNote";
import { storeMeetingLead } from "./utils/meetingLead";
import { ShareDialog } from "./components/ShareDialog";
import { usePresentationSession, signInMessages } from "./hooks/usePresentationSession";
import { useImageSize } from "./hooks/useImageSize";
import { usePresentationState } from "./hooks/usePresentationState";
import { useI18n } from "./i18n/LanguageContext";
import { AllProjectsScreen } from "./screens/AllProjectsScreen";
import { ApartmentsScreen, MAX_COMPARE } from "./screens/ApartmentsScreen";
import { FACADES, genericFacade } from "./data/facades";
import { LoginScreen } from "./screens/LoginScreen";
import { SharedSection, projectTiles } from "./screens/ClientShareApp";
import { PlanScreen } from "./screens/PlanScreen";
import { warmPdfEngine } from "./components/usePlanImage";
import { planKind } from "./utils/plans";
import { localizeProjects } from "./i18n/localize-project";
import "./gold-view.css";
import "./gold-view-motion.css";
import "./gold-view-v3.css";
import { navigateWithTransition } from "./utils/viewTransition";

export default function App() {
  const { t, dir, language } = useI18n();
  const { state, isConfigured, signIn, signOut, withToken, recordProjectOpened } = usePresentationSession();
  /** Where the marketer is: project ("" = all projects) and section ("" = the project's tiles). Kept in the browser history so the phone's back gesture moves between screens. */
  const { projectId: selectedProjectId, view, go, replace } = useHistoryNav();
  const [planApartmentId, setPlanApartmentId] = useState<string | null>(null);
  const [focusFloor, setFocusFloor] = useState<string | null>(null);
  const [apartmentsView, setApartmentsView] = useState<"building" | "table">("building");
  const [openApartmentId, setOpenApartmentId] = useState<string | null>(null);
  const [openFromBuilding, setOpenFromBuilding] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isProjectShareOpen, setIsProjectShareOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const meeting = usePresentationState(selectedProjectId);

  const rawProjects = state.payload?.projects;
  const projects = useMemo(() => localizeProjects(rawProjects ?? [], language), [language, rawProjects]);
  const apartments = state.payload?.apartments ?? [];
  const selectedProject = useMemo(() => projects.find((project) => project.id === selectedProjectId), [projects, selectedProjectId]);
  const heroSize = useImageSize(selectedProject?.heroImage);
  const listedApartments = useMemo(
    () => apartments.filter((apartment) => apartment.projectId === selectedProjectId && apartment.status !== "notMarketing"),
    [apartments, selectedProjectId],
  );
  const openApartments = useMemo(() => listedApartments.filter((apartment) => apartment.status !== "sold" && apartment.status !== "unavailable"), [listedApartments]);
  const hasPlans = listedApartments.some((apartment) => apartment.planAttached && apartment.planUrl);
  const hasPdfPlans = listedApartments.some((apartment) => planKind(apartment) === "pdf");
  useEffect(() => {
    if (hasPdfPlans) warmPdfEngine(); // load the PDF engine in the background so the first plan opens sooner
  }, [hasPdfPlans]);
  const tiles: GlassTile[] = useMemo(() => {
    if (!selectedProject) return [];
    const extra: GlassTile[] = [
      ...(hasPlans ? [{ id: "plans", icon: FileText, title: t("section.plans"), hint: t("gv.tile.plans") }] : []),
    ];
    return projectTiles(selectedProject, t, language, { count: openApartments.length, available: openApartments.filter((a) => a.status === "available").length }, extra);
  }, [hasPlans, language, openApartments, selectedProject, t]);

  // A project can leave the user's scope, or a section can lose its content, while the app is open.
  useEffect(() => {
    if (view && selectedProject && !tiles.some((tile) => tile.id === view)) replace(selectedProjectId, "");
  }, [replace, selectedProject, selectedProjectId, tiles, view]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, selectedProjectId]);

  const handleLogin = async ({ email, password }: { email: string; password: string }) => {
    setIsSigningIn(true);
    setSignInError(null);
    const result = await signIn(email, password);
    if (!result.ok) setSignInError(result.message);
    setIsSigningIn(false);
  };

  const handleSignOut = async () => {
    await signOut();
    storeMeetingLead("");
    replace("", "");
  };

  if (state.phase === "loading") {
    return (
      <main className="app-loading-screen">
        <BrandLogo surface="gold" />
        <span>{t("app.loading")}</span>
      </main>
    );
  }

  if (!state.payload) {
    const error = !isConfigured
      ? signInMessages.notConfigured
      : state.phase === "forbidden"
        ? signInMessages.forbidden
        : (signInError ?? state.error);
    return <LoginScreen error={error} isConfigured={isConfigured} isLoading={isSigningIn} onLogin={handleLogin} />;
  }

  const notice = state.needsReconnect ? (
    <div className="session-notice" role="status">
      <span>{t("session.reconnectNotice")}</span>
      <button className="mini-button" onClick={() => void handleSignOut()} type="button">
        {t("session.reconnect")}
      </button>
    </div>
  ) : state.error ? (
    <div className="session-notice" role="status">
      <span>{state.error}</span>
    </div>
  ) : null;

  const selectProject = (projectId: string) => {
    go(projectId, "");
    setPlanApartmentId(null);
    setOpenApartmentId(null);
    recordProjectOpened(projectId);
  };

  // One chat for every screen: it answers about all shown projects. With no project on screen it
  // talks through the first project's proxy. Kept first in each screen's fragment so it is not recreated.
  const chatProject = selectedProject ?? projects[0];
  const chat = chatProject ? (
    <GoldViewChat
      apiPath={`/api/chat/p/${chatProject.id}`}
      projectId={selectedProject?.id ?? ""}
      projectName={selectedProject?.name ?? ""}
      sessionKey="gold-view-app"
      getAuthToken={() => withToken((token) => Promise.resolve(token))}
    />
  ) : null;

  if (!selectedProject) {
    return (
      <>
        {chat}
        <AllProjectsScreen
        projects={projects}
        userName={state.payload.user.name}
        notice={notice}
        onSelect={selectProject}
        onSignOut={() => void handleSignOut()}
        tools={<MeetingNote iconOnly projects={projects} withToken={withToken} />}
      />
      </>
    );
  }

  const openApartment = listedApartments.find((apartment) => apartment.id === openApartmentId);
  const comparedApartments = meeting.compare
    .map((id) => listedApartments.find((apartment) => apartment.id === id))
    .filter((apartment): apartment is NonNullable<typeof apartment> => Boolean(apartment));
  const selectedIds = openApartments.filter((apartment) => meeting.selection.has(apartment.id)).map((apartment) => apartment.id);

  const tableProps = {
    showPrices: meeting.showPrices,
    selection: meeting.selection,
    compare: meeting.compare,
    onOpenApartment: (id: string) => { setPlanApartmentId(id); go(selectedProjectId, "plans"); },
    onToggleSelection: meeting.toggleSelection,
    onToggleCompare: meeting.toggleCompare,
    onOpenCompare: () => setIsCompareOpen(true),
  };

  const current = tiles.some((tile) => tile.id === view) ? view : "";
  const title = tiles.find((tile) => tile.id === current)?.title ?? "";

  /** Marketer controls, always at hand during the meeting. Never shown on the client page. */
  const meetingBar = (
    <nav className="gv-meeting-bar" aria-label={t("gv.meeting.tools")}>
      {comparedApartments.length > 1 && (
        <button type="button" className="gv-meeting-bar__button" onClick={() => setIsCompareOpen(true)}>
          <Columns3 size={18} aria-hidden="true" />
          <span>{t("compare.button", { count: comparedApartments.length })}</span>
        </button>
      )}
      {selectedIds.length > 0 && (
        <button type="button" className="gv-meeting-bar__button gv-meeting-bar__button--primary" onClick={() => setIsShareOpen(true)}>
          <Send size={18} aria-hidden="true" />
          <span>
            {t("selection.summary")} ({selectedIds.length})
          </span>
        </button>
      )}
      <button type="button" className="gv-meeting-bar__button gv-meeting-bar__button--labelled" onClick={() => setIsProjectShareOpen(true)} title={t("share.projectLink")}>
        <Link2 size={18} aria-hidden="true" />
        <span>{t("share.projectLinkShort")}</span>
      </button>
      <MeetingNote key={selectedProject.id} project={selectedProject} projects={projects} withToken={withToken} />
      <LanguageSwitcher />
    </nav>
  );

  const renderConfig = FACADES[selectedProjectId] ?? (selectedProject.heroImage ? genericFacade(selectedProject.heroImage, heroSize.width, heroSize.height) : undefined);
  const heroImage = selectedProject.heroImage || renderConfig?.image;
  const floorNumbers = listedApartments.map((apartment) => apartment.floor).filter((floor) => Number.isFinite(floor) && floor > 0);
  const roomNumbers = listedApartments.map((apartment) => apartment.rooms).filter((rooms) => rooms > 0);
  const heroStats: HeroStat[] = [
    ...(floorNumbers.length ? [{ value: String(Math.max(...floorNumbers)), label: t("gv.v3.floors") }] : []),
    ...(listedApartments.length ? [{ value: String(listedApartments.length), label: t("gv.units") }] : []),
    ...(roomNumbers.length ? [{ value: Math.min(...roomNumbers) === Math.max(...roomNumbers) ? String(roomNumbers[0]) : `${Math.min(...roomNumbers)}–${Math.max(...roomNumbers)}`, label: t("gv.v3.rooms") }] : []),
  ];
  const firstSection = tiles.find((tile) => tile.id === "apartments") ?? tiles[0];
  const model3dUrl = building3dUrl(selectedProject.name);
  const show3d = Boolean(model3dUrl) && apartmentsView === "building";
  const showBuilding = false; // table only: the building view is switched off

  return (
    <>
      {chat}
      <div className={`gv gv--v3 gv--meeting${!current || showBuilding ? " gv--v3-full" : ""}`} dir={dir}>
        {current && !showBuilding && <GlassBackdrop image={selectedProject.heroImage} dim />}
        {notice}
        <ProjectRail tiles={tiles} current={current} onSelect={(id) => go(selectedProjectId, id)} onBrand={() => go("", "")} />
        {current && !showBuilding && <LightLogo project={selectedProject} className="gv3-fixed-logo" />}
        <div className="gv3-stage" key={`${selectedProjectId}:${current}:${showBuilding ? "b" : "t"}`}>
          {!current ? (
            <ProjectHero project={selectedProject} image={heroImage} stats={heroStats} onEnter={firstSection ? () => go(selectedProjectId, firstSection.id) : undefined} />
          ) : showBuilding && renderConfig ? (
            <BuildingExplorer
              config={renderConfig}
              apartments={listedApartments}
              showPrices={meeting.showPrices}
              alt={selectedProject.name}
              onOpenApartment={(id) => { setOpenFromBuilding(true); setOpenApartmentId(id); }}
              onShowTable={() => setApartmentsView("table")}
            />
          ) : (
            <main className={`gv-section-view gv-section-view--${current}`}>
              <SectionBar title={title} project={selectedProject}>
              </SectionBar>
              <div className="gv-section-body">
                {current === "apartments" && model3dUrl && (
                  <div className="gv3-viewswitch" role="group">
                    <button type="button" className={show3d ? "is-on" : ""} onClick={() => setApartmentsView("building")}>{t("gv.v3.view3d")}</button>
                    <button type="button" className={show3d ? "" : "is-on"} onClick={() => setApartmentsView("table")}>{t("gv.v3.viewTable")}</button>
                  </div>
                )}
                {current === "apartments" && show3d && model3dUrl && <Building3D url={model3dUrl} apartments={listedApartments} onOpenApartment={tableProps.onOpenApartment} />}
                {current === "apartments" && !show3d && <ApartmentsScreen apartments={listedApartments} {...tableProps} focusFloor={focusFloor} onFocusFloorDone={() => setFocusFloor(null)} />}
                {current === "plans" && (
                  <PlanScreen apartments={listedApartments} initialApartmentId={planApartmentId} showPrices={meeting.showPrices} selection={meeting.selection} compare={meeting.compare} onToggleSelection={meeting.toggleSelection} onToggleCompare={meeting.toggleCompare} />
                )}
                {!["apartments", "plans"].includes(current) && <SharedSection id={current} project={selectedProject} apartments={listedApartments} />}
              </div>
            </main>
          )}
        </div>
        {meetingBar}

      {openApartment && (
        <ApartmentDrawer
          apartment={openApartment}
          project={selectedProject}
          showPrices={meeting.showPrices}
          isSelected={meeting.selection.has(openApartment.id)}
          isCompared={meeting.compare.includes(openApartment.id)}
          canCompareMore={meeting.compare.length < MAX_COMPARE}
          onToggleSelection={() => meeting.toggleSelection(openApartment.id)}
          onToggleCompare={() => meeting.toggleCompare(openApartment.id)}
          renderFirst={openFromBuilding}
          onClose={() => setOpenApartmentId(null)}
        />
      )}

      {isCompareOpen && comparedApartments.length > 1 && (
        <CompareDialog
          apartments={comparedApartments}
          showPrices={meeting.showPrices}
          onClear={() => {
            meeting.clearCompare();
            setIsCompareOpen(false);
          }}
          onClose={() => setIsCompareOpen(false)}
        />
      )}

      {isShareOpen && selectedIds.length > 0 && (
        <ShareDialog
          project={selectedProject}
          apartments={openApartments.filter((apartment) => meeting.selection.has(apartment.id))}
          otherProjects={projects.filter((item) => item.id !== selectedProject?.id)}
          withToken={withToken}
          onClose={() => setIsShareOpen(false)}
        />
      )}

      {isProjectShareOpen && (
        <ShareDialog
          project={selectedProject}
          apartments={[]}
          otherProjects={projects.filter((item) => item.id !== selectedProject?.id)}
          withToken={withToken}
          onClose={() => setIsProjectShareOpen(false)}
        />
      )}
      </div>
    </>
  );
}

type NavEntry = { projectId: string; view: string; depth: number };

function readEntry(state: unknown): NavEntry | null {
  const entry = (state as { gv?: NavEntry } | null)?.gv;
  return entry && typeof entry.projectId === "string" && typeof entry.view === "string" ? entry : null;
}

/** Screen state stored in history entries: each move pushes one, and the browser's back returns to the previous screen. */
function useHistoryNav() {
  const [entry, setEntry] = useState<NavEntry>(() => readEntry(window.history.state) ?? { projectId: "", view: "", depth: 0 });
  const current = useRef(entry);
  current.current = entry;

  useEffect(() => {
    if (!readEntry(window.history.state)) window.history.replaceState({ ...(window.history.state ?? {}), gv: current.current }, "");
    const onPop = (event: PopStateEvent) => navigateWithTransition("back", () => setEntry(readEntry(event.state) ?? { projectId: "", view: "", depth: 0 }));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const go = useCallback((projectId: string, view: string) => {
    const from = current.current;
    if (from.projectId === projectId && from.view === view) return;
    const next = { projectId, view, depth: from.depth + 1 };
    window.history.pushState({ gv: next }, "");
    current.current = next;
    navigateWithTransition("forward", () => setEntry(next));
  }, []);

  const replace = useCallback((projectId: string, view: string) => {
    const next = { projectId, view, depth: current.current.depth };
    window.history.replaceState({ gv: next }, "");
    current.current = next;
    setEntry(next);
  }, []);

  /** In-app back: step back through history when we came from another screen of the app; otherwise go up one level. */
  const back = useCallback(() => {
    const from = current.current;
    if (from.depth > 0) window.history.back();
    else replace(from.view ? from.projectId : "", "");
  }, [replace]);

  return { projectId: entry.projectId, view: entry.view, go, replace, back };
}
