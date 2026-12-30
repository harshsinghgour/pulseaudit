import type { AuditReport } from "./types";

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.00$/, "")}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(abs >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  return Math.round(value).toLocaleString("en-US");
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(ts));
}

// First path segments on instagram.com that are site sections, not usernames.
// A pasted post/reel/story link must not be read as the handle "p" or "reel".
const INSTAGRAM_RESERVED_PATHS = new Set([
  "p",
  "reel",
  "reels",
  "tv",
  "explore",
  "stories",
  "accounts",
  "direct",
  "notifications",
  "settings",
  "challenge",
]);

export function normalizeInstagramHandle(raw: string): string {
  let cleaned = raw.trim();
  // Support full Instagram profile URLs. The host is anchored at the start
  // so lookalike domains (fakeinstagram.com) do not match.
  const urlMatch = cleaned.match(
    /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([A-Za-z0-9._]+)/i
  );
  if (urlMatch?.[1]) {
    if (INSTAGRAM_RESERVED_PATHS.has(urlMatch[1].toLowerCase())) return "";
    cleaned = urlMatch[1];
  } else if (cleaned.includes("://") || cleaned.replace(/\/+$/, "").includes("/")) {
    // A URL or path that is not an instagram.com profile URL (including
    // lookalike domains) is not a handle - reject it instead of guessing.
    return "";
  }
  cleaned = cleaned.replace(/^@+/, "").split(/[/?#]/)[0].trim().toLowerCase();
  return cleaned;
}

export function reportsToCsv(reports: AuditReport[]): string {
  const headers = [
    "username",
    "full_name",
    "tier",
    "followers",
    "following",
    "posts",
    "authenticity_score",
    "grade",
    "verdict",
    "fake_follower_pct",
    "real_audience_pct",
    "mass_followers_pct",
    "median_er_pct",
    "mean_er_pct",
    "median_likes",
    "median_comments",
    "like_comment_ratio",
    "audit_mode",
    "data_source",
    "audited_at",
  ];

  const escape = (v: unknown) => {
    let s = String(v ?? "");
    // Guard against spreadsheet formula injection: usernames and full names
    // come from Instagram or imported files, so a value starting with =, +,
    // -, @, a tab or a carriage return (after optional leading spaces) could
    // be executed as a formula when the export is opened in Excel or Sheets.
    // A leading single quote forces the cell to be treated as plain text.
    // Numbers are left alone so negative metrics stay numeric.
    if (typeof v === "string" && /^[\t\r ]*[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const rows = reports.map((r) =>
    [
      r.profile.username,
      r.profile.fullName,
      r.tier.label,
      r.profile.followersCount,
      r.profile.followingCount,
      r.profile.postsCount,
      r.summary.authenticityScore,
      r.summary.grade,
      r.summary.verdict,
      r.summary.fakeFollowerPct,
      r.summary.realAudiencePct,
      r.audienceBreakdown.massFollowersPct,
      r.engagement.medianEngagementRate,
      r.engagement.meanEngagementRate,
      r.engagement.medianLikes,
      r.engagement.medianComments,
      r.engagement.likeToCommentRatio,
      r.auditMode,
      r.profile.dataSource,
      r.auditedAt,
    ]
      .map(escape)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}
