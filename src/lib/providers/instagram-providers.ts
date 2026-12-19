import { DEMO_PROFILES_BY_HANDLE } from "../analytics/demo-profiles";
import { normalizeInstagramHandle } from "../analytics/format";
import type {
  CommentItem,
  DataProviderId,
  InstagramPost,
  InstagramProfileInput,
  PostMediaType,
  ProviderCredentials,
  RelatedCreator,
} from "../analytics/types";

export interface ProviderFetchError extends Error {
  code: string;
  status: number;
}

// 30-minute server-side LRU-style TTL cache so repeat audits spend 0 API credits
const CACHE_TTL_MS = 30 * 60 * 1000;
const CACHE_MAX_ENTRIES = 120;
const profileCache = new Map<
  string,
  { expiresAt: number; data: InstagramProfileInput }
>();

function getCachedProfile(cacheKey: string): InstagramProfileInput | null {
  const entry = profileCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    profileCache.delete(cacheKey);
    return null;
  }
  return { ...entry.data, cached: true };
}

function setCachedProfile(cacheKey: string, data: InstagramProfileInput) {
  if (profileCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = profileCache.keys().next().value;
    if (oldestKey) profileCache.delete(oldestKey);
  }
  profileCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data,
  });
}

function createProviderError(
  message: string,
  code: string,
  status = 400
): ProviderFetchError {
  const err = new Error(message) as ProviderFetchError;
  err.code = code;
  err.status = status;
  return err;
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" ? (val as Record<string, unknown>) : {};
}

function asArray(val: unknown): unknown[] {
  return Array.isArray(val) ? val : [];
}

function asNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeMediaType(raw: unknown, isVideo?: boolean): PostMediaType {
  const s = String(raw ?? "").toLowerCase();
  if (isVideo || s.includes("video") || s.includes("reel") || s.includes("clip")) {
    return "reel";
  }
  if (s.includes("sidecar") || s.includes("carousel") || s.includes("album")) {
    return "carousel";
  }
  return "image";
}

function toIsoTimestamp(raw: unknown): string {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw < 10_000_000_000 ? raw * 1000 : raw;
    return new Date(ms).toISOString();
  }
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

export function getEnvProviderStatus() {
  return {
    scrapecreators: Boolean(process.env.SCRAPECREATORS_API_KEY),
    apify: Boolean(process.env.APIFY_TOKEN),
    rapidapi: Boolean(process.env.RAPIDAPI_KEY),
    meta_graph: Boolean(process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID),
  };
}

export function getDefaultServerProvider(): Exclude<
  DataProviderId,
  "manual" | "csv_upload"
> {
  if (process.env.SCRAPECREATORS_API_KEY) return "scrapecreators";
  if (process.env.APIFY_TOKEN) return "apify";
  if (process.env.RAPIDAPI_KEY) return "rapidapi";
  if (process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID) return "meta_graph";
  return "demo";
}

function resolveKey(clientValue: string | undefined, envKey: string): string {
  return clientValue?.trim() || process.env[envKey]?.trim() || "";
}

