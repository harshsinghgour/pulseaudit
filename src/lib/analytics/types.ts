export type DataProviderId =
  | "demo"
  | "scrapecreators"
  | "apify"
  | "rapidapi"
  | "meta_graph"
  | "manual"
  | "csv_upload";

export type FollowerTierId = "nano" | "micro" | "mid" | "macro" | "mega";

export type PostMediaType = "reel" | "carousel" | "image";

export interface RelatedCreator {
  username: string;
  fullName: string;
  avatarUrl?: string;
  isVerified: boolean;
}

export interface InstagramPost {
  id: string;
  shortcode?: string;
  type: PostMediaType;
  likesCount: number;
  likesHidden?: boolean;
  commentsCount: number;
  viewsCount?: number;
  timestamp: string; // ISO date string
  caption: string;
  isSponsored?: boolean;
  thumbnailUrl?: string;
  permalink?: string;
}

export interface FollowerAccount {
  username: string;
  fullName?: string;
  hasProfilePic: boolean;
  bio?: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isPrivate?: boolean;
  isVerified?: boolean;
}

export interface CommentItem {
  id: string;
  postId?: string;
  username: string;
  text: string;
  timestamp?: string;
}

export interface InstagramProfileInput {
  username: string;
  fullName: string;
  bio: string;
  avatarUrl?: string;
  avatarColor?: string;
  isVerified: boolean;
  isPrivate?: boolean;
  isBusiness?: boolean;
  category?: string;
  businessEmail?: string;
  externalUrl?: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  posts: InstagramPost[];
  followerSample?: FollowerAccount[];
  commentSample?: CommentItem[];
  relatedProfiles?: RelatedCreator[];
  creditsRemaining?: number;
  cached?: boolean;
  dataSource: DataProviderId;
  fetchedAt: string;
}

export type FollowerBucket = "real" | "influencer" | "mass_follower" | "suspicious_bot";

export interface ClassifiedFollower extends FollowerAccount {
  bucket: FollowerBucket;
  botRiskScore: number; // 0-100
  reasons: string[];
}

export type CommentClassification = "organic" | "generic_pod" | "spam_bot";

export interface ClassifiedComment extends CommentItem {
  classification: CommentClassification;
  reasons: string[];
}

export interface DiagnosticSignal {
  id: string;
  title: string;
  category: "engagement" | "audience" | "behavior" | "comments";
  status: "pass" | "warn" | "fail";
  observed: string;
  expected: string;
  impactScore: number;
  explanation: string;
}

export interface AuditedPost extends InstagramPost {
  engagementRate: number;
  interactions: number;
  isViralOutlier: boolean;
  likeToCommentRatio: number;
}

export interface FormatPerformance {
  type: PostMediaType;
  label: string;
  count: number;
  medianLikes: number;
  medianComments: number;
  avgViews: number | null;
  medianER: number;
}

export interface TierBenchmark {
  id: FollowerTierId;
  label: string;
  rangeLabel: string;
  minFollowers: number;
  maxFollowers: number | null;
  expectedMedianER: { low: number; mid: number; high: number };
  expectedFakePct: { low: number; typical: number; high: number };
  expectedLikeCommentRatio: { low: number; high: number };
  expectedReelReachPct: { low: number; mid: number };
  avgCpmUsd: { low: number; high: number };
}

export interface AuditReport {
  id: string;
  auditedAt: string;
  auditMode: "follower_sample" | "statistical_estimate";
  confidenceLevel: "High" | "Medium" | "Estimated";
  confidenceRange: [number, number];
  creditsRemaining?: number;
  cached?: boolean;
  profile: {
    username: string;
    fullName: string;
    bio: string;
    avatarUrl?: string;
    avatarColor: string;
    isVerified: boolean;
    isPrivate: boolean;
    isBusiness: boolean;
    category: string;
    businessEmail?: string;
    externalUrl?: string;
    followersCount: number;
    followingCount: number;
    postsCount: number;
    followerFollowingRatio: number;
    dataSource: DataProviderId;
  };
  tier: TierBenchmark;
  summary: {
    authenticityScore: number; // 0-100
    grade: "A+" | "A" | "A-" | "B+" | "B" | "C+" | "C" | "D" | "F";
    verdict: "Safe" | "Caution" | "High Risk";
    verdictHeadline: string;
    verdictReason: string;
    fakeFollowerPct: number; // Suspicious + Bots combined
    realAudiencePct: number; // Real people + Influencers
    estimatedFakeCount: number;
    estimatedRealCount: number;
    estimatedReachableCount: number;
  };
  audienceBreakdown: {
    realPeoplePct: number;
    influencersPct: number;
    massFollowersPct: number;
    suspiciousBotsPct: number;
    sampleSize: number;
  };
  engagement: {
    medianEngagementRate: number;
    medianLikesOnlyER: number;
    meanEngagementRate: number;
    erVsBenchmarkPct: number;
    erStatus: "excellent" | "good" | "average" | "low" | "critical";
    medianLikes: number;
    avgLikes: number;
    medianComments: number;
    avgComments: number;
    avgViews: number | null;
    medianViews: number | null;
    likeToCommentRatio: number;
    viewToFollowerPct: number | null;
    engagementConsistencyCV: number;
    viralOutlierCount: number;
    hiddenLikesPostCount: number;
    postingFrequencyPerWeek: number | null;
    sponsoredPostPct: number;
    paidVsOrganic: {
      sponsoredCount: number;
      sponsoredMedianER: number | null;
      organicMedianER: number | null;
    };
    formatBreakdown: FormatPerformance[];
    postsAnalyzed: number;
  };
  campaignEstimate: {
    estimatedOrganicReach: number;
    estimatedEffectiveImpressions: number;
    fairPostValueUsd: [number, number];
    riskAdjustedCpmUsd: number;
  };
  signals: DiagnosticSignal[];
  posts: AuditedPost[];
  popularPosts: AuditedPost[];
  relatedProfiles: RelatedCreator[];
  classifiedFollowers: ClassifiedFollower[];
  commentAudit: {
    totalAnalyzed: number;
    organicPct: number;
    genericPodPct: number;
    spamBotPct: number;
    repeatCommenterPct: number;
    samples: ClassifiedComment[];
  } | null;
}

export interface ProviderCredentials {
  activeProvider: Exclude<DataProviderId, "manual" | "csv_upload">;
  scrapecreatorsApiKey?: string;
  apifyToken?: string;
  rapidApiKey?: string;
  rapidApiHost?: string;
  metaAccessToken?: string;
  metaIgUserId?: string;
}
