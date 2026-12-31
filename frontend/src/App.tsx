import { lazy, Suspense, useEffect, useState } from "react";
import {
  AudioLines,
  LayoutDashboard,
  CalendarCheck,
  Mic,
  Timer,
  Settings2,
  PanelLeft,
  History as Recent,
  ChartLine,
  Menu,
  X,
  Plus,
  FileText,
} from "lucide-react";
import { Welcome, Settings } from "./components/Workspace";
import { preferences } from "./lib/preferences";
import { useFileUrl } from "./hooks/useFileUrl";
import type { Launch, JamReport, Source } from "./components/jam/types";

import { useHistory } from "./hooks/useHistory";
const Topics = lazy(() => import("./components/Topics"));
const Plan = lazy(() => import("./components/Plan"));
const History = lazy(() => import("./components/History"));
const Analytics = lazy(() => import("./components/Analytics"));
const JamStudio = lazy(() => import("./components/jam/JamStudio"));
const Report = lazy(() => import("./components/jam/Dashboard"));
const links = {
  Dashboard: LayoutDashboard,
  "New Analysis": Mic,
  "JAM Practice": Timer,
  "Session History": Recent,
  "Performance Analytics": ChartLine,
  "Practice Plan": CalendarCheck,
  Settings: Settings2,
  "Session report": FileText,
};
type Page = keyof typeof links;
export default function App() {
  const [prefs, set] = useState(preferences);
  const [page, pageTo] = useState<Page>("Dashboard");
  const [drawer, open] = useState(false);
  const [compact, collapse] = useState(false);
  const [launch, setup] = useState<Launch>({ kind: "video" });
  const [take, increment] = useState(0);
  const [result, show] = useState<{
    report: JamReport;
    file?: File;
    source: Source;
  }>();
  const [notice, notify] = useState("");
  const history = useHistory(prefs.history, notify);
  const view = (report: JamReport, id: string) => {
    show({ report, source: { key: id, source: "history" } });
    go("Session report");
  };
  const url = useFileUrl(result?.file);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        prefs.theme === "dark" || (prefs.theme === "system" && media.matches),
      );
    apply();
    localStorage.setItem("vp.preferences", JSON.stringify(prefs));
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [prefs]);
  useEffect(() => {
    const resize = () => {
      if (window.innerWidth > 900) open(false);
    };
    window.addEventListener("resize", resize);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") open(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", resize);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 4200);
    return () => clearTimeout(timer);
  }, [notice]);
  function go(next: Page) {
    open(false);
    pageTo(next);
    window.scrollTo(0, 0);
  }
  function start(next: Launch) {
    increment((v) => v + 1);
    setup(next);
    go(next.kind === "jam" ? "JAM Practice" : "New Analysis");
  }
  function complete(report: JamReport, file: File, job: string) {
    void history.save(job, prefs, launch.day);
    show({ report, file, source: { source: "job", key: job } });
    go("Session report");
    notify("Your report is ready.");
  }
  const nav = (next: Page) =>
    next === "New Analysis" || next === "JAM Practice"
      ? start({ kind: next === "New Analysis" ? "video" : "jam" })
      : go(next);
  return (
    <div
      className={
        "shell " + (compact ? "compact " : "") + (drawer ? "open" : "")
      }
    >
      {drawer && (
        <button
          aria-label="Close menu"
          className="shade"
          onClick={() => open(false)}
        />
      )}
      <aside>
        <div className="brand">
          <i>
            <AudioLines />
          </i>
          <span>Vocal Persona</span>
          <button
            aria-label="Close navigation"
            className="mobile"
            onClick={() => open(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {(Object.keys(links) as Page[]).map((name) => {
            if (!result && name === "Session report") return null;
            const Icon = links[name];
            return (
              <button
                key={name}
                title={name}
                aria-label={name}
                aria-current={page === name ? "page" : undefined}
                onClick={() => nav(name)}
              >
                <Icon />
                <span>{name}</span>
              </button>
            );
          })}
        </nav>
        <button
          className="collapseNav"
          aria-label="Toggle sidebar"
          onClick={() => collapse(!compact)}
        >
          <PanelLeft />
          <span>Collapse sidebar</span>
        </button>
      </aside>
      <div className="body" inert={drawer}>
        <header className="bar">
          <div className="inline">
            <button
              className="mobile"
              aria-label="Open navigation"
              onClick={() => open(true)}
            >
              <Menu />
            </button>
            <h1>{page}</h1>
          </div>
          {page !== "New Analysis" && page !== "JAM Practice" && (
            <button
              className="outline"
              onClick={() => start({ kind: "video" })}
            >
              <Plus /> New analysis
            </button>
          )}
        </header>
        <main>
          <Suspense
            fallback={
              <div className="skeleton" role="status">
                Loading…
              </div>
            }
          >
            {(page === "Dashboard" ||
              page === "Session History" ||
              page === "Performance Analytics") &&
              (history.loading ? (
                <div className="skeleton">Loading history…</div>
              ) : page === "Dashboard" && !history.rows.length ? (
                <Welcome start={start} />
              ) : !prefs.history ? (
                <section className="panel">
                  <h2>History is off</h2>
                  <p>
                    Enable history to save future sessions or access earlier
                    reports on this browser.
                  </p>
                  <button className="textbtn" onClick={() => go("Settings")}>
                    Open Settings →
                  </button>
                </section>
              ) : !history.rows.length ? (
                <section className="panel">
                  <h2>No saved practice yet</h2>
                  <button
                    className="textbtn"
                    onClick={() => start({ kind: "audio" })}
                  >
                    Record a first take →
                  </button>
                </section>
              ) : page === "Session History" ? (
                <History
                  history={history}
                  view={view}
                  clear={() =>
                    void history.remove().then((ok) => {
                      if (ok) show(undefined);
                    })
                  }
                />
              ) : (
                <Analytics
                  rows={history.rows}
                  home={page === "Dashboard"}
                  start={start}
                  view={(id) => history.read(id, view)}
                  plan={() => go("Practice Plan")}
                />
              ))}
            {(page === "New Analysis" || page === "JAM Practice") && (
              <JamStudio
                key={take}
                launch={launch}
                defaults={prefs}
                start={start}
                complete={complete}
                topicTools={(topic, set) => (
                  <Topics
                    topic={topic}
                    set={set}
                    recent={[
                      ...new Set(
                        history.rows
                          .filter((s) => s.kind === "jam" && s.topic)
                          .map((s) => s.topic!),
                      ),
                    ].slice(0, 8)}
                  />
                )}
              />
            )}
            {page === "Practice Plan" && (
              <Plan
                start={start}
                rows={history.rows}
                compare={() => go("Session History")}
              />
            )}
            {page === "Settings" && (
              <Settings
                prefs={prefs}
                set={(value) => {
                  if (!value.history && result?.source.source === "history")
                    show(undefined);
                  set(value);
                }}
              />
            )}
            {page === "Session report" && result && (
              <Report
                key={result.report.created_at}
                report={result.report}
                source={result.source}
                url={url}
                reset={() =>
                  start({
                    kind: result.report.session_type,
                    topic: result.report.topic ?? undefined,
                    seconds: result.report.target_duration,
                  })
                }
              />
            )}
          </Suspense>
        </main>
      </div>
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </div>
  );
}
