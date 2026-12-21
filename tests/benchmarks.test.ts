import { test } from "node:test";
import assert from "node:assert/strict";
import { getTierForFollowers, TIER_BENCHMARKS } from "../src/lib/analytics/benchmarks.ts";

test("getTierForFollowers maps follower counts to the right tier", () => {
  assert.equal(getTierForFollowers(0).id, "nano");
  assert.equal(getTierForFollowers(9_999).id, "nano");
  assert.equal(getTierForFollowers(10_000).id, "micro");
  assert.equal(getTierForFollowers(49_999).id, "micro");
  assert.equal(getTierForFollowers(50_000).id, "mid");
  assert.equal(getTierForFollowers(250_000).id, "macro");
  assert.equal(getTierForFollowers(1_000_000).id, "mega");
  assert.equal(getTierForFollowers(290_000_000).id, "mega");
});

test("tier benchmarks stay internally consistent", () => {
  for (const tier of Object.values(TIER_BENCHMARKS)) {
    assert.ok(tier.expectedMedianER.low < tier.expectedMedianER.mid);
    assert.ok(tier.expectedMedianER.mid < tier.expectedMedianER.high);
    assert.ok(tier.expectedFakePct.low < tier.expectedFakePct.typical);
    assert.ok(tier.expectedFakePct.typical < tier.expectedFakePct.high);
    assert.ok(tier.avgCpmUsd.low < tier.avgCpmUsd.high);
  }
});

test("expected engagement falls as follower tiers grow", () => {
  const mids = [
    TIER_BENCHMARKS.nano.expectedMedianER.mid,
    TIER_BENCHMARKS.micro.expectedMedianER.mid,
    TIER_BENCHMARKS.mid.expectedMedianER.mid,
    TIER_BENCHMARKS.macro.expectedMedianER.mid,
    TIER_BENCHMARKS.mega.expectedMedianER.mid,
  ];
  for (let i = 1; i < mids.length; i++) {
    assert.ok(mids[i] < mids[i - 1]);
  }
});