async function fetchFromScrapeCreators(
  handle: string,
  apiKey: string
): Promise<InstagramProfileInput> {
  if (!apiKey) {
    throw createProviderError(
      "ScrapeCreators API key is missing. Add it in API Connectors or set SCRAPECREATORS_API_KEY in .env.local.",
      "MISSING_API_KEY",
      400
    );
  }

  const cacheKey = `sc:${handle}`;
  const cached = getCachedProfile(cacheKey);
  if (cached) return cached;

  const url = `https://api.scrapecreators.com/v1/instagram/profile?handle=${encodeURIComponent(handle)}`;
  const res = await fetch(url, {
    headers: { "x-api-key": apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(22_000),
    cache: "no-store",
  });

  const payload = asRecord(await res.json().catch(() => ({})));

  if (!res.ok || payload.error === "not_found" || payload.errorStatus === 404) {
    const msg =
      typeof payload.message === "string"
        ? payload.message
        : `ScrapeCreators returned HTTP ${res.status}`;
    throw createProviderError(
      res.status === 404 || payload.error === "not_found"
        ? `Instagram profile @${handle} was not found or is unavailable.`
        : `ScrapeCreators error (${res.status}): ${msg}`,
      res.status === 404 || payload.error === "not_found"
        ? "PROFILE_NOT_FOUND"
        : "PROVIDER_HTTP_ERROR",
      res.status === 404 || payload.error === "not_found"
        ? 404
        : res.status >= 500
          ? 502
          : res.status || 400
    );
  }

  const dataObj = asRecord(payload.data);
  const user = asRecord(dataObj.user ?? payload.user ?? payload);
  if (!user.username && !user.edge_followed_by && !user.follower_count) {
    throw createProviderError(
      `Profile @${handle} was not found via ScrapeCreators.`,
      "PROFILE_NOT_FOUND",
      404
    );
  }

  const creditsRemaining =
    typeof payload.credits_remaining === "number"
      ? payload.credits_remaining
      : undefined;

  const timelineMedia = asRecord(user.edge_owner_to_timeline_media);
  const rawEdges = asArray(timelineMedia.edges).map((e) => asRecord(asRecord(e).node ?? e));

  const extractedComments: CommentItem[] = [];

  const posts: InstagramPost[] = rawEdges.slice(0, 12).map((n, idx) => {
    const captionEdges = asArray(asRecord(n.edge_media_to_caption).edges);
    const firstCaptionNode = asRecord(asRecord(captionEdges[0]).node);
    const captionText =
      firstCaptionNode.text ??
      asRecord(n.caption).text ??
      (typeof n.caption === "string" ? n.caption : "");

    // ScrapeCreators exposes edge_media_preview_like.count (can be -1 when hidden)
    const rawPreviewLikes = asRecord(n.edge_media_preview_like).count;
    const rawLikedBy = asRecord(n.edge_liked_by).count;
    const rawLikes =
      rawPreviewLikes ?? rawLikedBy ?? n.like_count ?? n.likesCount ?? 0;
    const numericLikes = asNumber(rawLikes, 0);
    const likesHidden =
      Boolean(n.like_and_view_counts_disabled) || numericLikes < 0;

    const comments = asNumber(
      asRecord(n.edge_media_to_comment).count ??
        n.comment_count ??
        asRecord(n.edge_media_preview_comment).count ??
        n.commentsCount,
      0
    );

    const views = asNumber(
      n.video_view_count ?? n.play_count ?? n.viewsCount,
      0
    );

    const postId = String(n.id ?? n.shortcode ?? `sc-${idx}`);

    // Harvest embedded preview/parent comments (0 extra API credits!)
    const commentEdges = [
      ...asArray(asRecord(n.edge_media_preview_comment).edges),
      ...asArray(asRecord(n.edge_media_to_parent_comment).edges),
    ];
    const seenCommentIds = new Set<string>();
    for (const ce of commentEdges) {
      const cn = asRecord(asRecord(ce).node);
      const cid = String(cn.id ?? `${postId}-${extractedComments.length}`);
      const cText = typeof cn.text === "string" ? cn.text.trim() : "";
      const cUser = String(asRecord(cn.owner).username ?? "").trim();
      if (cText && cUser && !seenCommentIds.has(cid)) {
        seenCommentIds.add(cid);
        extractedComments.push({
          id: cid,
          postId,
          username: cUser,
          text: cText.slice(0, 260),
          timestamp: cn.created_at ? toIsoTimestamp(cn.created_at) : undefined,
        });
      }
    }

    return {
      id: postId,
      shortcode: n.shortcode ? String(n.shortcode) : undefined,
      type: normalizeMediaType(
        n.product_type ?? n.__typename ?? n.media_type,
        Boolean(n.is_video)
      ),
      likesCount: likesHidden ? 0 : Math.max(0, numericLikes),
      likesHidden,
      commentsCount: Math.max(0, comments),
      viewsCount: views > 0 ? views : undefined,
      timestamp: toIsoTimestamp(n.taken_at_timestamp ?? n.created_at ?? n.timestamp),
      caption: String(captionText).slice(0, 240),
      isSponsored: Boolean(n.is_paid_partnership || n.is_ad),
      thumbnailUrl:
        typeof n.thumbnail_src === "string"
          ? n.thumbnail_src
          : typeof n.display_url === "string"
            ? n.display_url
            : undefined,
      permalink:
        typeof n.url === "string"
          ? n.url
          : n.shortcode
            ? `https://instagram.com/p/${String(n.shortcode)}/`
            : undefined,
    };
  });

  // Extract related / lookalike profiles when Instagram returns them
  const relatedEdges = asArray(asRecord(user.edge_related_profiles).edges);
  const relatedProfiles: RelatedCreator[] = relatedEdges
    .slice(0, 8)
    .map((e) => {
      const node = asRecord(asRecord(e).node);
      return {
        username: String(node.username ?? "").trim(),
        fullName: String(node.full_name ?? node.username ?? "").trim(),
        avatarUrl:
          typeof node.profile_pic_url === "string"
            ? node.profile_pic_url
            : undefined,
        isVerified: Boolean(node.is_verified),
      };
    })
    .filter((r) => Boolean(r.username));

  const categoryRaw =
    user.category_name ||
    user.business_category_name ||
    user.overall_category_name ||
    (user.is_business_account ? "Business" : "Creator");

  const result: InstagramProfileInput = {
    username: String(user.username ?? handle),
    fullName: String(user.full_name ?? user.fullName ?? handle),
    bio: String(user.biography ?? user.bio ?? ""),
    avatarUrl:
      typeof user.profile_pic_url_hd === "string"
        ? user.profile_pic_url_hd
        : typeof user.profile_pic_url === "string"
          ? user.profile_pic_url
          : undefined,
    isVerified: Boolean(user.is_verified),
    isPrivate: Boolean(user.is_private),
    isBusiness: Boolean(user.is_business_account || user.is_professional_account),
    category: String(categoryRaw),
    businessEmail:
      typeof user.business_email === "string" && user.business_email.trim()
        ? user.business_email.trim()
        : undefined,
    externalUrl:
      typeof user.external_url === "string" && user.external_url.trim()
        ? user.external_url.trim()
        : undefined,
    followersCount: asNumber(
      asRecord(user.edge_followed_by).count ??
        user.follower_count ??
        user.followersCount
    ),
    followingCount: asNumber(
      asRecord(user.edge_follow).count ??
        user.following_count ??
        user.followingCount
    ),
    postsCount: asNumber(
      timelineMedia.count ?? user.media_count ?? user.postsCount ?? posts.length
    ),
    posts,
    commentSample:
      extractedComments.length > 0 ? extractedComments.slice(0, 40) : undefined,
    relatedProfiles,
    creditsRemaining,
    cached: false,
    dataSource: "scrapecreators",
    fetchedAt: new Date().toISOString(),
  };

  setCachedProfile(cacheKey, result);
  return result;
}

async function fetchFromApify(
  handle: string,
  token: string
): Promise<InstagramProfileInput> {
  if (!token) {
    throw createProviderError(
      "Apify API token is missing. Add it in API Connectors or set APIFY_TOKEN in .env.local.",
      "MISSING_API_KEY",
      400
    );
  }

  const cacheKey = `apify:${handle}`;
  const cached = getCachedProfile(cacheKey);
  if (cached) return cached;

  const endpoint = `https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ usernames: [handle] }),
    signal: AbortSignal.timeout(45_000),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw createProviderError(
      `Apify returned HTTP ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`,
      "PROVIDER_HTTP_ERROR",
      res.status >= 500 ? 502 : res.status
    );
  }

  const items = await res.json();
  const profile = asRecord(Array.isArray(items) ? items[0] : items);
  if (!profile.username || profile.error) {
    throw createProviderError(
      String(profile.errorDescription || `Profile @${handle} was not found via Apify.`),
      "PROFILE_NOT_FOUND",
      404
    );
  }

  const rawPosts = asArray(profile.latestPosts).map(asRecord);
  const posts: InstagramPost[] = rawPosts.slice(0, 12).map((p, idx) => {
    const views = asNumber(p.videoViewCount ?? p.videoPlayCount, 0);
    return {
      id: String(p.id ?? p.shortCode ?? `apify-${idx}`),
      shortcode: p.shortCode ? String(p.shortCode) : undefined,
      type: normalizeMediaType(p.type, p.type === "Video"),
      likesCount: Math.max(0, asNumber(p.likesCount)),
      commentsCount: Math.max(0, asNumber(p.commentsCount)),
      viewsCount: views > 0 ? views : undefined,
      timestamp: toIsoTimestamp(p.timestamp),
      caption: String(p.caption ?? "").slice(0, 240),
      thumbnailUrl: typeof p.displayUrl === "string" ? p.displayUrl : undefined,
      permalink:
        typeof p.url === "string"
          ? p.url
          : p.shortCode
            ? `https://instagram.com/p/${String(p.shortCode)}/`
            : undefined,
    };
  });

  const result: InstagramProfileInput = {
    username: String(profile.username ?? handle),
    fullName: String(profile.fullName ?? handle),
    bio: String(profile.biography ?? ""),
    avatarUrl:
      typeof profile.profilePicUrlHD === "string"
        ? profile.profilePicUrlHD
        : typeof profile.profilePicUrl === "string"
          ? profile.profilePicUrl
          : undefined,
    isVerified: Boolean(profile.verified),
    isPrivate: Boolean(profile.private),
    isBusiness: Boolean(profile.isBusinessAccount),
    category: String(profile.businessCategoryName ?? "Creator"),
    externalUrl:
      typeof profile.externalUrl === "string" ? profile.externalUrl : undefined,
    followersCount: asNumber(profile.followersCount),
    followingCount: asNumber(profile.followsCount),
    postsCount: asNumber(profile.postsCount ?? posts.length),
    posts,
    cached: false,
    dataSource: "apify",
    fetchedAt: new Date().toISOString(),
  };

  setCachedProfile(cacheKey, result);
  return result;
}

