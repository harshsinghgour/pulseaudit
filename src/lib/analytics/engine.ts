import { getTierForFollowers } from "./benchmarks.ts";
import type {
  AuditedPost,
  AuditReport,
  ClassifiedComment,
  ClassifiedFollower,
  CommentItem,
  DiagnosticSignal,
  FollowerAccount,
  FormatPerformance,
  InstagramProfileInput,
  PostMediaType,
} from "./types";

const SPAM_BIO_RE =
  /(dm\s*for\s*promo|buy\s*followers|follow4follow|f4f|l4l|crypto\s*signals|forex\s*trader|binary\s*options|click\s*link\s*below|make\s*\$\d+|free\s*followers|18\+\s*link|whatsapp\s*me\s*for\s*profit)/i;

const GENERIC_COMMENT_RE =
  /^(nice|cool|great|awesome|amazing|wow|love\s*(this|it)!*|beautiful|fire|lit|dope|super|good|fantastic|stunning|perfect|epic|so\s*good|loved\s*it|best|goals|wow+)[!.\s]*$/i;

const SPAM_COMMENT_RE =
  /(dm\s*(us|me)|send\s*pic\s*to|promote\s*(it|this)|check\s*(my|our)\s*(bio|page|profile)|follow\s*back|f4f|free\s*followers|invest\s*in\s*crypto|earn\s*\$\d+|collab\s*dm|ambassador\s*dm)/i;

