import type { FollowerTierId, TierBenchmark } from "./types";

export const TIER_BENCHMARKS: Record<FollowerTierId, TierBenchmark> = {
  nano: {
    id: "nano",
    label: "Nano Creator",
    rangeLabel: "1K – 10K",
    minFollowers: 0,
    maxFollowers: 10_000,
    expectedMedianER: { low: 3.0, mid: 5.1, high: 8.8 },
    expectedFakePct: { low: 6, typical: 12, high: 18 },
    expectedLikeCommentRatio: { low: 8, high: 90 },
    expectedReelReachPct: { low: 18, mid: 45 },
    avgCpmUsd: { low: 18, high: 35 },
  },
  micro: {
    id: "micro",
    label: "Micro Creator",
    rangeLabel: "10K – 50K",
    minFollowers: 10_000,
    maxFollowers: 50_000,
    expectedMedianER: { low: 1.9, mid: 3.3, high: 5.8 },
    expectedFakePct: { low: 10, typical: 15, high: 22 },
    expectedLikeCommentRatio: { low: 12, high: 120 },
    expectedReelReachPct: { low: 12, mid: 32 },
    avgCpmUsd: { low: 15, high: 28 },
  },
  mid: {
    id: "mid",
    label: "Mid-Tier Creator",
    rangeLabel: "50K – 250K",
    minFollowers: 50_000,
    maxFollowers: 250_000,
    expectedMedianER: { low: 1.3, mid: 2.3, high: 4.1 },
    expectedFakePct: { low: 13, typical: 18, high: 25 },
    expectedLikeCommentRatio: { low: 16, high: 150 },
    expectedReelReachPct: { low: 9, mid: 24 },
    avgCpmUsd: { low: 12, high: 24 },
  },
  macro: {
    id: "macro",
    label: "Macro Creator",
    rangeLabel: "250K – 1M",
    minFollowers: 250_000,
    maxFollowers: 1_000_000,
    expectedMedianER: { low: 0.9, mid: 1.65, high: 3.0 },
    expectedFakePct: { low: 16, typical: 22, high: 30 },
    expectedLikeCommentRatio: { low: 20, high: 190 },
    expectedReelReachPct: { low: 7, mid: 18 },
    avgCpmUsd: { low: 10, high: 20 },
  },
  mega: {
    id: "mega",
    label: "Mega / Celebrity",
    rangeLabel: "1M+",
    minFollowers: 1_000_000,
    maxFollowers: null,
    expectedMedianER: { low: 0.65, mid: 1.25, high: 2.4 },
    expectedFakePct: { low: 20, typical: 26, high: 35 },
    expectedLikeCommentRatio: { low: 25, high: 240 },
    expectedReelReachPct: { low: 5, mid: 14 },
    avgCpmUsd: { low: 8, high: 16 },
  },
};

export function getTierForFollowers(followersCount: number): TierBenchmark {
  if (followersCount < 10_000) return TIER_BENCHMARKS.nano;
  if (followersCount < 50_000) return TIER_BENCHMARKS.micro;
  if (followersCount < 250_000) return TIER_BENCHMARKS.mid;
  if (followersCount < 1_000_000) return TIER_BENCHMARKS.macro;
  return TIER_BENCHMARKS.mega;
}
