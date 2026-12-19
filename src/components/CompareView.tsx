"use client";

import { useId } from "react";
import {
  Award,
  Download,
  GitCompareArrows,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DEMO_PROFILE_SUMMARIES } from "@/lib/analytics/demo-profiles";
import {
  formatCompactNumber,
  formatCurrency,
  reportsToCsv,
} from "@/lib/analytics/format";
import type { AuditReport } from "@/lib/analytics/types";
import { CompareBarChart } from "./AuditCharts";
import { AvatarBadge } from "./AvatarBadge";

interface CompareViewProps {
  reports: AuditReport[];
  history: AuditReport[];
  onRemove: (username: string) => void;
  onClearAll: () => void;
  onOpenReport: (report: AuditReport) => void;
  onQuickAddHandle: (handle: string) => void;
  onAddFromHistory: (report: AuditReport) => void;
}

export function CompareView({
  reports,
  history,
  onRemove,
  onClearAll,
  onOpenReport,
  onQuickAddHandle,
  onAddFromHistory,
}: CompareViewProps) {
  const uid = useId();

  const existingHandles = new Set(
    reports.map((r) => r.profile.username.toLowerCase())
  );

  const bestAuth =
    reports.length > 0
      ? reports.reduce((best, r) =>
          r.summary.authenticityScore > best.summary.authenticityScore ? r : best
        )
      : null;

  const lowestFake =
    reports.length > 0
      ? reports.reduce((best, r) =>
          r.summary.fakeFollowerPct < best.summary.fakeFollowerPct ? r : best
        )
      : null;

  const highestER =
    reports.length > 0
      ? reports.reduce((best, r) =>
          r.engagement.medianEngagementRate > best.engagement.medianEngagementRate
            ? r
            : best
        )
      : null;

  const handleExportCompareCsv = () => {
    const csv = reportsToCsv(reports);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pulseaudit-creator-comparison.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const addableHistory = history.filter(
    (h) => !existingHandles.has(h.profile.username.toLowerCase())
  );

  return (
    <section aria-label="Side-by-side creator comparison" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Compare Creators Side-by-Side
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Compare up to 4 Instagram profiles across fake follower rates, median engagement,
            and estimated campaign reach.
          </p>
        </div>
        {reports.length > 0 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCompareCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Comparison CSV
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 min-h-10 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear All
            </button>
          </div>
        ) : null}
      </div>

      {/* Quick-add bar if fewer than 4 creators selected */}
      {reports.length < 4 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Quick Add Creator to Compare ({reports.length} / 4 selected)
          </div>
          <div className="flex flex-wrap gap-2">
            {addableHistory.slice(0, 4).map((h) => (
              <button
                key={`hist-${h.profile.username}`}
                type="button"
                onClick={() => onAddFromHistory(h)}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />@{h.profile.username}{" "}
                <span className="opacity-70">(saved)</span>
              </button>
            ))}
            {DEMO_PROFILE_SUMMARIES.filter(
              (d) =>
                !existingHandles.has(d.username.toLowerCase()) &&
                !addableHistory.some(
                  (h) => h.profile.username.toLowerCase() === d.username.toLowerCase()
                )
            ).map((d) => (
              <button
                key={d.username}
                type="button"
                onClick={() => onQuickAddHandle(d.username)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />@{d.username}
                <span className="text-slate-400 font-normal">· {d.hint}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <GitCompareArrows
            className="mx-auto h-10 w-10 text-indigo-400"
            aria-hidden="true"
          />
          <h3 className="text-base font-bold text-slate-900">
            No creators in your comparison list yet
          </h3>
          <p className="mx-auto max-w-md text-sm text-slate-500">
            Click any creator chip above or press &ldquo;Compare&rdquo; on any audit report to
            evaluate multiple influencers side-by-side.
          </p>
        </div>
      ) : (
        <>
          {/* Winner Callouts */}
          {reports.length >= 2 && bestAuth && lowestFake && highestER ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 flex items-center gap-3">
                <Award className="h-7 w-7 text-indigo-600 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    Top Authenticity Score
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    @{bestAuth.profile.username} ({bestAuth.summary.authenticityScore}/100 ·{" "}
                    {bestAuth.summary.grade})
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                <Award className="h-7 w-7 text-emerald-600 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Cleanest Audience (Lowest Bots)
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    @{lowestFake.profile.username} ({lowestFake.summary.fakeFollowerPct}% fake)
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-center gap-3">
                <Award className="h-7 w-7 text-amber-600 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    Highest Median Engagement
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    @{highestER.profile.username} ({highestER.engagement.medianEngagementRate}%)
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Grouped Bar Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Authenticity, Real Audience &amp; Fake Followers Comparison
            </h3>
            <CompareBarChart reports={reports} />
          </div>

          {/* Responsive Comparison Matrix (responsive-table guide) */}
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={`${uid}-compare-caption`}
            className="table-wrapper !max-h-none"
          >
            <table className="responsive-data-table">
              <caption id={`${uid}-compare-caption`} className="visually-hidden">
                Side-by-side Instagram creator audit metrics comparison
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="min-w-44">
                    Metric
                  </th>
                  {reports.map((r) => (
                    <th key={r.profile.username} scope="col" className="min-w-48 normal-case">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReport(r)}
                          className="flex items-center gap-2 text-left hover:text-indigo-700 cursor-pointer"
                        >
                          <AvatarBadge
                            username={r.profile.username}
                            fullName={r.profile.fullName}
                            avatarUrl={r.profile.avatarUrl}
                            avatarColor={r.profile.avatarColor}
                            size="sm"
                          />
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              @{r.profile.username}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500">
                              {r.tier.label}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(r.profile.username)}
                          aria-label={`Remove @${r.profile.username} from comparison`}
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr>
                  <th scope="row">Verdict &amp; Grade</th>
                  {reports.map((r) => {
                    const cls =
                      r.summary.verdict === "Safe"
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : r.summary.verdict === "Caution"
                          ? "bg-amber-50 text-amber-800 ring-amber-200"
                          : "bg-rose-50 text-rose-700 ring-rose-200";
                    return (
                      <td key={r.profile.username}>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${cls}`}
                        >
                          {r.summary.verdict} · {r.summary.grade} ({r.summary.authenticityScore})
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row">Total Followers</th>
                  {reports.map((r) => (
                    <td key={r.profile.username} className="font-semibold text-slate-900">
                      {formatCompactNumber(r.profile.followersCount)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Fake Followers %</th>
                  {reports.map((r) => {
                    const isBest =
                      lowestFake?.profile.username === r.profile.username &&
                      reports.length > 1;
                    return (
                      <td
                        key={r.profile.username}
                        className={`font-bold ${
                          r.summary.fakeFollowerPct >= 40
                            ? "text-rose-600"
                            : isBest
                              ? "text-emerald-700 bg-emerald-50/40"
                              : "text-slate-900"
                        }`}
                      >
                        {r.summary.fakeFollowerPct}%
                        <span className="ml-1.5 text-xs font-normal text-slate-500">
                          (~{formatCompactNumber(r.summary.estimatedFakeCount)})
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row">Real Reachable Audience</th>
                  {reports.map((r) => (
                    <td key={r.profile.username} className="font-semibold text-slate-900">
                      {r.summary.realAudiencePct}%{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({formatCompactNumber(r.summary.estimatedReachableCount)})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Mass Followers %</th>
                  {reports.map((r) => (
                    <td key={r.profile.username}>
                      {r.audienceBreakdown.massFollowersPct}%
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Median Engagement Rate</th>
                  {reports.map((r) => {
                    const isBest =
                      highestER?.profile.username === r.profile.username &&
                      reports.length > 1;
                    return (
                      <td
                        key={r.profile.username}
                        className={`font-bold ${
                          isBest
                            ? "text-indigo-700 bg-indigo-50/40"
                            : "text-slate-900"
                        }`}
                      >
                        {r.engagement.medianEngagementRate}%
                        <span className="ml-1.5 text-xs font-normal text-slate-500">
                          (mean {r.engagement.meanEngagementRate}%)
                        </span>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row">Median Likes / Post</th>
                  {reports.map((r) => (
                    <td key={r.profile.username}>
                      {formatCompactNumber(r.engagement.medianLikes)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Median Comments / Post</th>
                  {reports.map((r) => (
                    <td key={r.profile.username}>
                      {formatCompactNumber(r.engagement.medianComments)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Like-to-Comment Ratio</th>
                  {reports.map((r) => (
                    <td key={r.profile.username}>
                      {r.engagement.likeToCommentRatio}:1
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Engagement Variance (CV)</th>
                  {reports.map((r) => (
                    <td key={r.profile.username}>
                      {r.engagement.engagementConsistencyCV}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Est. Organic Reach / Post</th>
                  {reports.map((r) => (
                    <td key={r.profile.username} className="font-semibold text-slate-900">
                      ~{formatCompactNumber(r.campaignEstimate.estimatedOrganicReach)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Est. Fair Post Value</th>
                  {reports.map((r) => (
                    <td key={r.profile.username} className="font-semibold text-slate-900">
                      {formatCurrency(r.campaignEstimate.fairPostValueUsd[0])} –{" "}
                      {formatCurrency(r.campaignEstimate.fairPostValueUsd[1])}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
