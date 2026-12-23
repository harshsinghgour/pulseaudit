import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_PROFILES_BY_HANDLE,
  DEMO_PROFILE_SUMMARIES,
} from "../src/lib/analytics/demo-profiles.ts";
import { runInstagramAudit } from "../src/lib/analytics/engine.ts";

const profiles = [...DEMO_PROFILES_BY_HANDLE.values()];

test("demo set covers six profiles across every follower tier", () => {
  assert.equal(profiles.length, 6);
  const tiers = new Set(profiles.map((p) => runInstagramAudit(p).tier.id));
  assert.deepEqual(
    [...tiers].sort(),
    ["macro", "mega", "micro", "mid", "nano"],
  );
});

test("summaries stay in sync with the profiles they describe", () => {
  assert.equal(DEMO_PROFILE_SUMMARIES.length, profiles.length);
  for (const summary of DEMO_PROFILE_SUMMARIES) {
    const profile = DEMO_PROFILES_BY_HANDLE.get(summary.username);
    assert.ok(profile, `summary for unknown handle ${summary.username}`);
    assert.equal(summary.followersCount, profile.followersCount);
    assert.equal(summary.isVerified, profile.isVerified);
    assert.ok(summary.hint.length > 0);
  }
});

test("every demo profile is structurally sound for the audit engine", () => {
  for (const profile of profiles) {
    assert.equal(profile.dataSource, "demo", profile.username);
    assert.ok(profile.followersCount > 0, profile.username);
    assert.ok(profile.posts.length >= 10, profile.username);

    // Post ids are unique, timestamps parse, newest first.
    const postIds = profile.posts.map((post) => post.id);
    assert.equal(new Set(postIds).size, postIds.length, profile.username);
    for (let i = 0; i < profile.posts.length; i++) {
      const post = profile.posts[i];
      assert.ok(!Number.isNaN(Date.parse(post.timestamp)), post.id);
      assert.ok(post.likesCount >= 0 && post.commentsCount >= 0, post.id);
      if (i > 0) {
        assert.ok(
          profile.posts[i - 1].timestamp >= post.timestamp,
          `${profile.username} posts out of order at ${post.id}`,
        );
      }
    }

    // A full 40-account follower sample with no duplicate usernames,
    // so audience percentages are computed on distinct accounts.
    assert.equal(profile.followerSample?.length, 40, profile.username);
    const followerNames = profile.followerSample!.map((f) => f.username);
    assert.equal(
      new Set(followerNames).size,
      followerNames.length,
      profile.username,
    );

    const commentIds = profile.commentSample!.map((c) => c.id);
    assert.equal(new Set(commentIds).size, commentIds.length, profile.username);
  }
});

test("demo data stays fictional: example.com links and emails only", () => {
  for (const profile of profiles) {
    if (profile.externalUrl) {
      assert.ok(
        profile.externalUrl.startsWith("https://example.com/"),
        `${profile.username} externalUrl ${profile.externalUrl}`,
      );
    }
    for (const email of profile.bio.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []) {
      assert.ok(email.endsWith("@example.com"), `${profile.username} ${email}`);
    }
  }
});

test("demo verdicts tell the intended story", () => {
  const verdictOf = (handle: string) =>
    runInstagramAudit(DEMO_PROFILES_BY_HANDLE.get(handle)!).summary;

  // Healthy creators audit Safe, the bot-heavy page is High Risk,
  // and the engagement-pod example lands in between.
  assert.equal(verdictOf("maya.minimal").verdict, "Safe");
  assert.equal(verdictOf("arjun.techbuilds").verdict, "Safe");
  assert.equal(verdictOf("chef.nina.bakes").verdict, "Safe");
  assert.equal(verdictOf("elena.worldtour").verdict, "Safe");
  assert.equal(verdictOf("luxestyle.daily").verdict, "High Risk");
  assert.equal(verdictOf("fitwithrohan").verdict, "Caution");

  // The bot example must also score far below every healthy profile.
  const botScore = verdictOf("luxestyle.daily").authenticityScore;
  for (const handle of ["maya.minimal", "arjun.techbuilds", "chef.nina.bakes"]) {
    assert.ok(
      verdictOf(handle).authenticityScore > botScore + 50,
      `${handle} should outscore luxestyle.daily by a wide margin`,
    );
  }
});