async function fetchFromRapidApi(
  handle: string,
  apiKey: string,
  host: string
): Promise<InstagramProfileInput> {
  if (!apiKey) {
    throw createProviderError(
      "RapidAPI key is missing. Add it in API Connectors or set RAPIDAPI_KEY in .env.local.",
      "MISSING_API_KEY",
      400
    );
  }

  const cleanHost = (host || "instagram-scraper-api2.p.rapidapi.com").replace(
    /^https?:\/\//,
    ""
  );
  const cacheKey = `rapid:${cleanHost}:${handle}`;
  const cached = getCachedProfile(cacheKey);
  if (cached) return cached;

  const headers = {
    "x-rapidapi-key": apiKey,
    "x-rapidapi-host": cleanHost,
    Accept: "application/json",
  };

  const infoUrl = `https://${cleanHost}/v1/info?username_or_id_or_url=${encodeURIComponent(handle)}`;
  const postsUrl = `https://${cleanHost}/v1/posts?username_or_id_or_url=${encodeURIComponent(handle)}`;

  const [infoRes, postsRes] = await Promise.all([
    fetch(infoUrl, { headers, signal: AbortSignal.timeout(20_000), cache: "no-store" }),
    fetch(postsUrl, { headers, signal: AbortSignal.timeout(20_000), cache: "no-store" }).catch(
      () => null
    ),
  ]);

  if (!infoRes.ok) {
    const text = await infoRes.text().catch(() => "");
    throw createProviderError(
      `RapidAPI (${cleanHost}) returned HTTP ${infoRes.status}${text ? `: ${text.slice(0, 180)}` : ""}`,
      "PROVIDER_HTTP_ERROR",
      infoRes.status >= 500 ? 502 : infoRes.status
    );
  }

  const infoPayload = asRecord(await infoRes.json());
  const user = asRecord(infoPayload.data ?? infoPayload);
  if (!user.username && !user.follower_count) {
    throw createProviderError(
      `Profile @${handle} not found on RapidAPI host ${cleanHost}.`,
      "PROFILE_NOT_FOUND",
      404
    );
  }

  let posts: InstagramPost[] = [];
  if (postsRes && postsRes.ok) {
    const postsPayload = asRecord(await postsRes.json().catch(() => null));
    const items = asArray(
      asRecord(postsPayload.data).items ?? postsPayload.items
    ).map(asRecord);
    posts = items.slice(0, 12).map((item, idx) => {
      const views = asNumber(
        item.play_count ?? item.view_count ?? item.video_view_count,
        0
      );
      const captionVal =
        asRecord(item.caption).text ??
        (typeof item.caption === "string" ? item.caption : "");
      return {
        id: String(item.id ?? item.code ?? `rapid-${idx}`),
        shortcode: item.code ? String(item.code) : undefined,
        type: normalizeMediaType(
          item.media_name ?? item.media_type,
          Boolean(item.is_video)
        ),
        likesCount: Math.max(0, asNumber(item.like_count)),
        commentsCount: Math.max(0, asNumber(item.comment_count)),
        viewsCount: views > 0 ? views : undefined,
        timestamp: toIsoTimestamp(item.taken_at),
        caption: String(captionVal).slice(0, 240),
        thumbnailUrl:
          typeof item.thumbnail_url === "string" ? item.thumbnail_url : undefined,
        permalink: item.code
          ? `https://instagram.com/p/${String(item.code)}/`
          : undefined,
      };
    });
  }

  const result: InstagramProfileInput = {
    username: String(user.username ?? handle),
    fullName: String(user.full_name ?? handle),
    bio: String(user.biography ?? ""),
    avatarUrl:
      typeof user.profile_pic_url_hd === "string"
        ? user.profile_pic_url_hd
        : typeof user.profile_pic_url === "string"
          ? user.profile_pic_url
          : undefined,
    isVerified: Boolean(user.is_verified),
    isPrivate: Boolean(user.is_private),
    isBusiness: Boolean(user.is_business),
    category: String(user.category ?? "Creator"),
    externalUrl:
      typeof user.external_url === "string" ? user.external_url : undefined,
    followersCount: asNumber(user.follower_count ?? user.followers_count),
    followingCount: asNumber(user.following_count),
    postsCount: asNumber(user.media_count ?? posts.length),
    posts,
    cached: false,
    dataSource: "rapidapi",
    fetchedAt: new Date().toISOString(),
  };

  setCachedProfile(cacheKey, result);
  return result;
}

