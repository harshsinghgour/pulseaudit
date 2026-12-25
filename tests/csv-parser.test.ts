import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseFollowerSampleText,
  SAMPLE_FOLLOWER_CSV,
} from "../src/lib/analytics/csv-parser.ts";

test("parses the bundled sample CSV", () => {
  const { followers, error } = parseFollowerSampleText(SAMPLE_FOLLOWER_CSV);
  assert.equal(error, undefined);
  assert.equal(followers.length, 12);
  assert.deepEqual(followers[0], {
    username: "priya.travels",
    fullName: "Priya Nair",
    hasProfilePic: true,
    bio: "Weekend coffee & street photography",
    followersCount: 640,
    followingCount: 480,
    postsCount: 74,
    isPrivate: false,
    isVerified: false,
  });
  const bot = followers.find((f) => f.username === "bot_7738291");
  assert.equal(bot?.hasProfilePic, false);
  assert.equal(bot?.postsCount, 0);
});

test("parses quoted CSV fields containing commas and escaped quotes", () => {
  const csv = [
    "username,full_name,bio,followers_count",
    'jane.doe,"Doe, Jane","She said ""hello"", twice","1,200"',
  ].join("\n");
  const { followers, error } = parseFollowerSampleText(csv);
  assert.equal(error, undefined);
  assert.equal(followers[0].fullName, "Doe, Jane");
  assert.equal(followers[0].bio, 'She said "hello", twice');
  assert.equal(followers[0].followersCount, 1200);
});

test("accepts common column aliases and strips a leading @", () => {
  const csv = ["handle,name,followers,following,media_count,private,verified", "@sam,Sam,10,20,3,yes,1"].join("\n");
  const { followers, error } = parseFollowerSampleText(csv);
  assert.equal(error, undefined);
  assert.equal(followers[0].username, "sam");
  assert.equal(followers[0].postsCount, 3);
  assert.equal(followers[0].isPrivate, true);
  assert.equal(followers[0].isVerified, true);
});

test("skips rows without a username", () => {
  const csv = ["username,followers_count", ",100", "real_user,50"].join("\n");
  const { followers } = parseFollowerSampleText(csv);
  assert.equal(followers.length, 1);
  assert.equal(followers[0].username, "real_user");
});

test("reports a clear error for empty input", () => {
  const { followers, error } = parseFollowerSampleText("   ");
  assert.equal(followers.length, 0);
  assert.match(error ?? "", /empty/i);
});

test("reports a clear error when the username column is missing", () => {
  const { followers, error } = parseFollowerSampleText("name,followers\nSam,10");
  assert.equal(followers.length, 0);
  assert.match(error ?? "", /username/);
});

test("reports a clear error for a header-only CSV", () => {
  const { followers, error } = parseFollowerSampleText("username,followers_count");
  assert.equal(followers.length, 0);
  assert.match(error ?? "", /header row/);
});

test("parses a JSON array with aliased keys", () => {
  const json = JSON.stringify([
    {
      handle: "@alex",
      full_name: "Alex Carter",
      has_profile_pic: false,
      followers_count: "2,850",
      following: 610,
      media_count: 132,
      is_verified: true,
    },
  ]);
  const { followers, error } = parseFollowerSampleText(json);
  assert.equal(error, undefined);
  assert.equal(followers[0].username, "alex");
  assert.equal(followers[0].hasProfilePic, false);
  assert.equal(followers[0].followersCount, 2850);
  assert.equal(followers[0].postsCount, 132);
  assert.equal(followers[0].isVerified, true);
});

test("parses a JSON object with a followers array", () => {
  const json = JSON.stringify({ followers: [{ username: "mia" }] });
  const { followers, error } = parseFollowerSampleText(json);
  assert.equal(error, undefined);
  assert.equal(followers[0].username, "mia");
  // Missing fields fall back to safe defaults.
  assert.equal(followers[0].hasProfilePic, true);
  assert.equal(followers[0].followersCount, 0);
});

test("JSON avatar detection: profile_pic_url implies a picture, missing field stays unknown", () => {
  const json = JSON.stringify([
    { username: "with_pic", profile_pic_url: "https://example.com/a.jpg" },
    { username: "unknown_pic" },
  ]);
  const { followers } = parseFollowerSampleText(json);
  assert.equal(followers[0].hasProfilePic, true);
  assert.equal(followers[1].hasProfilePic, true);
});

test("reports a clear error for invalid JSON", () => {
  const { followers, error } = parseFollowerSampleText("[{not json]");
  assert.equal(followers.length, 0);
  assert.match(error ?? "", /Invalid JSON/);
});

test("parses abbreviated counts like 1.2k and 3.4M from export tools", () => {
  const csv = [
    "username,followers_count,following_count,posts_count",
    "sam,1.2k,3.4M,12K+",
    "kim,950,2b,7",
  ].join("\n");
  const { followers, error } = parseFollowerSampleText(csv);
  assert.equal(error, undefined);
  assert.equal(followers[0].followersCount, 1200);
  assert.equal(followers[0].followingCount, 3400000);
  assert.equal(followers[0].postsCount, 12000);
  assert.equal(followers[1].followersCount, 950);
  assert.equal(followers[1].followingCount, 2000000000);
});

test("abbreviated counts also work in JSON imports", () => {
  const json = JSON.stringify([{ username: "alex", followers_count: "2.5k" }]);
  const { followers } = parseFollowerSampleText(json);
  assert.equal(followers[0].followersCount, 2500);
});

test("a blank avatar cell means unknown, not no profile picture", () => {
  const csv = ["username,has_profile_pic", "sam,", "kim,false"].join("\n");
  const { followers } = parseFollowerSampleText(csv);
  assert.equal(followers[0].hasProfilePic, true);
  assert.equal(followers[1].hasProfilePic, false);
});

test("JSON imports skip null and non-object entries instead of failing", () => {
  const json = JSON.stringify([{ username: "mia" }, null, "junk", 42]);
  const { followers, error } = parseFollowerSampleText(json);
  assert.equal(error, undefined);
  assert.equal(followers.length, 1);
  assert.equal(followers[0].username, "mia");
});

test("JSON with no follower objects reports a clear error", () => {
  const { followers, error } = parseFollowerSampleText("[null, 42]");
  assert.equal(followers.length, 0);
  assert.match(error ?? "", /array of follower objects/);
});
