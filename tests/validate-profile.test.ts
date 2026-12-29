import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateClientSamples,
  validateManualProfile,
} from "../src/lib/analytics/validate-profile.ts";

function validProfile() {
  return {
    username: "test.user",
    fullName: "Test User",
    bio: "Demo profile",
    isVerified: false,
    followersCount: 1000,
    followingCount: 120,
    postsCount: 3,
    posts: [
      {
        id: "manual-1",
        type: "image",
        likesCount: 80,
        commentsCount: 4,
        timestamp: "2026-12-20T00:00:00.000Z",
        caption: "Audited image #1",
      },
    ],
    followerSample: [
      {
        username: "priya.travels",
        hasProfilePic: true,
        followersCount: 640,
        followingCount: 480,
        postsCount: 74,
      },
    ],
    commentSample: [{ id: "mc-0", username: "rahul", text: "Great post" }],
    dataSource: "manual",
    fetchedAt: "2026-12-29T00:00:00.000Z",
  };
}

test("a valid manual profile passes unchanged", () => {
  const profile = validProfile();
  const before = structuredClone(profile);
  assert.deepEqual(validateManualProfile(profile), { ok: true });
  assert.deepEqual(profile, before);
});

test("a null post entry is rejected instead of crashing the audit", () => {
  const profile = { ...validProfile(), posts: [null] };
  const result = validateManualProfile(profile);
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /posts\[0\]/);
});

test("missing following and posts counts are rejected, not NaN", () => {
  const { followingCount, postsCount, ...profile } = validProfile();
  void followingCount;
  void postsCount;
  const result = validateManualProfile(profile);
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /followingCount/);
});

test("non-numeric and negative counts are rejected", () => {
  assert.equal(
    validateManualProfile({ ...validProfile(), followersCount: "1000" }).ok,
    false
  );
  assert.equal(
    validateManualProfile({ ...validProfile(), postsCount: -1 }).ok,
    false
  );
  assert.equal(
    validateManualProfile({ ...validProfile(), followingCount: NaN }).ok,
    false
  );
});

test("a non-string username is rejected", () => {
  assert.equal(validateManualProfile({ ...validProfile(), username: 123 }).ok, false);
  assert.equal(validateManualProfile(null).ok, false);
  assert.equal(validateManualProfile("test.user").ok, false);
});

test("post entries need numeric like and comment counts", () => {
  const profile = validProfile();
  profile.posts = [{ ...profile.posts[0], likesCount: "80" as never }];
  assert.equal(validateManualProfile(profile).ok, false);
});

test("hidden-likes posts with a negative like count still pass", () => {
  const profile = validProfile();
  profile.posts = [{ ...profile.posts[0], likesCount: -1, likesHidden: true } as never];
  assert.deepEqual(validateManualProfile(profile), { ok: true });
});

test("malformed follower and comment samples are rejected", () => {
  assert.equal(
    validateManualProfile({ ...validProfile(), followerSample: [null] }).ok,
    false
  );
  assert.equal(
    validateManualProfile({
      ...validProfile(),
      followerSample: [{ username: "x", hasProfilePic: "yes" }],
    }).ok,
    false
  );
  assert.equal(
    validateManualProfile({
      ...validProfile(),
      commentSample: [{ username: "x" }],
    }).ok,
    false
  );
  assert.equal(
    validateManualProfile({ ...validProfile(), posts: "not-an-array" }).ok,
    false
  );
});

test("lookup-mode client samples are validated on their own", () => {
  assert.deepEqual(validateClientSamples({}), { ok: true });
  assert.deepEqual(
    validateClientSamples({ followerSample: validProfile().followerSample }),
    { ok: true }
  );
  assert.equal(
    validateClientSamples({ commentSample: [{ username: "x", text: 42 }] }).ok,
    false
  );
  assert.equal(validateClientSamples({ followerSample: "nope" }).ok, false);
});

test("extra fields on entries are allowed", () => {
  // Lookup mode re-sends classified followers, which carry bucket/reasons.
  const result = validateClientSamples({
    followerSample: [
      {
        ...validProfile().followerSample[0],
        bucket: "real",
        botRiskScore: 0,
        reasons: [],
      },
    ],
  });
  assert.deepEqual(result, { ok: true });
});