async function fetchFromMetaGraph(
  handle: string,
  accessToken: string,
  igUserId: string
): Promise<InstagramProfileInput> {
  if (!accessToken || !igUserId) {
    throw createProviderError(
      "Meta Graph API requires both an Access Token and your Instagram Business Account ID.",
      "MISSING_API_KEY",
      400
    );
  }

  const cacheKey = `meta:${handle}`;
  const cached = getCachedProfile(cacheKey);
  if (cached) return cached;

  const fields = `business_discovery.username(${handle}){username,name,biography,profile_picture_url,followers_count,follows_count,media_count,website,media.limit(12){id,caption,like_count,comments_count,media_type,timestamp,permalink,thumbnail_url,media_url}}`;
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });

  const payload = asRecord(await res.json().catch(() => ({})));
  const errObj = asRecord(payload.error);
  if (!res.ok || Object.keys(errObj).length > 0) {
    const msg = String(
      errObj.error_user_msg ||
        errObj.message ||
        `Meta Graph API returned HTTP ${res.status}`
    );
    throw createProviderError(
      `${msg} (Note: Meta Business Discovery only supports public Business or Creator Instagram accounts.)`,
      "PROVIDER_HTTP_ERROR",
      res.status >= 500 ? 502 : 400
    );
  }

  const bd = asRecord(payload.business_discovery);
  if (!bd.username) {
    throw createProviderError(
      `Account @${handle} is not accessible via Meta Business Discovery (must be a public Business/Creator account).`,
      "PROFILE_NOT_FOUND",
      404
    );
  }

  const rawMedia = asArray(asRecord(bd.media).data).map(asRecord);
  const posts: InstagramPost[] = rawMedia.slice(0, 12).map((m, idx) => ({
    id: String(m.id ?? `meta-${idx}`),
    type: normalizeMediaType(m.media_type),
    likesCount: Math.max(0, asNumber(m.like_count)),
    commentsCount: Math.max(0, asNumber(m.comments_count)),
    timestamp: toIsoTimestamp(m.timestamp),
    caption: String(m.caption ?? "").slice(0, 240),
    thumbnailUrl:
      typeof m.thumbnail_url === "string"
        ? m.thumbnail_url
        : typeof m.media_url === "string"
          ? m.media_url
          : undefined,
    permalink: typeof m.permalink === "string" ? m.permalink : undefined,
  }));

  const result: InstagramProfileInput = {
    username: String(bd.username ?? handle),
    fullName: String(bd.name ?? handle),
    bio: String(bd.biography ?? ""),
    avatarUrl:
      typeof bd.profile_picture_url === "string"
        ? bd.profile_picture_url
        : undefined,
    isVerified: false,
    isPrivate: false,
    isBusiness: true,
    category: "Business / Creator",
    externalUrl: typeof bd.website === "string" ? bd.website : undefined,
    followersCount: asNumber(bd.followers_count),
    followingCount: asNumber(bd.follows_count),
    postsCount: asNumber(bd.media_count ?? posts.length),
    posts,
    cached: false,
    dataSource: "meta_graph",
    fetchedAt: new Date().toISOString(),
  };

  setCachedProfile(cacheKey, result);
  return result;
}

