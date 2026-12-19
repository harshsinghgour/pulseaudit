"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  BookmarkCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  GitCompareArrows,
  Globe,
  Heart,
  Mail,
  MessageCircle,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { TIER_BENCHMARKS } from "@/lib/analytics/benchmarks";
import {
  parseFollowerSampleText,
  SAMPLE_FOLLOWER_CSV,
} from "@/lib/analytics/csv-parser";
import {
  formatCompactNumber,
  formatCurrency,
  reportsToCsv,
} from "@/lib/analytics/format";
import type {
  AuditReport,
  FollowerAccount,
  FollowerBucket,
} from "@/lib/analytics/types";
import { AudienceQualityChart, RecentPostsChart } from "./AuditCharts";
import { AvatarBadge } from "./AvatarBadge";
import { PostCard } from "./PostCard";

type ReportTabId = "overview" | "forensics" | "posts" | "followers";

const REPORT_TABS: { id: ReportTabId; label: string }[] = [
  { id: "overview", label: "Profile Overview" },
  { id: "forensics", label: "Bot Forensics" },
  { id: "posts", label: "Posts & Live Comments" },
  { id: "followers", label: "Follower Sample" },
];

const BUCKET_META: Record<
  FollowerBucket,
  { label: string; badgeClass: string }
> = {
  real: {
    label: "Real Person",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  },
  influencer: {
    label: "Influencer",
    badgeClass: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  },
  mass_follower: {
    label: "Mass Follower",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  },
  suspicious_bot: {
    label: "Suspicious / Bot",
    badgeClass: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  },
};

const DATA_SOURCE_LABEL: Record<string, string> = {
  demo: "Demo Profile",
  scrapecreators: "Live Instagram Data",
  apify: "Live · Apify",
  rapidapi: "Live · RapidAPI",
  meta_graph: "Live · Meta Graph API",
  manual: "Manual Audit",
  csv_upload: "Uploaded CSV / JSON",
};

const TIER_LIST = Object.values(TIER_BENCHMARKS);

interface AuditReportViewProps {
  report: AuditReport;
  isInCompare: boolean;
  compareFull: boolean;
  isSaved: boolean;
  onToggleCompare: (report: AuditReport) => void;
  onSaveToHistory: (report: AuditReport) => void;
  onUpgradeWithFollowers: (followers: FollowerAccount[]) => void;
  onAuditRelated: (username: string) => void;
}

