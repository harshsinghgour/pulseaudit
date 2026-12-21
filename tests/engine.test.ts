import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyFollower, runInstagramAudit } from "../src/lib/analytics/engine.ts";
import type {
  FollowerAccount,
  InstagramPost,
  InstagramProfileInput,
} from "../src/lib/analytics/types.ts";

function follower(overrides: Partial<FollowerAccount>): FollowerAccount {
  return {
    username: "priya.travels",
    fullName: "Priya Nair",
    hasProfilePic: true,
    bio: "Travel photographer, Jaipur",
    followersCount: 640,
    followingCount: 480,
    postsCount: 74,
    ...overrides,
  };
}

test("classifyFollower buckets a complete balanced account as real", () => {
  const result = classifyFollower(follower({}));
  assert.equal(result.bucket, "real");
  assert.equal(result.botRiskScore, 0);
});

test("classifyFollower flags an avatar-less follow-farm account as a bot", () => {
  const result = classifyFollower(
    follower({
      username: "rahul_98231",
      fullName: undefined,
      bio: undefined,
      hasProfilePic: false,
      followersCount: 12,
      followingCount: 2400,
      postsCount: 0,
    })
  );
  assert.equal(result.bucket, "suspicious_bot");
  assert.ok(result.botRiskScore >= 50);
  assert.ok(result.reasons.some((r) => r.includes("profile avatar")));
  assert.ok(result.reasons.some((r) => r.includes("Zero published posts")));
});

test("classifyFollower buckets heavy following as mass_follower, not bot", () => {
  const result = classifyFollower(
    follower({ followersCount: 900, followingCount: 2100, postsCount: 40 })
  );
  assert.equal(result.bucket, "mass_follower");
  assert.ok(result.botRiskScore < 50);
});

test("classifyFollower buckets verified and large creators as influencer", () => {
  assert.equal(
    classifyFollower(follower({ isVerified: true, followersCount: 50_000 })).bucket,
    "influencer"
  );
  assert.equal(
    classifyFollower(
      follower({ followersCount: 5_000, followingCount: 300, postsCount: 100 })
    ).bucket,
    "influencer"
  );
});

test("classifyFollower adds risk for spam keywords in the bio", () => {
  const result = classifyFollower(
    follower({ bio: "DM for promo - buy followers fast", followersCount: 200, postsCount: 10 })
  );
  assert.equal(result.bucket, "real");
  assert.ok(result.botRiskScore >= 28);
  assert.ok(result.reasons.some((r) => r.includes("Spam")));
});

test("classifyFollower discounts risk for verified accounts", () => {
  const unverified = classifyFollower(
    follower({ hasProfilePic: false, postsCount: 0, bio: "", fullName: "" })
  );
  const verified = classifyFollower(
    follower({
      hasProfilePic: false,
      postsCount: 0,
      bio: "",
      fullName: "",
      isVerified: true,
    })
  );
  assert.ok(verified.botRiskScore < unverified.botRiskScore);
});

function post(overrides: Partial<InstagramPost>): InstagramPost {
  return {
    id: "p1",
    type: "image",
    likesCount: 300,
    commentsCount: 24,
    timestamp: "2026-12-01T10:00:00Z",
    caption: "Morning at the fort",
    ...overrides,
  };
}

function profile(overrides: Partial<InstagramProfileInput>): InstagramProfileInput {
  return {
    username: "@Priya.Travels",
    fullName: "Priya Nair",
    bio: "Travel photographer - collabs: priya@example.com",
    isVerified: false,
    followersCount: 5_000,
    followingCount: 400,
    postsCount: 120,
    posts: [],
    dataSource: "demo",
    fetchedAt: "2026-12-21T10:00:00Z",
    ...overrides,
  };
}

const healthyPosts: InstagramPost[] = [
  post({ id: "p1", likesCount: 260, commentsCount: 18, timestamp: "2026-11-02T10:00:00Z" }),
  post({ id: "p2", likesCount: 340, commentsCount: 30, timestamp: "2026-11-09T10:00:00Z" }),
  post({ id: "p3", likesCount: 290, commentsCount: 22, timestamp: "2026-11-16T10:00:00Z" }),
  post({ id: "p4", likesCount: 410, commentsCount: 35, timestamp: "2026-11-23T10:00:00Z" }),
  post({ id: "p5", likesCount: 275, commentsCount: 20, timestamp: "2026-11-30T10:00:00Z" }),
  post({ id: "p6", likesCount: 320, commentsCount: 27, timestamp: "2026-12-07T10:00:00Z" }),
  post({ id: "p7", likesCount: 300, commentsCount: 24, timestamp: "2026-12-14T10:00:00Z" }),
  post({ id: "p8", likesCount: 365, commentsCount: 31, timestamp: "2026-12-20T10:00:00Z" }),
];