export async function fetchInstagramProfile(
  rawHandle: string,
  provider: Exclude<DataProviderId, "manual" | "csv_upload">,
  credentials?: Partial<ProviderCredentials>
): Promise<InstagramProfileInput> {
  const handle = normalizeInstagramHandle(rawHandle);
  if (!handle || !/^[a-z0-9._]{1,30}$/.test(handle)) {
    throw createProviderError(
      "Enter a valid Instagram username (letters, numbers, periods, or underscores — or paste an instagram.com profile URL).",
      "INVALID_HANDLE",
      400
    );
  }

  if (provider === "demo") {
    const found = DEMO_PROFILES_BY_HANDLE.get(handle);
    if (!found) {
      throw createProviderError(
        `@${handle} is not in the built-in Demo dataset. Switch to Live Mode (ScrapeCreators) or use Manual & CSV Audit.`,
        "DEMO_HANDLE_NOT_FOUND",
        404
      );
    }
    return { ...found, fetchedAt: new Date().toISOString() };
  }

  if (provider === "scrapecreators") {
    return fetchFromScrapeCreators(
      handle,
      resolveKey(credentials?.scrapecreatorsApiKey, "SCRAPECREATORS_API_KEY")
    );
  }

  if (provider === "apify") {
    return fetchFromApify(
      handle,
      resolveKey(credentials?.apifyToken, "APIFY_TOKEN")
    );
  }

  if (provider === "rapidapi") {
    return fetchFromRapidApi(
      handle,
      resolveKey(credentials?.rapidApiKey, "RAPIDAPI_KEY"),
      resolveKey(credentials?.rapidApiHost, "RAPIDAPI_HOST") ||
        "instagram-scraper-api2.p.rapidapi.com"
    );
  }

  if (provider === "meta_graph") {
    return fetchFromMetaGraph(
      handle,
      resolveKey(credentials?.metaAccessToken, "META_ACCESS_TOKEN"),
      resolveKey(credentials?.metaIgUserId, "META_IG_USER_ID")
    );
  }

  throw createProviderError(`Unsupported provider: ${provider}`, "INVALID_PROVIDER", 400);
}