export function AuditReportView({
  report,
  isInCompare,
  compareFull,
  isSaved,
  onToggleCompare,
  onSaveToHistory,
  onUpgradeWithFollowers,
  onAuditRelated,
}: AuditReportViewProps) {
  const uid = useId();
  const [activeTab, setActiveTab] = useState<ReportTabId>("overview");
  const [bucketFilter, setBucketFilter] = useState<FollowerBucket | "all">("all");
  const [followerQuery, setFollowerQuery] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const tabRefs = useRef<Partial<Record<ReportTabId, HTMLButtonElement | null>>>({});
  const panelRefs = useRef<Partial<Record<ReportTabId, HTMLDivElement | null>>>({});

  useEffect(() => {
    const handlers: Array<{ el: HTMLDivElement; fn: () => void }> = [];
    for (const tab of REPORT_TABS) {
      const el = panelRefs.current[tab.id];
      if (!el) continue;
      const fn = () => setActiveTab(tab.id);
      el.addEventListener("beforematch", fn);
      handlers.push({ el, fn });
    }
    return () => {
      for (const { el, fn } of handlers) {
        el.removeEventListener("beforematch", fn);
      }
    };
  }, []);

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      let nextIdx = -1;
      if (e.key === "ArrowRight") nextIdx = (currentIdx + 1) % REPORT_TABS.length;
      else if (e.key === "ArrowLeft")
        nextIdx = (currentIdx - 1 + REPORT_TABS.length) % REPORT_TABS.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = REPORT_TABS.length - 1;
      else return;

      e.preventDefault();
      const targetTab = REPORT_TABS[nextIdx];
      setActiveTab(targetTab.id);
      const btn = tabRefs.current[targetTab.id];
      btn?.focus();
      btn?.scrollIntoView({ block: "nearest", inline: "nearest" });
    },
    []
  );

  const bucketCounts = useMemo(() => {
    const counts = {
      all: report.classifiedFollowers.length,
      suspicious_bot: 0,
      mass_follower: 0,
      influencer: 0,
      real: 0,
    };
    for (const f of report.classifiedFollowers) {
      counts[f.bucket] += 1;
    }
    return counts;
  }, [report.classifiedFollowers]);

  const filteredFollowers = useMemo(() => {
    const q = followerQuery.trim().toLowerCase();
    return report.classifiedFollowers
      .filter((f) => {
        if (bucketFilter !== "all" && f.bucket !== bucketFilter) return false;
        if (!q) return true;
        return (
          f.username.toLowerCase().includes(q) ||
          (f.fullName ?? "").toLowerCase().includes(q) ||
          f.reasons.some((r) => r.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.botRiskScore - a.botRiskScore);
  }, [report.classifiedFollowers, bucketFilter, followerQuery]);

  const handleExportCsv = () => {
    const csv = reportsToCsv([report]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulseaudit-audit-${report.profile.username}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulseaudit-audit-${report.profile.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_FOLLOWER_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "instagram-followers-sample-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFollowerFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseFollowerSampleText(text);
    if (parsed.error || parsed.followers.length === 0) {
      setUploadError(parsed.error || "Could not parse followers.");
      return;
    }
    onUpgradeWithFollowers(parsed.followers);
    e.target.value = "";
  };

  const verdictStyle =
    report.summary.verdict === "Safe"
      ? {
          bg: "bg-emerald-50/90 border-emerald-200 text-emerald-950",
          pill: "bg-emerald-600 text-white",
          ringColor: "#059669",
          icon: ShieldCheck,
        }
      : report.summary.verdict === "Caution"
        ? {
            bg: "bg-amber-50/90 border-amber-200 text-amber-950",
            pill: "bg-amber-500 text-white",
            ringColor: "#D97706",
            icon: AlertTriangle,
          }
        : {
            bg: "bg-rose-50/90 border-rose-200 text-rose-950",
            pill: "bg-rose-600 text-white",
            ringColor: "#E11D48",
            icon: ShieldAlert,
          };

  const VerdictIcon = verdictStyle.icon;

  const isLiveSource =
    report.profile.dataSource === "scrapecreators" ||
    report.profile.dataSource === "apify" ||
    report.profile.dataSource === "rapidapi" ||
    report.profile.dataSource === "meta_graph";

  return (
    <section
      aria-label={`Audit report for @${report.profile.username}`}
      className="space-y-5"
    >
      {/* 1. Profile Summary Header Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          {/* Creator Identity */}
          <div className="flex items-start gap-4 min-w-0">
            <div className="ig-ring shrink-0">
              <AvatarBadge
                username={report.profile.username}
                fullName={report.profile.fullName}
                avatarUrl={report.profile.avatarUrl}
                avatarColor={report.profile.avatarColor}
                size="lg"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 truncate">
                  @{report.profile.username}
                </h2>
                {report.profile.isVerified ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200"
                    title="Verified Instagram Account"
                  >
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : null}
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {report.tier.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isLiveSource
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {isLiveSource ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  ) : null}
                  {DATA_SOURCE_LABEL[report.profile.dataSource] ??
                    report.profile.dataSource}
                  {report.cached ? " · cached" : ""}
                </span>
              </div>

              <p className="text-sm font-semibold text-slate-700">
                {report.profile.fullName}
                {report.profile.category ? (
                  <span className="font-normal text-slate-500">
                    {" "}
                    · {report.profile.category}
                  </span>
                ) : null}
              </p>

              {report.profile.bio ? (
                <p className="max-w-2xl text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {report.profile.bio}
                </p>
              ) : null}

              {/* Contact & Quick Profile Links */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-600 tabular-nums">
                <span>
                  <strong className="font-bold text-slate-900">
                    {formatCompactNumber(report.profile.followingCount)}
                  </strong>{" "}
                  following
                </span>
                <span>
                  <strong className="font-bold text-slate-900">
                    {formatCompactNumber(report.profile.postsCount)}
                  </strong>{" "}
                  posts
                </span>
                {report.profile.businessEmail ? (
                  <a
                    href={`mailto:${report.profile.businessEmail}`}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Mail className="h-3 w-3" aria-hidden="true" />
                    {report.profile.businessEmail}
                  </a>
                ) : null}
                {report.profile.externalUrl ? (
                  <a
                    href={report.profile.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-rose-600 max-w-52 truncate"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {report.profile.externalUrl.replace(/^https?:\/\/(www\.)?/, "")}
                    </span>
                  </a>
                ) : null}
                <a
                  href={`https://instagram.com/${report.profile.username}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-700"
                >
                  View on Instagram
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* Right: Authenticity Score + Action Buttons */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3.5 shrink-0">
            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="relative flex h-14 w-14 items-center justify-center">
                <svg className="h-14 w-14 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#e5e7eb"
                    strokeWidth="6"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke={verdictStyle.ringColor}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${(report.summary.authenticityScore / 100) * 163.36} 163.36`}
                  />
                </svg>
                <span className="absolute text-base font-extrabold text-slate-900 tabular-nums">
                  {report.summary.grade}
                </span>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Audience Health
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {report.summary.authenticityScore}
                  </span>
                  <span className="text-xs text-slate-500">/ 100</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {report.auditMode === "follower_sample"
                    ? `${report.audienceBreakdown.sampleSize} followers sampled`
                    : `${report.confidenceLevel} · forensic model`}
                </div>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleCompare(report)}
                disabled={!isInCompare && compareFull}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition min-h-10 cursor-pointer disabled:opacity-50 ${
                  isInCompare
                    ? "bg-slate-900 text-white hover:bg-slate-800"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                {isInCompare ? "In Compare" : "Compare"}
              </button>
              <button
                type="button"
                onClick={() => onSaveToHistory(report)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition min-h-10 cursor-pointer ${
                  isSaved
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {isSaved ? "Saved" : "Save"}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                PDF
              </button>
            </div>
          </div>
        </div>

        {/* 5-Column Headline KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 border-t border-slate-100 pt-5 tabular-nums">
          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Followers
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatCompactNumber(report.profile.followersCount)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              ~{formatCompactNumber(report.summary.estimatedReachableCount)} reachable
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-100">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Fake Followers
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  report.summary.fakeFollowerPct <= report.tier.expectedFakePct.high
                    ? "bg-emerald-100 text-emerald-800"
                    : report.summary.fakeFollowerPct < 40
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                }`}
              >
                {report.summary.fakeFollowerPct <= report.tier.expectedFakePct.high
                  ? "Healthy"
                  : report.summary.fakeFollowerPct < 40
                    ? "Caution"
                    : "High Risk"}
              </span>
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {report.summary.fakeFollowerPct}%
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Typical: {report.tier.expectedFakePct.low}%–{report.tier.expectedFakePct.high}%
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-100">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Engagement Rate
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  report.engagement.erVsBenchmarkPct >= 0
                    ? "bg-emerald-100 text-emerald-800"
                    : report.engagement.erVsBenchmarkPct >= -40
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                }`}
              >
                {report.engagement.erVsBenchmarkPct >= 0 ? "+" : ""}
                {report.engagement.erVsBenchmarkPct}%
              </span>
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {report.engagement.medianEngagementRate}%
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Median · tier avg {report.tier.expectedMedianER.mid}%
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Heart className="h-3 w-3 text-rose-500" aria-hidden="true" />
              Median Likes
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatCompactNumber(report.engagement.medianLikes)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Avg {formatCompactNumber(report.engagement.avgLikes)} ·{" "}
              {report.engagement.postsAnalyzed} posts
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-100 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <MessageCircle className="h-3 w-3 text-indigo-500" aria-hidden="true" />
              Median Comments
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatCompactNumber(report.engagement.medianComments)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Ratio {report.engagement.likeToCommentRatio}:1 likes/comment
            </div>
          </div>
        </div>

        {/* Verdict Summary Bar */}
        <div
          className={`mt-4 flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-xl border px-4 py-3 ${verdictStyle.bg}`}
        >
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${verdictStyle.pill}`}
            >
              <VerdictIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {report.summary.verdict}
            </span>
            <strong className="text-xs sm:text-sm font-bold">
              {report.summary.verdictHeadline}
            </strong>
          </div>
          <p className="text-xs opacity-90 sm:border-l sm:border-current/15 sm:pl-3">
            {report.summary.verdictReason}
          </p>
        </div>
      </div>

      {/* 2. Tabbed Deep-Dive Sections */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
        <div
          className="pulse-tablist px-3 sm:px-5 bg-slate-50/60"
          role="tablist"
          aria-label="Audit report sections"
          {...({ focusgroup: "tablist nomemory" } as Record<string, string>)}
        >
          {REPORT_TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            const countBadge =
              tab.id === "forensics"
                ? report.signals.length
                : tab.id === "followers"
                  ? report.classifiedFollowers.length
                  : tab.id === "posts"
                    ? report.posts.length
                    : null;

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${tab.id}`}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                {...(selected ? ({ focusgroupstart: "" } as Record<string, string>) : {})}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="pulse-tab inline-flex items-center gap-2"
              >
                <span>{tab.label}</span>
                {countBadge !== null && countBadge > 0 ? (
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
                    {countBadge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Profile Overview */}
        <div
          ref={(el) => {
            panelRefs.current.overview = el;
          }}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-overview`}
          hidden={activeTab !== "overview" ? ("until-found" as unknown as boolean) : undefined}
        >
          <div className="p-5 sm:p-6 space-y-6">
            {/* Segmented Audience Quality + Recent Posts Chart */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Fake Followers & Audience Breakdown Card */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 p-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Audience Quality &amp; Fake Followers
                    </h3>
                    <span className="text-xs font-bold text-rose-600 tabular-nums">
                      {report.summary.fakeFollowerPct}% fake
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Fake rate combines Suspicious + Bots ({report.confidenceRange[0]}%–
                    {report.confidenceRange[1]}%). Mass followers are tracked separately.
                  </p>
                </div>

                {/* Horizontal 4-Bucket Bar */}
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
                  aria-label="Audience quality distribution bar"
                >
                  <div
                    style={{ width: `${report.audienceBreakdown.realPeoplePct}%` }}
                    className="bg-emerald-500"
                    title={`Real People: ${report.audienceBreakdown.realPeoplePct}%`}
                  />
                  <div
                    style={{ width: `${report.audienceBreakdown.influencersPct}%` }}
                    className="bg-indigo-500"
                    title={`Influencers: ${report.audienceBreakdown.influencersPct}%`}
                  />
                  <div
                    style={{ width: `${report.audienceBreakdown.massFollowersPct}%` }}
                    className="bg-amber-400"
                    title={`Mass Followers: ${report.audienceBreakdown.massFollowersPct}%`}
                  />
                  <div
                    style={{ width: `${report.audienceBreakdown.suspiciousBotsPct}%` }}
                    className="bg-rose-500"
                    title={`Suspicious & Bots: ${report.audienceBreakdown.suspiciousBotsPct}%`}
                  />
                </div>

                <AudienceQualityChart report={report} />
              </div>

              {/* Right: Recent Posts Chart + Format Breakdown */}
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Engagement Trend &amp; Median Baseline
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      PulseAudit uses median engagement so viral outliers (amber) never distort
                      true performance.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
                      <span className="h-0.5 w-3 bg-emerald-600 inline-block" aria-hidden="true" />
                      Median: {formatCompactNumber(report.engagement.medianLikes)} likes
                    </span>
                    {report.engagement.postingFrequencyPerWeek !== null ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                        ~{report.engagement.postingFrequencyPerWeek} posts / wk
                      </span>
                    ) : null}
                  </div>
                </div>

                <RecentPostsChart report={report} />

                {/* Content Type Breakdown + Paid vs Organic (signature widgets) */}
                {report.engagement.formatBreakdown.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 border-t border-slate-100 tabular-nums">
                    {report.engagement.formatBreakdown.map((fmt) => (
                      <div
                        key={fmt.type}
                        className="rounded-xl bg-slate-50 p-3 border border-slate-100"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{fmt.label}</span>
                          <span className="text-slate-500">{fmt.count} posts</span>
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between">
                          <span className="text-base font-extrabold text-slate-900">
                            {fmt.medianER}% ER
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatCompactNumber(fmt.medianLikes)} likes
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Contextual Tier Benchmarks Table + Sponsor Vetting Card */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Instagram Tier Benchmarks (Industry Reference Scale)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Larger profiles naturally attract more organic bots and show lower ER %.
                    </p>
                  </div>
                  <TrendingUp className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Tier</th>
                        <th className="py-2 px-3 font-semibold">Followers</th>
                        <th className="py-2 px-3 font-semibold">Typical Fake %</th>
                        <th className="py-2 pl-3 font-semibold">Typical Median ER</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TIER_LIST.map((t) => {
                        const isActive = t.id === report.tier.id;
                        return (
                          <tr
                            key={t.id}
                            className={`border-b border-slate-100 last:border-0 ${
                              isActive
                                ? "bg-rose-50/70 font-bold text-slate-900"
                                : "text-slate-600"
                            }`}
                          >
                            <td className="py-2 pr-3 whitespace-nowrap">
                              {t.label}
                              {isActive ? (
                                <span className="ml-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                                  This Profile
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">{t.rangeLabel}</td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {t.expectedFakePct.low}% – {t.expectedFakePct.high}%
                            </td>
                            <td className="py-2 pl-3 whitespace-nowrap">
                              {t.expectedMedianER.low}% – {t.expectedMedianER.high}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Campaign Reach & Paid vs Organic Card */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white flex flex-col justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Sponsor Vetting &amp; Paid vs Organic
                  </div>
                  <h3 className="text-base font-bold">
                    Estimated Genuine Campaign Impact
                  </h3>
                  <p className="text-xs text-slate-300">
                    Calculated strictly on {report.summary.realAudiencePct}% reachable audience
                    ({formatCompactNumber(report.summary.estimatedReachableCount)} people).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="rounded-xl bg-white/8 p-3">
                    <div className="text-[11px] text-slate-300">Est. Organic Reach</div>
                    <div className="mt-0.5 text-lg font-extrabold">
                      {formatCompactNumber(report.campaignEstimate.estimatedOrganicReach)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/8 p-3">
                    <div className="text-[11px] text-slate-300">Fair Post Value</div>
                    <div className="mt-0.5 text-lg font-extrabold">
                      {formatCurrency(report.campaignEstimate.fairPostValueUsd[0])}–
                      {formatCurrency(report.campaignEstimate.fairPostValueUsd[1])}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/8 p-3">
                    <div className="text-[11px] text-slate-300">Organic Median ER</div>
                    <div className="mt-0.5 text-lg font-extrabold text-emerald-300">
                      {report.engagement.paidVsOrganic.organicMedianER !== null
                        ? `${report.engagement.paidVsOrganic.organicMedianER}%`
                        : "—"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/8 p-3">
                    <div className="text-[11px] text-slate-300">
                      Sponsored ER ({report.engagement.paidVsOrganic.sponsoredCount} ads)
                    </div>
                    <div className="mt-0.5 text-lg font-extrabold text-rose-300">
                      {report.engagement.paidVsOrganic.sponsoredMedianER !== null
                        ? `${report.engagement.paidVsOrganic.sponsoredMedianER}%`
                        : "No ads"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Popular Posts Visual Grid (Real Proxied Thumbnails!) */}
            {report.popularPosts.length > 0 ? (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Popular Posts (Top Performing Recent Content)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Ranked by total interactions across the creator&apos;s latest audited
                      posts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("posts")}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    View all {report.posts.length} posts →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {report.popularPosts.slice(0, 6).map((post, idx) => (
                    <PostCard key={post.id || idx} post={post} rank={idx + 1} />
                  ))}
                </div>
              </div>
            ) : null}

            {/* Lookalike / Similar Creators (when returned live by Instagram) */}
            {report.relatedProfiles.length > 0 ? (
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Similar / Lookalike Creators
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any related Instagram account to run an instant live fake follower
                    audit.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {report.relatedProfiles.map((rel) => (
                    <button
                      key={rel.username}
                      type="button"
                      onClick={() => onAuditRelated(rel.username)}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-rose-300 hover:bg-rose-50/40 transition cursor-pointer"
                    >
                      <AvatarBadge
                        username={rel.username}
                        fullName={rel.fullName}
                        avatarUrl={rel.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-slate-900 truncate">
                          <span className="truncate">@{rel.username}</span>
                          {rel.isVerified ? (
                            <BadgeCheck
                              className="h-3.5 w-3.5 text-sky-500 shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {rel.fullName}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Tab 2: Bot Forensics */}
        <div
          ref={(el) => {
            panelRefs.current.forensics = el;
          }}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-forensics`}
          hidden={activeTab !== "forensics" ? ("until-found" as unknown as boolean) : undefined}
        >
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Forensic Bot &amp; Engagement Signals
                </h3>
                <p className="text-xs text-slate-500">
                  Transparent breakdown of every check used to estimate fake followers and
                  engagement authenticity.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                Mode:{" "}
                {report.auditMode === "follower_sample"
                  ? "Direct Follower Sample + Behavioral Signals"
                  : "Multi-Signal Statistical Model"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {report.signals.map((sig) => {
                const StatusIcon =
                  sig.status === "pass"
                    ? CheckCircle2
                    : sig.status === "warn"
                      ? AlertTriangle
                      : XCircle;
                const badgeCls =
                  sig.status === "pass"
                    ? "text-emerald-700 bg-emerald-50 ring-emerald-200"
                    : sig.status === "warn"
                      ? "text-amber-800 bg-amber-50 ring-amber-200"
                      : "text-rose-700 bg-rose-50 ring-rose-200";
                return (
                  <article
                    key={sig.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-sm font-bold text-slate-900">{sig.title}</h4>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ring-1 shrink-0 ${badgeCls}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {sig.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase text-slate-500">
                          Observed
                        </span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {sig.observed}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase text-slate-500">
                          Healthy Benchmark
                        </span>
                        <span className="font-medium text-slate-700 tabular-nums">
                          {sig.expected}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {sig.explanation}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tab 3: All Recent Posts & Live Comments */}
        <div
          ref={(el) => {
            panelRefs.current.posts = el;
          }}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-posts`}
          hidden={activeTab !== "posts" ? ("until-found" as unknown as boolean) : undefined}
        >
          <div className="p-5 sm:p-6 space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-3">
                All Audited Posts ({report.posts.length})
              </h3>
              {report.posts.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {report.posts.map((post, idx) => (
                    <PostCard key={post.id || idx} post={post} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No recent posts available.</p>
              )}
            </div>

            {report.commentAudit ? (
              <div className="border-t border-slate-200 pt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Live Comment Authenticity Audit ({report.commentAudit.totalAnalyzed}{" "}
                      comments)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Flags emoji-only replies, engagement-pod templates, and promo spam bots.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 ring-1 ring-emerald-200">
                      {report.commentAudit.organicPct}% Organic
                    </span>
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800 ring-1 ring-amber-200">
                      {report.commentAudit.genericPodPct}% Generic / Pod
                    </span>
                    <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700 ring-1 ring-rose-200">
                      {report.commentAudit.spamBotPct}% Spam Bot
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {report.commentAudit.samples.slice(0, 20).map((c) => {
                    const cls =
                      c.classification === "organic"
                        ? "bg-emerald-50 text-emerald-700"
                        : c.classification === "generic_pod"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700";
                    const label =
                      c.classification === "organic"
                        ? "Organic"
                        : c.classification === "generic_pod"
                          ? "Generic / Pod"
                          : "Spam Bot";
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">@{c.username}</span>
                          <span className={`rounded-full px-2 py-0.5 font-semibold ${cls}`}>
                            {label}
                          </span>
                        </div>
                        <p className="text-slate-700">&ldquo;{c.text}&rdquo;</p>
                        <p className="text-[11px] text-slate-500">{c.reasons.join(" · ")}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Tab 4: Follower Sample Inspector */}
        <div
          ref={(el) => {
            panelRefs.current.followers = el;
          }}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-followers`}
          hidden={activeTab !== "followers" ? ("until-found" as unknown as boolean) : undefined}
        >
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Follower Sample Inspector
                </h3>
                <p className="text-xs text-slate-500">
                  {report.classifiedFollowers.length > 0
                    ? `Showing ${filteredFollowers.length} of ${report.classifiedFollowers.length} audited follower accounts sorted by bot risk score.`
                    : "Live profile lookup ran in multi-signal statistical mode. Upload any follower CSV/JSON export to inspect individual accounts."}
                </p>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer min-h-10">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload Followers CSV/JSON</span>
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    onChange={handleFollowerFileUpload}
                    className="visually-hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Sample CSV
                </button>
              </div>
            </div>

            {uploadError ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {uploadError}
              </div>
            ) : null}

            {report.classifiedFollowers.length > 0 ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label="Filter by follower category"
                  >
                    {(
                      [
                        ["all", `All (${bucketCounts.all})`],
                        [
                          "suspicious_bot",
                          `Suspicious & Bots (${bucketCounts.suspicious_bot})`,
                        ],
                        ["mass_follower", `Mass Followers (${bucketCounts.mass_follower})`],
                        ["influencer", `Influencers (${bucketCounts.influencer})`],
                        ["real", `Real People (${bucketCounts.real})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBucketFilter(id)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          bucketFilter === id
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="w-full sm:w-64">
                    <label htmlFor={`${uid}-flw-search`} className="visually-hidden">
                      Filter sampled followers
                    </label>
                    <input
                      id={`${uid}-flw-search`}
                      type="search"
                      value={followerQuery}
                      onChange={(e) => setFollowerQuery(e.target.value)}
                      placeholder="Filter by handle or signal..."
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={`${uid}-followers-caption`}
                  className="table-wrapper"
                >
                  <table
                    className="responsive-data-table stack-on-narrow"
                    style={
                      {
                        "--label-2": '"Bucket"',
                        "--label-3": '"Bot Risk"',
                        "--label-4": '"Followers / Following"',
                        "--label-5": '"Posts"',
                        "--label-6": '"Detected Signals"',
                      } as React.CSSProperties
                    }
                  >
                    <caption id={`${uid}-followers-caption`} className="visually-hidden">
                      Audited Instagram follower sample with bot classification and risk score
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Account</th>
                        <th scope="col">Classification</th>
                        <th scope="col">Bot Risk</th>
                        <th scope="col">Followers / Following</th>
                        <th scope="col">Posts</th>
                        <th scope="col">Detected Signals</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFollowers.map((f, idx) => {
                        const meta = BUCKET_META[f.bucket];
                        return (
                          <tr key={`${f.username}-${idx}`}>
                            <th scope="row" className="whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${
                                    f.hasProfilePic ? "bg-emerald-500" : "bg-rose-500"
                                  }`}
                                  title={
                                    f.hasProfilePic ? "Has profile photo" : "Missing profile photo"
                                  }
                                />
                                <div>
                                  <div className="font-semibold text-slate-900">
                                    @{f.username}
                                  </div>
                                  {f.fullName ? (
                                    <div className="text-xs font-normal text-slate-500">
                                      {f.fullName}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </th>
                            <td>
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="tabular-nums font-bold">
                              <span
                                className={
                                  f.botRiskScore >= 50
                                    ? "text-rose-600"
                                    : f.botRiskScore >= 25
                                      ? "text-amber-700"
                                      : "text-emerald-700"
                                }
                              >
                                {f.botRiskScore} / 100
                              </span>
                            </td>
                            <td className="tabular-nums whitespace-nowrap">
                              {formatCompactNumber(f.followersCount)} /{" "}
                              {formatCompactNumber(f.followingCount)}
                            </td>
                            <td className="tabular-nums">{f.postsCount}</td>
                            <td className="max-w-xs text-xs text-slate-600">
                              {f.reasons.slice(0, 2).join(" · ")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
                <Users className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-800">
                  Upgrade this live profile audit with a follower export
                </p>
                <p className="mx-auto max-w-md text-xs text-slate-500">
                  Upload any CSV or JSON follower export to inspect individual accounts into
                  Real People, Influencers, Mass Followers, and Suspicious/Bots.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
