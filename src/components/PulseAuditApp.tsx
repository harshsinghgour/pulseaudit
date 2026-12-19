"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Calculator,
  Clock,
  GitCompareArrows,
  Loader2,
  Plug,
  Search,
  ShieldCheck,
} from "lucide-react";
import { DEMO_PROFILE_SUMMARIES } from "@/lib/analytics/demo-profiles";
import { normalizeInstagramHandle } from "@/lib/analytics/format";
import type {
  AuditReport,
  FollowerAccount,
  InstagramProfileInput,
  ProviderCredentials,
} from "@/lib/analytics/types";
import {
  clearAllHistory,
  loadCompareReports,
  loadCredentials,
  loadSavedHistory,
  removeReportFromHistory,
  saveCompareReports,
  saveCredentials,
  saveReportToHistory,
} from "@/lib/storage/client-store";
import { AuditReportView } from "./AuditReportView";
import { CompareView } from "./CompareView";
import { HistoryView } from "./HistoryView";
import { ManualAuditView } from "./ManualAuditView";
import { SettingsDialog } from "./SettingsDialog";

type AppView = "checker" | "compare" | "history" | "manual";

const PROVIDER_SHORT_LABEL: Record<ProviderCredentials["activeProvider"], string> = {
  demo: "Demo Mode",
  scrapecreators: "Live · Instagram API",
  apify: "Live · Apify",
  rapidapi: "Live · RapidAPI",
  meta_graph: "Live · Meta Graph",
};

const LIVE_QUICK_CREATORS = [
  { handle: "nike", label: "@nike" },
  { handle: "cristiano", label: "@cristiano" },
  { handle: "mrbeast", label: "@mrbeast" },
  { handle: "natgeo", label: "@natgeo" },
  { handle: "redbull", label: "@redbull" },
];

interface PulseAuditAppProps {
  initialReport: AuditReport;
  initialRawProfile: InstagramProfileInput;
  initialCompareReports: AuditReport[];
  serverDefaultProvider: ProviderCredentials["activeProvider"];
  initialEnvStatus: {
    scrapecreators: boolean;
    apify: boolean;
    rapidapi: boolean;
    meta_graph: boolean;
  };
}