test("runInstagramAudit rates a healthy nano creator as Safe", () => {
  const report = runInstagramAudit(profile({ posts: healthyPosts }));
  assert.equal(report.profile.username, "priya.travels");
  assert.equal(report.tier.id, "nano");
  assert.equal(report.auditMode, "statistical_estimate");
  assert.equal(report.summary.verdict, "Safe");
  assert.ok(report.summary.authenticityScore >= 70);
  assert.ok(report.summary.fakeFollowerPct < 25);
  assert.ok(report.engagement.medianEngagementRate > 5);
  assert.equal(report.engagement.postsAnalyzed, 8);
});

test("runInstagramAudit extracts the business email from the bio", () => {
  const report = runInstagramAudit(profile({ posts: healthyPosts }));
  assert.equal(report.profile.businessEmail, "priya@example.com");
});

test("runInstagramAudit flags a bot-inflated account as High Risk", () => {
  const uniformPosts = Array.from({ length: 8 }, (_, i) =>
    post({
      id: `b${i}`,
      likesCount: 118 + (i % 3),
      commentsCount: 0,
      timestamp: `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
    })
  );
  const report = runInstagramAudit(
    profile({
      username: "growth.hacks.daily",
      followersCount: 100_000,
      followingCount: 6_000,
      postsCount: 8,
      posts: uniformPosts,
    })
  );
  assert.equal(report.summary.verdict, "High Risk");
  assert.ok(report.summary.fakeFollowerPct >= 40);
  assert.ok(report.summary.authenticityScore < 50);
  assert.ok(report.signals.some((s) => s.id === "er-vs-tier" && s.status === "fail"));
});

test("runInstagramAudit uses the follower sample when one is provided", () => {
  const sample: FollowerAccount[] = [
    ...Array.from({ length: 16 }, (_, i) =>
      follower({ username: `real.person.${i}`, followersCount: 300 + i * 10 })
    ),
    ...Array.from({ length: 4 }, (_, i) =>
      follower({
        username: `bot_${10000 + i}`,
        fullName: undefined,
        bio: undefined,
        hasProfilePic: false,
        followersCount: 5,
        followingCount: 2500,
        postsCount: 0,
      })
    ),
  ];
  const report = runInstagramAudit(profile({ posts: healthyPosts, followerSample: sample }));
  assert.equal(report.auditMode, "follower_sample");
  assert.equal(report.audienceBreakdown.sampleSize, 20);
  assert.equal(report.audienceBreakdown.suspiciousBotsPct, 20);
  const total =
    report.audienceBreakdown.realPeoplePct +
    report.audienceBreakdown.influencersPct +
    report.audienceBreakdown.massFollowersPct +
    report.audienceBreakdown.suspiciousBotsPct;
  assert.ok(Math.abs(total - 100) < 0.5);
});

test("runInstagramAudit classifies organic, generic and spam comments", () => {
  const comments = [
    { id: "c1", username: "a", text: "Which lens did you use for this shot?" },
    { id: "c2", username: "b", text: "We visited last winter, the light was unreal" },
    { id: "c3", username: "c", text: "Saving this for our Jaipur trip in January" },
    { id: "c4", username: "d", text: "The colours here remind me of Hawa Mahal" },
    { id: "c5", username: "e", text: "How early did you reach to avoid the crowd?" },
    { id: "c6", username: "f", text: "Print-worthy frame, honestly great work" },
    { id: "c7", username: "g", text: "Nice!!" },
    { id: "c8", username: "h", text: "🔥🔥🔥" },
    { id: "c9", username: "i", text: "DM me to promote it" },
    { id: "c10", username: "j", text: "check my bio for free followers" },
  ];
  const report = runInstagramAudit(profile({ posts: healthyPosts, commentSample: comments }));
  assert.ok(report.commentAudit);
  assert.equal(report.commentAudit.totalAnalyzed, 10);
  assert.equal(report.commentAudit.organicPct, 60);
  assert.equal(report.commentAudit.genericPodPct, 20);
  assert.equal(report.commentAudit.spamBotPct, 20);
});

test("runInstagramAudit handles hidden like counts without crashing", () => {
  const hidden = healthyPosts.map((p) => ({ ...p, likesHidden: true, likesCount: -1 }));
  const report = runInstagramAudit(profile({ posts: hidden }));
  assert.equal(report.engagement.hiddenLikesPostCount, healthyPosts.length);
  assert.ok(report.posts.every((p) => p.likesCount === 0));
  const erSignal = report.signals.find((s) => s.id === "er-vs-tier");
  assert.equal(erSignal?.status, "warn");
});

test("runInstagramAudit detects sponsored posts from captions", () => {
  const posts = [
    ...healthyPosts.slice(0, 6),
    post({ id: "ad1", caption: "My morning routine #ad", likesCount: 280, commentsCount: 15 }),
    post({ id: "ad2", caption: "Paid partnership with a skincare brand", likesCount: 265, commentsCount: 12 }),
  ];
  const report = runInstagramAudit(profile({ posts }));
  assert.equal(report.engagement.paidVsOrganic.sponsoredCount, 2);
  assert.equal(report.engagement.sponsoredPostPct, 25);
  assert.ok(report.engagement.paidVsOrganic.organicMedianER !== null);
});
