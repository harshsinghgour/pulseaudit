"use client";

import { useId, useMemo, useState } from "react";
import {
  Clock,
  Download,
  ExternalLink,
  GitCompareArrows,
  Trash2,
} from "lucide-react";
import {
  formatCompactNumber,
  formatShortDate,
  reportsToCsv,
} from "@/lib/analytics/format";
import type { AuditReport } from "@/lib/analytics/types";
import { AvatarBadge } from "./AvatarBadge";

interface HistoryViewProps {
  history: AuditReport[];
  compareHandles: Set<string>;
  compareFull: boolean;
  onOpenReport: (report: AuditReport) => void;
  onToggleCompare: (report: AuditReport) => void;
  onDeleteItem: (username: string) => void;
  onClearAll: () => void;
}

type SortKey = "recent" | "fake_asc" | "er_desc" | "followers_desc";

export function HistoryView({
  history,
  compareHandles,
  compareFull,
  onOpenReport,
  onToggleCompare,
  onDeleteItem,
  onClearAll,
}: HistoryViewProps) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<
    "all" | "Safe" | "Caution" | "High Risk"
  >("all");
  const [sortBy, setSortBy] = useState<SortKey>("recent");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = history.filter((item) => {
      if (verdictFilter !== "all" && item.summary.verdict !== verdictFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.profile.username.toLowerCase().includes(q) ||
        item.profile.fullName.toLowerCase().includes(q) ||
        item.profile.category.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "fake_asc")
        return a.summary.fakeFollowerPct - b.summary.fakeFollowerPct;
      if (sortBy === "er_desc")
        return b.engagement.medianEngagementRate - a.engagement.medianEngagementRate;
      if (sortBy === "followers_desc")
        return b.profile.followersCount - a.profile.followersCount;
      return Date.parse(b.auditedAt) - Date.parse(a.auditedAt);
    });
  }, [history, query, verdictFilter, sortBy]);

  const handleExportAll = () => {
    const csv = reportsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pulseaudit-saved-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Saved audit history" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Saved Audit History
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Your saved Instagram creator audits are stored locally in this browser for instant
            re-opening, comparison, and CSV export.
          </p>
        </div>
        {history.length > 0 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export All CSV
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 min-h-10 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear History
            </button>
          </div>
        ) : null}
      </div>

      {history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2.5">
          <Clock className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900">No saved audits yet</h3>
          <p className="mx-auto max-w-md text-sm text-slate-500">
            Run an Instagram lookup or Manual/CSV audit — every completed report is
            automatically saved here so you can track creators and build shortlists.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by verdict">
              {(["all", "Safe", "Caution", "High Risk"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVerdictFilter(v)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    verdictFilter === v
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {v === "all" ? `All (${history.length})` : v}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div>
                <label htmlFor={`${uid}-hist-search`} className="visually-hidden">
                  Search saved creators
                </label>
                <input
                  id={`${uid}-hist-search`}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search @username or niche..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
              <div>
                <label htmlFor={`${uid}-hist-sort`} className="visually-hidden">
                  Sort saved creators
                </label>
                <select
                  id={`${uid}-hist-sort`}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="w-full sm:w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="recent">Sort: Most Recent</option>
                  <option value="fake_asc">Sort: Lowest Fake %</option>
                  <option value="er_desc">Sort: Highest Median ER</option>
                  <option value="followers_desc">Sort: Most Followers</option>
                </select>
              </div>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby={`${uid}-history-caption`}
            className="table-wrapper"
          >
            <table
              className="responsive-data-table stack-on-narrow"
              style={
                {
                  "--label-2": '"Followers"',
                  "--label-3": '"Fake %"',
                  "--label-4": '"Median ER"',
                  "--label-5": '"Verdict"',
                  "--label-6": '"Actions"',
                } as React.CSSProperties
              }
            >
              <caption id={`${uid}-history-caption`} className="visually-hidden">
                Saved Instagram audit history list
              </caption>
              <thead>
                <tr>
                  <th scope="col">Creator</th>
                  <th scope="col">Followers</th>
                  <th scope="col">Fake %</th>
                  <th scope="col">Median ER</th>
                  <th scope="col">Verdict &amp; Score</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {filtered.map((r) => {
                  const inCompare = compareHandles.has(
                    r.profile.username.toLowerCase()
                  );
                  const verdictCls =
                    r.summary.verdict === "Safe"
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : r.summary.verdict === "Caution"
                        ? "bg-amber-50 text-amber-800 ring-amber-200"
                        : "bg-rose-50 text-rose-700 ring-rose-200";

                  return (
                    <tr key={r.profile.username}>
                      <th scope="row" className="whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <AvatarBadge
                            username={r.profile.username}
                            fullName={r.profile.fullName}
                            avatarUrl={r.profile.avatarUrl}
                            avatarColor={r.profile.avatarColor}
                            size="sm"
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenReport(r)}
                              className="font-bold text-slate-900 hover:text-indigo-600 text-left cursor-pointer"
                            >
                              @{r.profile.username}
                            </button>
                            <div className="text-xs font-normal text-slate-500">
                              {r.tier.label} · {formatShortDate(r.auditedAt)}
                            </div>
                          </div>
                        </div>
                      </th>
                      <td className="font-semibold text-slate-900">
                        {formatCompactNumber(r.profile.followersCount)}
                      </td>
                      <td
                        className={`font-bold ${
                          r.summary.fakeFollowerPct >= 40
                            ? "text-rose-600"
                            : r.summary.fakeFollowerPct > 25
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {r.summary.fakeFollowerPct}%
                      </td>
                      <td className="font-semibold text-slate-900">
                        {r.engagement.medianEngagementRate}%
                      </td>
                      <td>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 whitespace-nowrap ${verdictCls}`}
                        >
                          {r.summary.verdict} · {r.summary.grade} (
                          {r.summary.authenticityScore})
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReport(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(r)}
                            disabled={!inCompare && compareFull}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                              inCompare
                                ? "bg-indigo-600 text-white"
                                : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
                            {inCompare ? "Added" : "Compare"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(r.profile.username)}
                            aria-label={`Delete @${r.profile.username} from saved history`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
