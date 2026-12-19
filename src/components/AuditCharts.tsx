"use client";

import { memo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactNumber, formatShortDate } from "@/lib/analytics/format";
import type { AuditReport } from "@/lib/analytics/types";

const BUCKET_COLORS = {
  real: "#10B981",
  influencer: "#6366F1",
  mass: "#F59E0B",
  bots: "#F43F5E",
};

export const AudienceQualityChart = memo(function AudienceQualityChart({
  report,
}: {
  report: AuditReport;
}) {
  const { audienceBreakdown, summary } = report;
  const data = [
    {
      name: "Real People",
      value: audienceBreakdown.realPeoplePct,
      color: BUCKET_COLORS.real,
      desc: "Genuine active human accounts",
    },
    {
      name: "Influencers",
      value: audienceBreakdown.influencersPct,
      color: BUCKET_COLORS.influencer,
      desc: "Creators with 1K+ followers or verified",
    },
    {
      name: "Mass Followers",
      value: audienceBreakdown.massFollowersPct,
      color: BUCKET_COLORS.mass,
      desc: "Real people following 1,500+ accounts (tracked separately)",
    },
    {
      name: "Suspicious & Bots",
      value: audienceBreakdown.suspiciousBotsPct,
      color: BUCKET_COLORS.bots,
      desc: "Counts toward Fake Follower Rate",
    },
  ];

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="relative h-52 w-52 shrink-0 mx-auto sm:mx-0">
        <ResponsiveContainer width="100%" height={208} minWidth={0}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={86}
              paddingAngle={2}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [`${value}%`, "Share"]}
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {summary.realAudiencePct}%
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Reachable
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-3">
        {data.map((item) => (
          <div key={item.name} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-slate-800 truncate">
                  {item.name}
                </span>
              </div>
              <span className="font-bold text-slate-900 tabular-nums">
                {item.value}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, item.value)}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
            <p className="text-xs text-slate-500">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
});

export const RecentPostsChart = memo(function RecentPostsChart({
  report,
}: {
  report: AuditReport;
}) {
  if (report.posts.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">
        No recent posts included in this audit.
      </div>
    );
  }

  // Chronological oldest -> newest for clean trend reading
  const chartData = [...report.posts]
    .reverse()
    .map((p, idx) => ({
      label: formatShortDate(p.timestamp) || `Post ${idx + 1}`,
      likes: p.likesCount,
      comments: p.commentsCount,
      er: p.engagementRate,
      isOutlier: p.isViralOutlier,
    }));

  return (
    <div className="h-64 w-full min-w-0">
      <ResponsiveContainer width="100%" height={256} minWidth={0}>
        <ComposedChart
          data={chartData}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={{ stroke: "#e2e8f0" }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tickFormatter={(v) => formatCompactNumber(Number(v))}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: "#4f46e5" }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            formatter={(value, name) => {
              if (name === "Engagement Rate") return [`${value}%`, name];
              return [Number(value).toLocaleString(), name];
            }}
            contentStyle={{
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <ReferenceLine
            yAxisId="left"
            y={report.engagement.medianLikes}
            stroke="#059669"
            strokeWidth={1.75}
            strokeDasharray="4 4"
          />
          <Bar
            yAxisId="left"
            dataKey="likes"
            name="Likes"
            fill="#6366F1"
            radius={[6, 6, 0, 0]}
            maxBarSize={34}
            isAnimationActive={false}
          >
            {chartData.map((entry, idx) => (
              <Cell
                key={`bar-${idx}`}
                fill={entry.isOutlier ? "#F59E0B" : "#6366F1"}
              />
            ))}
          </Bar>
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="er"
            name="Engagement Rate"
            stroke="#E11D48"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: "#E11D48" }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
});

export const CompareBarChart = memo(function CompareBarChart({
  reports,
}: {
  reports: AuditReport[];
}) {
  const data = reports.map((r) => ({
    handle: `@${r.profile.username}`,
    "Authenticity Score": r.summary.authenticityScore,
    "Real Audience %": r.summary.realAudiencePct,
    "Fake Followers %": r.summary.fakeFollowerPct,
  }));

  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height={288} minWidth={0}>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="handle"
            tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }}
            axisLine={{ stroke: "#e2e8f0" }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v) => `${v}`}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={{
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="Authenticity Score"
            fill="#4F46E5"
            radius={[6, 6, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Real Audience %"
            fill="#10B981"
            radius={[6, 6, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Fake Followers %"
            fill="#F43F5E"
            radius={[6, 6, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
