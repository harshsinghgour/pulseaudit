import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatCompactNumber,
  formatCurrency,
  formatShortDate,
  normalizeInstagramHandle,
  reportsToCsv,
} from "../src/lib/analytics/format.ts";
import type { AuditReport } from "../src/lib/analytics/types.ts";

test("formatCompactNumber renders small numbers as-is", () => {
  assert.equal(formatCompactNumber(0), "0");
  assert.equal(formatCompactNumber(999), "999");
  assert.equal(formatCompactNumber(42.6), "43");
});

test("formatCompactNumber uses K and M suffixes", () => {
  assert.equal(formatCompactNumber(1_000), "1K");
  assert.equal(formatCompactNumber(1_500), "1.5K");
  assert.equal(formatCompactNumber(100_000), "100K");
  assert.equal(formatCompactNumber(1_000_000), "1M");
  assert.equal(formatCompactNumber(2_540_000), "2.54M");
  assert.equal(formatCompactNumber(12_500_000), "12.5M");
});

test("formatCompactNumber promotes values that round up to the next unit", () => {
  assert.equal(formatCompactNumber(999_499), "999K");
  assert.equal(formatCompactNumber(999_500), "1M");
  assert.equal(formatCompactNumber(999_999), "1M");
  assert.equal(formatCompactNumber(-999_999), "-1M");
  assert.equal(formatCompactNumber(999_999_999), "1B");
  assert.equal(formatCompactNumber(1_500_000_000), "1.5B");
});

test("formatCompactNumber drops trailing zeros in the M range", () => {
  assert.equal(formatCompactNumber(1_500_000), "1.5M");
  assert.equal(formatCompactNumber(12_000_000), "12M");
  assert.equal(formatCompactNumber(100_000), "100K");
});

test("formatCompactNumber handles negatives and non-finite values", () => {
  assert.equal(formatCompactNumber(-2_500), "-2.5K");
  assert.equal(formatCompactNumber(Number.NaN), "0");
  assert.equal(formatCompactNumber(Number.POSITIVE_INFINITY), "0");
});

test("formatCurrency rounds to whole dollars with grouping", () => {
  assert.equal(formatCurrency(0), "$0");
  assert.equal(formatCurrency(1_234.6), "$1,235");
  assert.equal(formatCurrency(-50), "-$50");
});

test("formatCurrency falls back to $0 for non-finite values and -0", () => {
  assert.equal(formatCurrency(Number.NaN), "$0");
  assert.equal(formatCurrency(Number.POSITIVE_INFINITY), "$0");
  assert.equal(formatCurrency(Number.NEGATIVE_INFINITY), "$0");
  assert.equal(formatCurrency(-0), "$0");
});

test("formatShortDate formats ISO dates and passes through invalid input", () => {
  assert.equal(formatShortDate("2026-12-19T10:00:00Z"), "Dec 19");
  assert.equal(formatShortDate("not-a-date"), "not-a-date");
});

test("formatShortDate treats date-only values as calendar dates", () => {
  // Date-only strings must render as that exact day in every timezone;
  // parsing them as UTC midnight and formatting locally shows the
  // previous day west of UTC.
  assert.equal(formatShortDate("2026-12-19"), "Dec 19");
  assert.equal(formatShortDate("2027-01-01"), "Jan 1");
  assert.equal(formatShortDate("2024-02-29"), "Feb 29");
});

test("formatShortDate passes through impossible calendar dates", () => {
  // Date.parse silently rolls these over to a different day (2026-02-30
  // becomes Mar 2); the raw input is more honest than a wrong date.
  assert.equal(formatShortDate("2026-02-30"), "2026-02-30");
  assert.equal(formatShortDate("2026-13-01"), "2026-13-01");
});

test("normalizeInstagramHandle strips @, casing and whitespace", () => {
  assert.equal(normalizeInstagramHandle("  @Priya.Travels "), "priya.travels");
  assert.equal(normalizeInstagramHandle("@@double_at"), "double_at");
  assert.equal(normalizeInstagramHandle("plain_handle"), "plain_handle");
});

test("normalizeInstagramHandle extracts the handle from profile URLs", () => {
  assert.equal(
    normalizeInstagramHandle("https://www.instagram.com/Priya.Travels/?hl=en"),
    "priya.travels"
  );
  assert.equal(normalizeInstagramHandle("instagram.com/foo.bar/"), "foo.bar");
  assert.equal(
    normalizeInstagramHandle("https://instagram.com/some_user#fragment"),
    "some_user"
  );
  assert.equal(
    normalizeInstagramHandle("https://m.instagram.com/Some_User/"),
    "some_user"
  );
});