const TRAILING_DIGITS_RE = /\d{4,}$/;
const RANDOM_UNDERSCORE_DIGITS_RE = /^[a-z]{2,6}[._]?\d{4,}$/i;
const MANY_DIGITS_RE = /\d/g;
const STRIP_EMOJI_PUNCT_RE = /[\p{Emoji_Presentation}\p{Extended_Pictographic}\s.,!?~*_-]/gu;
const SPONSORED_RE = /(#ad\b|#sponsored\b|#partner\b|paid partnership|gifted by|in partnership with)/i;
const BIO_EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

const AVATAR_PALETTE = [
  "#4F46E5",
  "#E11D48",
  "#0D9488",
  "#7C3AED",
  "#EA580C",
  "#2563EB",
  "#059669",
  "#D97706",
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0.35;
  const avg = mean(values);
  if (avg <= 0) return 0;
  let sqDiff = 0;
  for (const v of values) {
    const d = v - avg;
    sqDiff += d * d;
  }
  const stdDev = Math.sqrt(sqDiff / values.length);
  return stdDev / avg;
}

export function classifyFollower(account: FollowerAccount): ClassifiedFollower {
  let risk = 0;
  const reasons: string[] = [];
  const handle = account.username.trim().toLowerCase();
  const bio = (account.bio ?? "").trim();
  const fullName = (account.fullName ?? "").trim();

  if (!account.hasProfilePic) {
    risk += 32;
    reasons.push("Missing / default profile avatar");
  }

  if (account.postsCount === 0) {
    risk += 24;
    reasons.push("Zero published posts");
  } else if (account.postsCount <= 2 && account.followingCount > 600) {
    risk += 14;
    reasons.push("Minimal posts with heavy following");
  }

  const followRatio =
    account.followersCount > 0
      ? account.followingCount / account.followersCount
      : account.followingCount;

  if (account.followingCount >= 500 && account.followersCount < 40) {
    risk += 30;
    reasons.push(
      `Extreme following-to-follower ratio (${account.followingCount} following / ${account.followersCount} followers)`
    );
  } else if (followRatio >= 12 && account.followingCount >= 300) {
    risk += 20;
    reasons.push("Follows far more accounts than follow back");
  }

  const digitCount = (handle.match(MANY_DIGITS_RE) ?? []).length;
  if (RANDOM_UNDERSCORE_DIGITS_RE.test(handle) || TRAILING_DIGITS_RE.test(handle)) {
    risk += 22;
    reasons.push("Auto-generated / digit-heavy username pattern");
  } else if (digitCount >= 5 && handle.length >= 9) {
    risk += 15;
    reasons.push("High digit density in username");
  }

  if (!bio && !fullName) {
    risk += 15;
    reasons.push("Blank bio and missing display name");
  }

  if (bio && SPAM_BIO_RE.test(bio)) {
    risk += 28;
    reasons.push("Spam / promotional keywords in bio");
  }

  if (account.followingCount >= 1500 && account.postsCount === 0 && !account.hasProfilePic) {
    risk += 18;
    reasons.push("Automated follow-farm profile signature");
  }

  if (account.isVerified) {
    risk = Math.max(0, risk - 45);
  } else if (account.followersCount >= 500 && account.postsCount >= 15 && account.hasProfilePic) {
    risk = Math.max(0, risk - 20);
  }

  const botRiskScore = clamp(Math.round(risk), 0, 100);

  if (botRiskScore >= 50) {
    return {
      ...account,
      bucket: "suspicious_bot",
      botRiskScore,
      reasons: reasons.length ? reasons : ["Multiple bot heuristic thresholds exceeded"],
    };
  }

  if (account.followingCount >= 1500) {
    return {
      ...account,
      bucket: "mass_follower",
      botRiskScore,
      reasons: [
        `Follows ${account.followingCount.toLocaleString()} accounts (>1,500 threshold — low ad visibility)`,
        ...reasons,
      ],
    };
  }

  if (account.isVerified || account.followersCount >= 1000) {
    return {
      ...account,
      bucket: "influencer",
      botRiskScore,
      reasons: account.isVerified
        ? ["Verified creator / notable account"]
        : [`Creator audience (${account.followersCount.toLocaleString()} followers)`],
    };
  }

  return {
    ...account,
    bucket: "real",
    botRiskScore,
    reasons: reasons.length ? reasons : ["Complete, balanced human account profile"],
  };
}

function auditComments(comments: CommentItem[]): AuditReport["commentAudit"] {
  if (!comments || comments.length === 0) return null;

  const commenterCounts = new Map<string, number>();
  for (const c of comments) {
    const key = c.username.toLowerCase();
    commenterCounts.set(key, (commenterCounts.get(key) ?? 0) + 1);
  }

  let organic = 0;
  let genericPod = 0;
  let spamBot = 0;
  let repeated = 0;

  const samples: ClassifiedComment[] = comments.map((c) => {
    const trimmed = c.text.trim();
    const reasons: string[] = [];
    const withoutEmoji = trimmed.replace(STRIP_EMOJI_PUNCT_RE, "");
    const countByUser = commenterCounts.get(c.username.toLowerCase()) ?? 1;
    if (countByUser >= 2) {
      repeated += 1;
      reasons.push(`Repeated commenter (${countByUser}× in sample)`);
    }

    if (SPAM_COMMENT_RE.test(trimmed)) {
      spamBot += 1;
      reasons.push("Promotional / bot spam phrase detected");
      return { ...c, classification: "spam_bot", reasons };
    }

    if (withoutEmoji.length === 0 && trimmed.length > 0) {
      genericPod += 1;
      reasons.push("Emoji-only low-effort comment");
      return { ...c, classification: "generic_pod", reasons };
    }

    if (GENERIC_COMMENT_RE.test(trimmed) || withoutEmoji.length <= 3) {
      genericPod += 1;
      reasons.push("Short generic / engagement-pod style comment");
      return { ...c, classification: "generic_pod", reasons };
    }

    organic += 1;
    return {
      ...c,
      classification: "organic",
      reasons: reasons.length ? reasons : ["Context-specific natural language comment"],
    };
  });

  const total = comments.length;
  return {
    totalAnalyzed: total,
    organicPct: round1((organic / total) * 100),
    genericPodPct: round1((genericPod / total) * 100),
    spamBotPct: round1((spamBot / total) * 100),
    repeatCommenterPct: round1((repeated / total) * 100),
    samples,
  };
}

function scoreToGrade(score: number): AuditReport["summary"]["grade"] {
  if (score >= 92) return "A+";
  if (score >= 85) return "A";
  if (score >= 78) return "A-";
  if (score >= 71) return "B+";
  if (score >= 63) return "B";
  if (score >= 54) return "C+";
  if (score >= 45) return "C";
  if (score >= 33) return "D";
  return "F";
}

export function runInstagramAudit(input: InstagramProfileInput): AuditReport {
  const followers = Math.max(1, Math.round(input.followersCount));
  const following = Math.max(0, Math.round(input.followingCount));
  const postsCount = Math.max(0, Math.round(input.postsCount));
  const tier = getTierForFollowers(followers);
  const cleanHandle = input.username.replace(/^@+/, "").trim().toLowerCase();

  // Extract business email from explicit field or bio
  const bioEmailMatch = (input.bio || "").match(BIO_EMAIL_RE);
  const businessEmail = input.businessEmail?.trim() || bioEmailMatch?.[0] || undefined;

  // 1. Engagement Analysis (median-first methodology, respecting hidden likes)
  const rawPosts = input.posts ?? [];
  const hiddenLikesPostCount = rawPosts.filter(
    (p) => p.likesHidden || p.likesCount < 0
  ).length;
  const visibleLikePosts = rawPosts.filter(
    (p) => !p.likesHidden && p.likesCount >= 0
  );
  const metricPosts = visibleLikePosts.length > 0 ? visibleLikePosts : rawPosts;

  const likesArr = metricPosts.map((p) => Math.max(0, p.likesCount));
  const commentsArr = rawPosts.map((p) => Math.max(0, p.commentsCount));
  const interactionsArr = metricPosts.map(
    (p) => Math.max(0, p.likesCount) + Math.max(0, p.commentsCount)
  );
  const viewsArr = rawPosts
    .map((p) => p.viewsCount)
    .filter((v): v is number => typeof v === "number" && v > 0);

  const medLikes = median(likesArr);
  const avgLikes = mean(likesArr);
  const medComments = median(commentsArr);
  const avgComments = mean(commentsArr);
  const medInteractions = median(interactionsArr);
  const avgInteractions = mean(interactionsArr);

  const medianEngagementRate = round2((medInteractions / followers) * 100);
  const medianLikesOnlyER = round2((medLikes / followers) * 100);
  const meanEngagementRate = round2((avgInteractions / followers) * 100);
  // Adjust expected median ER smoothly for ultra-large 10M+ and 50M+ accounts
  // (e.g. global brands like @nike with 290M followers naturally have ~0.03%-0.20% ER)
  const effectiveExpectedER =
    followers >= 50_000_000
      ? { low: 0.02, mid: 0.09, high: 0.35 }
      : followers >= 10_000_000
        ? { low: 0.15, mid: 0.45, high: 1.2 }
        : tier.expectedMedianER;

  const erVsBenchmarkPct = round1(
    ((medianEngagementRate - effectiveExpectedER.mid) / effectiveExpectedER.mid) * 100
  );

  const erStatus: AuditReport["engagement"]["erStatus"] =
    medianEngagementRate >= effectiveExpectedER.high
      ? "excellent"
      : medianEngagementRate >= effectiveExpectedER.mid * 0.9
        ? "good"
        : medianEngagementRate >= effectiveExpectedER.low * 0.75
          ? "average"
          : medianEngagementRate >= effectiveExpectedER.low * 0.35
            ? "low"
            : "critical";

  const totalLikes = likesArr.reduce((a, b) => a + b, 0);
  const totalCommentsForRatio = metricPosts.reduce(
    (a, p) => a + Math.max(0, p.commentsCount),
    0
  );
  const likeToCommentRatio =
    totalCommentsForRatio > 0
      ? round1(totalLikes / totalCommentsForRatio)
      : totalLikes > 0
        ? totalLikes
        : 0;

  const avgViews = viewsArr.length > 0 ? Math.round(mean(viewsArr)) : null;
  const medianViews = viewsArr.length > 0 ? Math.round(median(viewsArr)) : null;
  const viewToFollowerPct =
    medianViews !== null ? round1((medianViews / followers) * 100) : null;

  const engagementConsistencyCV = round2(coefficientOfVariation(likesArr));

  // Posting cadence
  let postingFrequencyPerWeek: number | null = null;
  const validDates = rawPosts
    .map((p) => Date.parse(p.timestamp))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
  if (validDates.length >= 2) {
    const spanDays = Math.max(
      1,
      (validDates[validDates.length - 1] - validDates[0]) / (1000 * 60 * 60 * 24)
    );
    postingFrequencyPerWeek = round1((validDates.length / spanDays) * 7);
  }

  let viralOutlierCount = 0;
  let sponsoredCount = 0;

  const auditedPosts: AuditedPost[] = rawPosts.map((p) => {
    const safeLikes = p.likesHidden || p.likesCount < 0 ? 0 : Math.max(0, p.likesCount);
    const safeComments = Math.max(0, p.commentsCount);
    const interactions = safeLikes + safeComments;
    const isViralOutlier =
      !p.likesHidden &&
      medInteractions > 0 &&
      interactions > medInteractions * 2.4 &&
      interactions >= 60;
    if (isViralOutlier) viralOutlierCount += 1;

    const isSponsored = Boolean(p.isSponsored || SPONSORED_RE.test(p.caption || ""));
    if (isSponsored) sponsoredCount += 1;

    return {
      ...p,
      likesCount: safeLikes,
      commentsCount: safeComments,
      isSponsored,
      interactions,
      engagementRate: round2((interactions / followers) * 100),
      isViralOutlier,
      likeToCommentRatio:
        safeComments > 0 ? round1(safeLikes / safeComments) : safeLikes,
    };
  });

  const popularPosts = [...auditedPosts]
    .sort((a, b) => b.interactions - a.interactions)
    .slice(0, 6);

  // Content Format Breakdown (Reels vs Carousels vs Images)
  const formatLabels: Record<PostMediaType, string> = {
    reel: "Reels / Videos",
    carousel: "Carousels",
    image: "Static Photos",
  };
  const formatBreakdown: FormatPerformance[] = (
    ["reel", "carousel", "image"] as const
  )
    .map((type) => {
      const subset = auditedPosts.filter((p) => p.type === type);
      if (subset.length === 0) return null;
      const subsetViews = subset
        .map((p) => p.viewsCount)
        .filter((v): v is number => typeof v === "number" && v > 0);
      return {
        type,
        label: formatLabels[type],
        count: subset.length,
        medianLikes: Math.round(median(subset.map((p) => p.likesCount))),
        medianComments: Math.round(median(subset.map((p) => p.commentsCount))),
        avgViews: subsetViews.length > 0 ? Math.round(mean(subsetViews)) : null,
        medianER: round2(median(subset.map((p) => p.engagementRate))),
      };
    })
    .filter((f): f is FormatPerformance => f !== null);

  // Paid vs Organic ER (brand collabs metric)
  const sponsoredPosts = auditedPosts.filter((p) => p.isSponsored);
  const organicPosts = auditedPosts.filter((p) => !p.isSponsored);
  const paidVsOrganic = {
    sponsoredCount: sponsoredPosts.length,
    sponsoredMedianER:
      sponsoredPosts.length > 0
        ? round2(median(sponsoredPosts.map((p) => p.engagementRate)))
        : null,
    organicMedianER:
      organicPosts.length > 0
        ? round2(median(organicPosts.map((p) => p.engagementRate)))
        : null,
  };

  const sponsoredPostPct =
    auditedPosts.length > 0 ? round1((sponsoredCount / auditedPosts.length) * 100) : 0;

  // 2. Comment Authenticity Audit
  const commentAudit = auditComments(input.commentSample ?? []);

  // 3. Forensic Signals & Dual-Mode Fake Follower Calculation
  const signals: DiagnosticSignal[] = [];
  let behavioralFakeDelta = 0;
  let authenticityScore = 92;

  // Signal 1: Engagement Rate vs Tier Baseline
  if (metricPosts.length > 0 && hiddenLikesPostCount < rawPosts.length) {
    const erRatio = medianEngagementRate / effectiveExpectedER.mid;
    const tierExpectLabel = `${effectiveExpectedER.low}% – ${effectiveExpectedER.high}% (${
      followers >= 50_000_000
        ? "Global Mega 50M+"
        : followers >= 10_000_000
          ? "Super Mega 10M+"
          : tier.label
    })`;
    if (erRatio < 0.2) {
      behavioralFakeDelta += followers >= 50_000_000 && input.isVerified ? 10 : 32;
      authenticityScore -= followers >= 50_000_000 && input.isVerified ? 14 : 34;
      signals.push({
        id: "er-vs-tier",
        title: "Engagement Rate vs Follower Tier",
        category: "engagement",
        status: followers >= 50_000_000 && input.isVerified ? "warn" : "fail",
        observed: `${medianEngagementRate}% median ER`,
        expected: tierExpectLabel,
        impactScore: followers >= 50_000_000 && input.isVerified ? -14 : -34,
        explanation:
          followers >= 50_000_000 && input.isVerified
            ? "Engagement sits below average even for a 50M+ verified global account, reflecting large passive/dormant follower decay."
            : "Median engagement is drastically below the expected range for this follower tier — a primary indicator of ghost, inactive, or purchased bot followers.",
      });
    } else if (erRatio < 0.55) {
      behavioralFakeDelta += followers >= 10_000_000 && input.isVerified ? 5 : 14;
      authenticityScore -= followers >= 10_000_000 && input.isVerified ? 8 : 16;
      signals.push({
        id: "er-vs-tier",
        title: "Engagement Rate vs Follower Tier",
        category: "engagement",
        status: "warn",
        observed: `${medianEngagementRate}% median ER`,
        expected: tierExpectLabel,
        impactScore: followers >= 10_000_000 && input.isVerified ? -8 : -16,
        explanation:
          "Engagement sits below tier peers, pointing to either passive/dormant follower decay or elevated low-intent/fake followers.",
      });
    } else if (erRatio >= 1.15) {
      behavioralFakeDelta -= 4;
      authenticityScore += 4;
      signals.push({
        id: "er-vs-tier",
        title: "Engagement Rate vs Follower Tier",
        category: "engagement",
        status: "pass",
        observed: `${medianEngagementRate}% median ER (${erVsBenchmarkPct > 0 ? "+" : ""}${erVsBenchmarkPct}% vs avg)`,
        expected: tierExpectLabel,
        impactScore: 4,
        explanation:
          "Strong median engagement relative to tier benchmark, confirming an active human audience (using median prevents single viral posts from inflating the score).",
      });
    } else {
      signals.push({
        id: "er-vs-tier",
        title: "Engagement Rate vs Follower Tier",
        category: "engagement",
        status: "pass",
        observed: `${medianEngagementRate}% median ER`,
        expected: tierExpectLabel,
        impactScore: 0,
        explanation:
          "Median engagement falls squarely within healthy benchmarks for this follower tier.",
      });
    }
  } else {
    signals.push({
      id: "er-vs-tier",
      title: "Engagement Rate Data",
      category: "engagement",
      status: "warn",
      observed:
        hiddenLikesPostCount > 0
          ? "Like counts hidden by creator on recent posts"
          : "No recent public posts available",
      expected: "6 – 12 recent public posts with visible likes",
      impactScore: -8,
      explanation:
        hiddenLikesPostCount > 0
          ? "This creator hides public like counts on Instagram posts, limiting engagement-based bot detection; verify via comments or request native Instagram Insights."
          : "No public posts were available to compute median engagement rate.",
    });
    authenticityScore -= 8;
  }

  // Signal 2: Like-to-Comment Ratio
  if (metricPosts.length > 0 && totalLikes > 20) {
    if (likeToCommentRatio > tier.expectedLikeCommentRatio.high * 1.9) {
      behavioralFakeDelta += 13;
      authenticityScore -= 18;
      signals.push({
        id: "like-comment-ratio",
        title: "Like-to-Comment Ratio",
        category: "engagement",
        status: "fail",
        observed: `${likeToCommentRatio}:1`,
        expected: `${tier.expectedLikeCommentRatio.low}:1 – ${tier.expectedLikeCommentRatio.high}:1`,
        impactScore: -18,
        explanation:
          "Abnormally high likes paired with very few comments is a textbook pattern of purchased like packages or automated bot engagement.",
      });
    } else if (likeToCommentRatio > tier.expectedLikeCommentRatio.high * 1.2) {
      behavioralFakeDelta += 5;
      authenticityScore -= 7;
      signals.push({
        id: "like-comment-ratio",
        title: "Like-to-Comment Ratio",
        category: "engagement",
        status: "warn",
        observed: `${likeToCommentRatio}:1`,
        expected: `${tier.expectedLikeCommentRatio.low}:1 – ${tier.expectedLikeCommentRatio.high}:1`,
        impactScore: -7,
        explanation:
          "Comments lag noticeably behind likes. This can happen with passive visual/brand pages, or light like-boosting.",
      });
    } else if (likeToCommentRatio < 5 && medComments > 25) {
      behavioralFakeDelta += 5;
      authenticityScore -= 9;
      signals.push({
        id: "like-comment-ratio",
        title: "Like-to-Comment Ratio",
        category: "engagement",
        status: "warn",
        observed: `${likeToCommentRatio}:1`,
        expected: `${tier.expectedLikeCommentRatio.low}:1 – ${tier.expectedLikeCommentRatio.high}:1`,
        impactScore: -9,
        explanation:
          "Unusually dense comment volume relative to likes can indicate giveaway loops, comment-for-DM automations, or engagement pods.",
      });
    } else {
      signals.push({
        id: "like-comment-ratio",
        title: "Like-to-Comment Ratio",
        category: "engagement",
        status: "pass",
        observed: `${likeToCommentRatio}:1`,
        expected: `${tier.expectedLikeCommentRatio.low}:1 – ${tier.expectedLikeCommentRatio.high}:1`,
        impactScore: 0,
        explanation:
          "Healthy balance between passive likes and active comment conversations.",
      });
    }
  }

  // Signal 3: Engagement Dispersion / Auto-Liker Uniformity
  if (metricPosts.length >= 5 && avgLikes > 30) {
    if (engagementConsistencyCV < 0.09) {
      behavioralFakeDelta += 14;
      authenticityScore -= 18;
      signals.push({
        id: "engagement-dispersion",
        title: "Post-to-Post Engagement Variance",
        category: "behavior",
        status: "fail",
        observed: `CV ${engagementConsistencyCV} (artificially uniform)`,
        expected: "CV 0.18 – 0.95 (natural organic spread)",
        impactScore: -18,
        explanation:
          "Almost identical like counts across consecutive posts strongly indicates an automated fixed-quantity auto-liker subscription.",
      });
    } else if (engagementConsistencyCV < 0.15) {
      behavioralFakeDelta += 5;
      authenticityScore -= 7;
      signals.push({
        id: "engagement-dispersion",
        title: "Post-to-Post Engagement Variance",
        category: "behavior",
        status: "warn",
        observed: `CV ${engagementConsistencyCV} (unusually flat)`,
        expected: "CV 0.18 – 0.95 (natural organic spread)",
        impactScore: -7,
        explanation:
          "Post performance shows lower-than-normal variance; inspect individual posts for pod or scheduled like-boost activity.",
      });
    } else {
      signals.push({
        id: "engagement-dispersion",
        title: "Post-to-Post Engagement Variance",
        category: "behavior",
        status: "pass",
        observed: `CV ${engagementConsistencyCV} (organic fluctuation)`,
        expected: "CV 0.18 – 0.95 (natural organic spread)",
        impactScore: 0,
        explanation:
          "Natural engagement variation across posts matches authentic algorithm-driven human reach.",
      });
    }
  }

  // Signal 4: Reel Views vs Followers & Likes
  if (medianViews !== null && viewToFollowerPct !== null) {
    const reelPosts = metricPosts.filter(
      (p) => typeof p.viewsCount === "number" && p.viewsCount > 0 && p.likesCount > 0
    );
    const avgLikeToViewPct =
      reelPosts.length > 0
        ? round1(
            mean(
              reelPosts.map(
                (p) => (p.likesCount / Math.max(1, p.viewsCount ?? 1)) * 100
              )
            )
          )
        : 0;

    if (avgLikeToViewPct > 24) {
      behavioralFakeDelta += 11;
      authenticityScore -= 15;
      signals.push({
        id: "reel-view-integrity",
        title: "Reel View-to-Like & Reach Ratio",
        category: "engagement",
        status: "fail",
        observed: `${avgLikeToViewPct}% likes/views · ${viewToFollowerPct}% reach`,
        expected: `2% – 14% likes/views · >=${tier.expectedReelReachPct.low}% reach`,
        impactScore: -15,
        explanation:
          "Likes make up an implausibly high share of total Reel views — classic signature of fake likes injected without matching video plays.",
      });
    } else if (viewToFollowerPct < tier.expectedReelReachPct.low * 0.35) {
      behavioralFakeDelta += 10;
      authenticityScore -= 12;
      signals.push({
        id: "reel-view-integrity",
        title: "Reel View-to-Like & Reach Ratio",
        category: "engagement",
        status: "warn",
        observed: `${viewToFollowerPct}% median reach (${medianViews.toLocaleString()} views)`,
        expected: `>=${tier.expectedReelReachPct.low}% of follower base`,
        impactScore: -12,
        explanation:
          "Reel views reach only a tiny fraction of the follower count, indicating widespread inactive or bot followers.",
      });
    } else {
      signals.push({
        id: "reel-view-integrity",
        title: "Reel View-to-Like & Reach Ratio",
        category: "engagement",
        status: "pass",
        observed: `${viewToFollowerPct}% median reach · ${avgLikeToViewPct}% likes/views`,
        expected: `2% – 14% likes/views · >=${tier.expectedReelReachPct.low}% reach`,
        impactScore: 0,
        explanation:
          "Reel views align cleanly with follower base size and likes-to-views conversion.",
      });
    }
  }

  // Signal 5: Account Profile & Following Hygiene
  const followerFollowingRatio =
    following > 0 ? round2(followers / following) : followers;
  if (followers >= 15_000 && postsCount < 12) {
    behavioralFakeDelta += 12;
    authenticityScore -= 14;
    signals.push({
      id: "profile-hygiene",
      title: "Account Footprint & Following Hygiene",
      category: "behavior",
      status: "fail",
      observed: `${postsCount} posts · ${following.toLocaleString()} following`,
      expected: "Proportional post history & balanced following",
      impactScore: -14,
      explanation:
        "Very large follower count with almost no post catalog often indicates a purchased account, wiped theme page, or bought follower spike.",
    });
  } else if (following >= 3500) {
    behavioralFakeDelta += 6;
    authenticityScore -= 8;
    signals.push({
      id: "profile-hygiene",
      title: "Account Footprint & Following Hygiene",
      category: "behavior",
      status: "warn",
      observed: `Following ${following.toLocaleString()} accounts`,
      expected: "< 2,000 following for established creators",
      impactScore: -8,
      explanation:
        "Following several thousand accounts suggests historical follow/unfollow growth tactics that typically inflate low-engagement mass followers.",
    });
  } else {
    signals.push({
      id: "profile-hygiene",
      title: "Account Footprint & Following Hygiene",
      category: "behavior",
      status: "pass",
      observed: `${postsCount.toLocaleString()} posts · ${followerFollowingRatio}:1 follower ratio`,
      expected: "Organic post history & healthy ratio",
      impactScore: 0,
      explanation:
        "Content catalog and following count are consistent with organic creator growth.",
    });
  }

  // Signal 6: Comment Authenticity Audit (if comments present)
  if (commentAudit && commentAudit.totalAnalyzed >= 5) {
    const inauthenticCommentPct = round1(
      commentAudit.genericPodPct + commentAudit.spamBotPct
    );
    if (inauthenticCommentPct >= 55 || commentAudit.spamBotPct >= 25) {
      behavioralFakeDelta += 10;
      authenticityScore -= 15;
      signals.push({
        id: "comment-authenticity",
        title: "Comment Authenticity & Pod Check",
        category: "comments",
        status: "fail",
        observed: `${commentAudit.organicPct}% organic (${commentAudit.genericPodPct}% pod/generic, ${commentAudit.spamBotPct}% spam)`,
        expected: ">= 65% genuine conversational comments",
        impactScore: -15,
        explanation:
          "Majority of sampled comments consist of emoji-only replies, 1-word engagement-pod phrases, or bot spam templates.",
      });
    } else if (inauthenticCommentPct >= 35) {
      behavioralFakeDelta += 4;
      authenticityScore -= 6;
      signals.push({
        id: "comment-authenticity",
        title: "Comment Authenticity & Pod Check",
        category: "comments",
        status: "warn",
        observed: `${commentAudit.organicPct}% organic (${inauthenticCommentPct}% generic/spam)`,
        expected: ">= 65% genuine conversational comments",
        impactScore: -6,
        explanation:
          "Moderate share of repetitive or emoji-only comments detected; verify whether the creator participates in creator engagement pods.",
      });
    } else {
      signals.push({
        id: "comment-authenticity",
        title: "Comment Authenticity & Pod Check",
        category: "comments",
        status: "pass",
        observed: `${commentAudit.organicPct}% genuine comments (${commentAudit.totalAnalyzed} analyzed)`,
        expected: ">= 65% genuine conversational comments",
        impactScore: 0,
        explanation:
          "Comments show natural context-relevant questions and real human interaction.",
      });
    }
  }

  // 4. Audience Quality Breakdown (Mode A: Follower Sample vs Mode B: Statistical Estimate)
  const rawFollowers = input.followerSample ?? [];
  const classifiedFollowers = rawFollowers.map(classifyFollower);
  const hasFollowerSample = classifiedFollowers.length >= 10;

  let realPeoplePct: number;
  let influencersPct: number;
  let massFollowersPct: number;
  let suspiciousBotsPct: number;
  let confidenceLevel: AuditReport["confidenceLevel"];
  let confidenceRange: [number, number];

  if (hasFollowerSample) {
    const total = classifiedFollowers.length;
    let infCount = 0;
    let massCount = 0;
    let botCount = 0;

    for (const f of classifiedFollowers) {
      if (f.bucket === "influencer") infCount++;
      else if (f.bucket === "mass_follower") massCount++;
      else if (f.bucket === "suspicious_bot") botCount++;
    }

    suspiciousBotsPct = round1((botCount / total) * 100);
    massFollowersPct = round1((massCount / total) * 100);
    influencersPct = round1((infCount / total) * 100);
    realPeoplePct = round1(
      Math.max(0, 100 - suspiciousBotsPct - massFollowersPct - influencersPct)
    );

    const margin = total >= 100 ? 2.5 : total >= 30 ? 4.0 : 6.0;
    confidenceLevel = total >= 30 ? "High" : "Medium";
    confidenceRange = [
      round1(Math.max(0, suspiciousBotsPct - margin)),
      round1(Math.min(100, suspiciousBotsPct + margin)),
    ];

    const fakeExceedsTier = suspiciousBotsPct > tier.expectedFakePct.high + 5;
    const fakeSevere = suspiciousBotsPct >= 38;
    if (fakeSevere) {
      authenticityScore -= 24;
      signals.unshift({
        id: "follower-sample-audit",
        title: "Sampled Follower Graph Audit",
        category: "audience",
        status: "fail",
        observed: `${suspiciousBotsPct}% suspicious/bots across ${total} sampled followers`,
        expected: `< ${tier.expectedFakePct.high}% typical for ${tier.label}`,
        impactScore: -24,
        explanation:
          "Direct follower inspection revealed high density of avatar-less, zero-post, and extreme following-ratio bot accounts.",
      });
    } else if (fakeExceedsTier) {
      authenticityScore -= 12;
      signals.unshift({
        id: "follower-sample-audit",
        title: "Sampled Follower Graph Audit",
        category: "audience",
        status: "warn",
        observed: `${suspiciousBotsPct}% suspicious/bots across ${total} sampled followers`,
        expected: `${tier.expectedFakePct.low}% – ${tier.expectedFakePct.high}% typical for ${tier.label}`,
        impactScore: -12,
        explanation:
          "Sampled follower list exceeds normal bot levels for this follower tier; inspect flagged profiles below before sponsoring.",
      });
    } else {
      authenticityScore += 5;
      signals.unshift({
        id: "follower-sample-audit",
        title: "Sampled Follower Graph Audit",
        category: "audience",
        status: "pass",
        observed: `${suspiciousBotsPct}% suspicious/bots across ${total} sampled followers`,
        expected: `${tier.expectedFakePct.low}% – ${tier.expectedFakePct.high}% typical for ${tier.label}`,
        impactScore: 5,
        explanation:
          "Sampled follower quality sits well within healthy benchmarks for this creator tier.",
      });
    }
  } else {
    // Mode B: Multi-signal statistical estimation calibrated to tier baselines
    // Verified official mega brands naturally carry large passive/bot audiences without being fraudulent
    const verifiedMegaAdjustment =
      input.isVerified && tier.id === "mega" ? -5 : 0;
    const estimatedBots = clamp(
      tier.expectedFakePct.typical + behavioralFakeDelta + verifiedMegaAdjustment,
      4.5,
      86.0
    );
    suspiciousBotsPct = round1(estimatedBots);

    const baseMass =
      suspiciousBotsPct >= 40
        ? 14.5
        : suspiciousBotsPct >= 25
          ? 12.0
          : following >= 2000
            ? 13.5
            : 8.5;
    massFollowersPct = round1(
      Math.min(baseMass, Math.max(4, 100 - suspiciousBotsPct - 10))
    );

    const baseInfluencers =
      tier.id === "mega"
        ? 5.8
        : tier.id === "macro"
          ? 6.4
          : tier.id === "mid"
            ? 7.2
            : 5.5;
    influencersPct = round1(
      Math.min(
        baseInfluencers,
        Math.max(1.5, 100 - suspiciousBotsPct - massFollowersPct - 5)
      )
    );
    realPeoplePct = round1(
      Math.max(0, 100 - suspiciousBotsPct - massFollowersPct - influencersPct)
    );

    const margin = metricPosts.length >= 6 ? 6.0 : 9.5;
    confidenceLevel = metricPosts.length >= 6 ? "Medium" : "Estimated";
    confidenceRange = [
      round1(Math.max(2, suspiciousBotsPct - margin)),
      round1(Math.min(95, suspiciousBotsPct + margin)),
    ];
  }

  const fakePenalty =
    Math.max(0, suspiciousBotsPct - tier.expectedFakePct.typical) * 0.9;
  authenticityScore = clamp(Math.round(authenticityScore - fakePenalty), 6, 99);

  const realAudiencePct = round1(realPeoplePct + influencersPct);
  const estimatedFakeCount = Math.round((followers * suspiciousBotsPct) / 100);
  const estimatedRealCount = Math.max(0, followers - estimatedFakeCount);
  const estimatedReachableCount = Math.round((followers * realAudiencePct) / 100);

  const failCount = signals.filter((s) => s.status === "fail").length;
  let verdict: AuditReport["summary"]["verdict"];
  let verdictHeadline: string;
  let verdictReason: string;

  if (suspiciousBotsPct >= 40 || authenticityScore < 42 || failCount >= 3) {
    verdict = "High Risk";
    verdictHeadline = "Significant fake or low-quality audience detected";
    verdictReason = `Estimated ${suspiciousBotsPct}% suspicious/bot followers with ${failCount} critical forensic flag${failCount === 1 ? "" : "s"}. Industry-standard vetting advises avoiding sponsorship unless verified with first-party Insights.`;
  } else if (
    suspiciousBotsPct > Math.max(25, tier.expectedFakePct.high) ||
    authenticityScore < 66 ||
    failCount >= 1
  ) {
    verdict = "Caution";
    verdictHeadline = "Moderate audience inflation or engagement anomalies";
    verdictReason = `Fake follower estimate (${suspiciousBotsPct}%) or engagement diagnostics sit outside ideal bounds. Price campaigns strictly on reachable audience (${estimatedReachableCount.toLocaleString()}) and request native Instagram Insights screenshots.`;
  } else {
    verdict = "Safe";
    verdictHeadline = "Healthy, authentic Instagram audience";
    verdictReason = `Estimated ${suspiciousBotsPct}% fake followers is well within normal organic bot baselines for ${tier.label}s (${tier.expectedFakePct.low}%–${tier.expectedFakePct.high}%), backed by ${medianEngagementRate}% median engagement.`;
  }

  const organicReachRate =
    viewToFollowerPct !== null
      ? Math.min(0.65, Math.max(0.06, viewToFollowerPct / 100))
      : Math.min(0.42, Math.max(0.05, (medianEngagementRate / 100) * 6.5));
  const estimatedOrganicReach = Math.max(
    100,
    Math.round(estimatedReachableCount * organicReachRate)
  );
  const estimatedEffectiveImpressions = Math.round(estimatedOrganicReach * 1.28);
  const fairLow = Math.max(
    25,
    Math.round((estimatedEffectiveImpressions / 1000) * tier.avgCpmUsd.low)
  );
  const fairHigh = Math.max(
    fairLow + 25,
    Math.round((estimatedEffectiveImpressions / 1000) * tier.avgCpmUsd.high)
  );
  const riskAdjustedCpmUsd = round1(
    ((fairLow + fairHigh) / 2 / Math.max(1, estimatedEffectiveImpressions)) * 1000
  );

  const avatarColor =
    input.avatarColor ??
    AVATAR_PALETTE[hashString(cleanHandle || "ig") % AVATAR_PALETTE.length];

  return {
    id: `${cleanHandle}-${Date.now()}`,
    auditedAt: input.fetchedAt || new Date().toISOString(),
    auditMode: hasFollowerSample ? "follower_sample" : "statistical_estimate",
    confidenceLevel,
    confidenceRange,
    creditsRemaining: input.creditsRemaining,
    cached: input.cached,
    profile: {
      username: cleanHandle,
      fullName: input.fullName || `@${cleanHandle}`,
      bio: input.bio || "",
      avatarUrl: input.avatarUrl,
      avatarColor,
      isVerified: Boolean(input.isVerified),
      isPrivate: Boolean(input.isPrivate),
      isBusiness: Boolean(input.isBusiness),
      category: input.category || "Creator",
      businessEmail,
      externalUrl: input.externalUrl,
      followersCount: followers,
      followingCount: following,
      postsCount,
      followerFollowingRatio,
      dataSource: input.dataSource,
    },
    tier,
    summary: {
      authenticityScore,
      grade: scoreToGrade(authenticityScore),
      verdict,
      verdictHeadline,
      verdictReason,
      fakeFollowerPct: suspiciousBotsPct,
      realAudiencePct,
      estimatedFakeCount,
      estimatedRealCount,
      estimatedReachableCount,
    },
    audienceBreakdown: {
      realPeoplePct,
      influencersPct,
      massFollowersPct,
      suspiciousBotsPct,
      sampleSize: classifiedFollowers.length,
    },
    engagement: {
      medianEngagementRate,
      medianLikesOnlyER,
      meanEngagementRate,
      erVsBenchmarkPct,
      erStatus,
      medianLikes: Math.round(medLikes),
      avgLikes: Math.round(avgLikes),
      medianComments: Math.round(medComments),
      avgComments: Math.round(avgComments),
      avgViews,
      medianViews,
      likeToCommentRatio,
      viewToFollowerPct,
      engagementConsistencyCV,
      viralOutlierCount,
      hiddenLikesPostCount,
      postingFrequencyPerWeek,
      sponsoredPostPct,
      paidVsOrganic,
      formatBreakdown,
      postsAnalyzed: auditedPosts.length,
    },
    campaignEstimate: {
      estimatedOrganicReach,
      estimatedEffectiveImpressions,
      fairPostValueUsd: [fairLow, fairHigh],
      riskAdjustedCpmUsd,
    },
    signals,
    posts: auditedPosts,
    popularPosts,
    relatedProfiles: input.relatedProfiles ?? [],
    classifiedFollowers,
    commentAudit,
  };
}