export function PulseAuditApp({
  initialReport,
  initialRawProfile,
  initialCompareReports,
  serverDefaultProvider,
  initialEnvStatus,
}: PulseAuditAppProps) {
  const uid = useId();
  const [view, setView] = useState<AppView>("checker");
  const [searchInput, setSearchInput] = useState("");
  const [activeReport, setActiveReport] = useState<AuditReport>(initialReport);
  const [activeRawProfile, setActiveRawProfile] =
    useState<InstagramProfileInput>(initialRawProfile);

  const [history, setHistory] = useState<AuditReport[]>([initialReport]);
  const [compareReports, setCompareReports] = useState<AuditReport[]>(
    initialCompareReports
  );
  const [credentials, setCredentials] = useState<ProviderCredentials>({
    activeProvider: serverDefaultProvider,
    rapidApiHost: "instagram-scraper-api2.p.rapidapi.com",
  });
  const [envStatus, setEnvStatus] = useState(initialEnvStatus);
  const [creditsRemaining, setCreditsRemaining] = useState<number | undefined>(
    initialReport.creditsRemaining
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSession, setSettingsSession] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    code?: string;
  } | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      const savedHistory = loadSavedHistory();
      if (savedHistory.length > 0) {
        setHistory(savedHistory);
      } else {
        setHistory(saveReportToHistory(initialReport));
      }

      const savedCompare = loadCompareReports();
      if (savedCompare.length > 0) {
        setCompareReports(savedCompare);
      } else {
        saveCompareReports(initialCompareReports);
      }

      setCredentials(loadCredentials(serverDefaultProvider));
    });

    fetch("/api/providers/status")
      .then((r) => r.json())
      .then((d) => {
        if (active && d?.envConfigured) setEnvStatus(d.envConfigured);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initialReport, initialCompareReports, serverDefaultProvider]);

  const compareHandles = useMemo(
    () => new Set(compareReports.map((r) => r.profile.username.toLowerCase())),
    [compareReports]
  );

  const savedHandles = useMemo(
    () => new Set(history.map((r) => r.profile.username.toLowerCase())),
    [history]
  );

  const runLookup = useCallback(
    async (
      rawHandle: string,
      opts?: {
        addToCompare?: boolean;
        forceProvider?: ProviderCredentials["activeProvider"];
      }
    ) => {
      const cleaned = normalizeInstagramHandle(rawHandle);
      if (!cleaned) {
        setErrorBanner({
          code: "INVALID_HANDLE",
          message: "Please enter an Instagram @username or profile URL.",
        });
        return;
      }

      setIsLoading(true);
      setErrorBanner(null);

      try {
        const providerToUse = opts?.forceProvider ?? credentials.activeProvider;
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "lookup",
            handle: cleaned,
            provider: providerToUse,
            credentials,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorBanner({
            code: data.code,
            message: data.error || "Could not audit that Instagram profile.",
          });
          setStatusAnnouncement(data.error || "Audit failed.");
          return;
        }

        const report = data.report as AuditReport;
        const rawProfile = data.rawProfile as InstagramProfileInput;
        if (typeof report.creditsRemaining === "number") {
          setCreditsRemaining(report.creditsRemaining);
        }

        const nextHistory = saveReportToHistory(report);
        setHistory(nextHistory);

        if (opts?.addToCompare) {
          setCompareReports((prev) => {
            const exists = prev.some(
              (r) =>
                r.profile.username.toLowerCase() ===
                report.profile.username.toLowerCase()
            );
            if (exists || prev.length >= 4) return prev;
            const next = [...prev, report];
            saveCompareReports(next);
            return next;
          });
          setStatusAnnouncement(`Added @${report.profile.username} to comparison.`);
        } else {
          setActiveReport(report);
          setActiveRawProfile(rawProfile);
          setSearchInput(`@${report.profile.username}`);
          setView("checker");
          setStatusAnnouncement(
            `Audit complete for @${report.profile.username}: ${report.summary.fakeFollowerPct}% fake followers, ${report.engagement.medianEngagementRate}% median engagement.`
          );
        }
      } catch {
        setErrorBanner({
          code: "NETWORK_ERROR",
          message: "Network error while contacting the audit API.",
        });
      } finally {
        setIsLoading(false);
      }
    },
    [credentials]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(searchInput);
  };

  const handleManualSubmit = async (profile: InstagramProfileInput) => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "manual", profile }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorBanner({
          code: data.code,
          message: data.error || "Failed to audit manual profile.",
        });
        return;
      }
      const report = data.report as AuditReport;
      const rawProfile = data.rawProfile as InstagramProfileInput;
      setActiveReport(report);
      setActiveRawProfile(rawProfile);
      setSearchInput(`@${report.profile.username}`);
      setHistory(saveReportToHistory(report));
      setView("checker");
      setStatusAnnouncement(
        `Manual audit ready for @${report.profile.username}: Grade ${report.summary.grade}.`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpgradeWithFollowers = async (followers: FollowerAccount[]) => {
    const upgradedProfile: InstagramProfileInput = {
      ...activeRawProfile,
      followerSample: followers,
      dataSource: "csv_upload",
    };
    await handleManualSubmit(upgradedProfile);
  };

  const handleToggleCompare = useCallback((report: AuditReport) => {
    setCompareReports((prev) => {
      const key = report.profile.username.toLowerCase();
      const exists = prev.some((r) => r.profile.username.toLowerCase() === key);
      const next = exists
        ? prev.filter((r) => r.profile.username.toLowerCase() !== key)
        : prev.length < 4
          ? [...prev, report]
          : prev;
      saveCompareReports(next);
      return next;
    });
  }, []);

  const handleSaveToHistory = useCallback((report: AuditReport) => {
    setHistory(saveReportToHistory(report));
    setStatusAnnouncement(`Saved @${report.profile.username} to history.`);
  }, []);

  const handleOpenSavedReport = useCallback((report: AuditReport) => {
    setActiveReport(report);
    setActiveRawProfile({
      username: report.profile.username,
      fullName: report.profile.fullName,
      bio: report.profile.bio,
      avatarUrl: report.profile.avatarUrl,
      avatarColor: report.profile.avatarColor,
      isVerified: report.profile.isVerified,
      isPrivate: report.profile.isPrivate,
      isBusiness: report.profile.isBusiness,
      category: report.profile.category,
      businessEmail: report.profile.businessEmail,
      externalUrl: report.profile.externalUrl,
      followersCount: report.profile.followersCount,
      followingCount: report.profile.followingCount,
      postsCount: report.profile.postsCount,
      posts: report.posts,
      followerSample: report.classifiedFollowers,
      relatedProfiles: report.relatedProfiles,
      dataSource: report.profile.dataSource,
      fetchedAt: report.auditedAt,
    });
    setSearchInput(`@${report.profile.username}`);
    setErrorBanner(null);
    setView("checker");
  }, []);

  const isLive = credentials.activeProvider !== "demo";

  return (
    <div className="min-h-screen flex flex-col">
      <div className="visually-hidden" role="status" aria-live="polite">
        {statusAnnouncement}
      </div>

      {/* Clean Top Navigation */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setView("checker")}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF3B5C] to-rose-600 text-white shadow-xs">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="block text-base font-extrabold tracking-tight text-slate-900 leading-none">
                  PulseAudit
                </span>
                <span className="hidden xl:block text-[11px] font-semibold text-slate-500 mt-0.5">
                  Fake Follower &amp; ER Checker
                </span>
              </div>
            </button>
          </div>

          <nav
            aria-label="Primary sections"
            className="flex items-center gap-1 overflow-x-auto py-0.5"
          >
            {(
              [
                { id: "checker", label: "Fake Follower Check", icon: ShieldCheck, badge: null },
                {
                  id: "compare",
                  label: "Compare",
                  icon: GitCompareArrows,
                  badge: compareReports.length,
                },
                {
                  id: "history",
                  label: "Saved Audits",
                  icon: Clock,
                  badge: history.length,
                },
                { id: "manual", label: "Manual / CSV", icon: Calculator, badge: null },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setView(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition min-h-10 cursor-pointer ${
                    active
                      ? "bg-rose-50 text-rose-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== null && item.badge > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                        active
                          ? "bg-rose-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              setSettingsSession((n) => n + 1);
              setSettingsOpen(true);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition min-h-10 cursor-pointer ${
              isLive
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/80"
                : "border-slate-200 bg-slate-50 text-slate-800 hover:border-rose-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isLive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
              }`}
              aria-hidden="true"
            />
            <Plug className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{PROVIDER_SHORT_LABEL[credentials.activeProvider]}</span>
            {typeof creditsRemaining === "number" && isLive ? (
              <span className="hidden sm:inline rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums">
                {creditsRemaining} cr
              </span>
            ) : null}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Clean White Hero Search Bar */}
        {view === "checker" ? (
          <section
            aria-labelledby={`${uid}-hero-heading`}
            className="no-print rounded-3xl border border-slate-200/90 bg-white px-5 py-7 sm:px-10 sm:py-9 shadow-[0_1px_3px_rgba(16,24,40,0.05)]"
          >
            <div className="mx-auto max-w-3xl text-center space-y-3.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3.5 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200/80">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isLive ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                  aria-hidden="true"
                />
                {isLive
                  ? "Live Instagram Fake Follower & Engagement Checker"
                  : "Instagram Fake Follower & Engagement Checker (Demo Mode)"}
              </div>

              <h1
                id={`${uid}-hero-heading`}
                className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900"
              >
                Check any Instagram account&apos;s fake followers &amp; engagement rate
              </h1>

              <p className="mx-auto max-w-xl text-sm text-slate-600">
                Enter any public Instagram username or profile link to analyze estimated fake
                followers, median engagement rate vs tier benchmarks, popular posts, and
                comment authenticity.
              </p>

              <search className="pt-2">
                <form
                  onSubmit={handleSearchSubmit}
                  aria-labelledby={`${uid}-hero-heading`}
                  className="mx-auto flex max-w-2xl flex-col gap-2.5 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <label htmlFor={`${uid}-ig-search`} className="visually-hidden">
                      Instagram username or profile URL
                    </label>
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id={`${uid}-ig-search`}
                      name="handle"
                      type="search"
                      required
                      value={searchInput}
                      onChange={(e) => {
                        setSearchInput(e.target.value);
                        if (errorBanner) setErrorBanner(null);
                      }}
                      placeholder="Enter any Instagram @username or URL (e.g. @nike)"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="search"
                      className="audit-input w-full rounded-2xl border border-slate-300 bg-slate-50/70 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 focus:bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FF3B5C] px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-600 disabled:opacity-60 min-h-12 shrink-0 cursor-pointer transition"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Analyzing...
                      </>
                    ) : (
                      "Check Profile"
                    )}
                  </button>
                </form>
              </search>

              {/* Quick Lookup Pills */}
              <div className="pt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                {isLive ? (
                  <>
                    <span className="text-xs font-medium text-slate-500 mr-1">
                      Live examples:
                    </span>
                    {LIVE_QUICK_CREATORS.map((item) => (
                      <button
                        key={item.handle}
                        type="button"
                        onClick={() => runLookup(item.handle)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                          activeReport.profile.username.toLowerCase() === item.handle
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <span className="text-slate-300 mx-1">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        runLookup("luxestyle.daily", { forceProvider: "demo" })
                      }
                      className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Demo Bot Sample (@luxestyle.daily)
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-medium text-slate-500 mr-1">
                      Try demo profiles:
                    </span>
                    {DEMO_PROFILE_SUMMARIES.map((demo) => (
                      <button
                        key={demo.username}
                        type="button"
                        onClick={() =>
                          runLookup(demo.username, { forceProvider: "demo" })
                        }
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                          activeReport.profile.username.toLowerCase() ===
                          demo.username.toLowerCase()
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                        }`}
                      >
                        @{demo.username}
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {/* Error Alert Banner */}
        {errorBanner ? (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="h-5 w-5 shrink-0 text-rose-600 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">{errorBanner.message}</p>
                {errorBanner.code === "DEMO_HANDLE_NOT_FOUND" ||
                errorBanner.code === "MISSING_API_KEY" ? (
                  <p className="mt-1 text-xs text-rose-800/90">
                    Connect a live provider in <strong>API Connectors</strong> or run a free
                    <strong> Manual / CSV Audit</strong>.
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setErrorBanner(null);
                  setView("manual");
                }}
                className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Manual / CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsSession((n) => n + 1);
                  setSettingsOpen(true);
                }}
                className="rounded-lg bg-[#FF3B5C] px-3 py-2 text-xs font-bold text-white hover:bg-rose-600 cursor-pointer"
              >
                API Connectors
              </button>
            </div>
          </div>
        ) : null}

        {/* Active View */}
        {view === "checker" ? (
          <AuditReportView
            report={activeReport}
            isInCompare={compareHandles.has(activeReport.profile.username.toLowerCase())}
            compareFull={compareReports.length >= 4}
            isSaved={savedHandles.has(activeReport.profile.username.toLowerCase())}
            onToggleCompare={handleToggleCompare}
            onSaveToHistory={handleSaveToHistory}
            onUpgradeWithFollowers={handleUpgradeWithFollowers}
            onAuditRelated={(handle) => runLookup(handle)}
          />
        ) : null}

        {view === "compare" ? (
          <CompareView
            reports={compareReports}
            history={history}
            onRemove={(u) =>
              setCompareReports((prev) => {
                const next = prev.filter(
                  (r) => r.profile.username.toLowerCase() !== u.toLowerCase()
                );
                saveCompareReports(next);
                return next;
              })
            }
            onClearAll={() => {
              setCompareReports([]);
              saveCompareReports([]);
            }}
            onOpenReport={handleOpenSavedReport}
            onQuickAddHandle={(handle) =>
              runLookup(handle, { addToCompare: true, forceProvider: "demo" })
            }
            onAddFromHistory={(r) => handleToggleCompare(r)}
          />
        ) : null}

        {view === "history" ? (
          <HistoryView
            history={history}
            compareHandles={compareHandles}
            compareFull={compareReports.length >= 4}
            onOpenReport={handleOpenSavedReport}
            onToggleCompare={handleToggleCompare}
            onDeleteItem={(u) => setHistory(removeReportFromHistory(u))}
            onClearAll={() => setHistory(clearAllHistory())}
          />
        ) : null}

        {view === "manual" ? (
          <ManualAuditView
            isSubmitting={isLoading}
            onSubmitManual={handleManualSubmit}
          />
        ) : null}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2.5 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <p>
            <strong>PulseAudit</strong> — Instagram Fake Follower &amp; Median Engagement Rate
            Platform.
          </p>
          <p className="text-slate-500">
            Estimates are heuristic-based and for analytical reference only.
          </p>
        </div>
      </footer>

      <SettingsDialog
        key={settingsSession}
        open={settingsOpen}
        credentials={credentials}
        envStatus={envStatus}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setCredentials(saveCredentials(next));
          setErrorBanner(null);
          setStatusAnnouncement(
            `Active provider switched to ${PROVIDER_SHORT_LABEL[next.activeProvider]}.`
          );
        }}
      />
    </div>
  );
}