test("normalizeInstagramHandle rejects post, reel and other non-profile URLs", () => {
  assert.equal(normalizeInstagramHandle("https://www.instagram.com/p/ABC123/"), "");
  assert.equal(normalizeInstagramHandle("https://www.instagram.com/reel/XYZ789/"), "");
  assert.equal(normalizeInstagramHandle("https://www.instagram.com/explore/"), "");
  assert.equal(
    normalizeInstagramHandle("https://www.instagram.com/stories/some_user/123/"),
    ""
  );
});

test("normalizeInstagramHandle rejects lookalike domains and other URLs", () => {
  assert.equal(normalizeInstagramHandle("https://fakeinstagram.com/some_user"), "");
  assert.equal(normalizeInstagramHandle("fakeinstagram.com/some_user"), "");
  assert.equal(normalizeInstagramHandle("https://example.com/some_user"), "");
});

test("reportsToCsv writes a header row and escapes commas and quotes", () => {
  const report = {
    profile: {
      username: "priya.travels",
      fullName: 'Priya "P" Nair, Jaipur',
      followersCount: 640,
      followingCount: 480,
      postsCount: 74,
      dataSource: "demo",
    },
    tier: { label: "Nano" },
    summary: {
      authenticityScore: 82,
      grade: "B",
      verdict: "Mostly real",
      fakeFollowerPct: 12,
      realAudiencePct: 88,
    },
    audienceBreakdown: { massFollowersPct: 9 },
    engagement: {
      medianEngagementRate: 4.2,
      meanEngagementRate: 4.8,
      medianLikes: 25,
      medianComments: 3,
      likeToCommentRatio: 8.3,
    },
    auditMode: "sample",
    auditedAt: "2026-12-19T10:00:00Z",
  } as unknown as AuditReport;

  const csv = reportsToCsv([report]);
  const [header, row] = csv.split("\n");
  assert.ok(header.startsWith("username,full_name,tier,followers,"));
  assert.ok(row.startsWith('priya.travels,"Priya ""P"" Nair, Jaipur",Nano,640,'));
  assert.ok(row.endsWith("sample,demo,2026-12-19T10:00:00Z"));
});

test("reportsToCsv with no reports returns only the header", () => {
  const csv = reportsToCsv([]);
  assert.equal(csv.split("\n").length, 1);
  assert.ok(csv.includes("authenticity_score"));
});

function reportWith(username: string, fullName: string): AuditReport {
  return {
    profile: {
      username,
      fullName,
      followersCount: 10,
      followingCount: 5,
      postsCount: 2,
      dataSource: "demo",
    },
    tier: { label: "Nano" },
    summary: {
      authenticityScore: 50,
      grade: "C",
      verdict: "Mixed",
      fakeFollowerPct: 20,
      realAudiencePct: 80,
    },
    audienceBreakdown: { massFollowersPct: 5 },
    engagement: {
      medianEngagementRate: -1.5,
      meanEngagementRate: 2,
      medianLikes: 3,
      medianComments: 1,
      likeToCommentRatio: 3,
    },
    auditMode: "sample",
    auditedAt: "2026-12-27T10:00:00Z",
  } as unknown as AuditReport;
}

test("reportsToCsv neutralizes spreadsheet formula injection in text cells", () => {
  for (const hostile of ["=2+5", "+2+5", "-2+5", "@SUM(A1:A9)", "  =HYPERLINK(\"https://example.com\")", "\t=2+5"]) {
    const row = reportsToCsv([reportWith(hostile, "Plain Name")]).split("\n")[1];
    assert.ok(row.startsWith("'") || row.startsWith("\"'"), hostile);
  }
  const row = reportsToCsv([reportWith("plain_user", "=cmd|' /C calc'!A0")]).split("\n")[1];
  assert.ok(row.startsWith("plain_user,'=cmd|"), row);
});

test("reportsToCsv keeps negative numbers numeric and quotes carriage returns", () => {
  const row = reportsToCsv([reportWith("plain_user", "Line\rBreak")]).split("\n")[1];
  assert.ok(row.includes('"Line\rBreak"'), row);
  assert.ok(row.includes(",-1.5,"), row);
  assert.ok(!row.includes("'-1.5"), row);
});
