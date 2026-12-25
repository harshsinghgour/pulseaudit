import type { FollowerAccount } from "./types";

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (["true", "1", "yes", "y"].includes(v)) return true;
    if (["false", "0", "no", "n"].includes(v)) return false;
    // A blank cell means "unknown", not "no" - keep the caller's fallback
    // so a missing avatar value does not count as "no profile picture".
  }
  return fallback;
}

function parseIntSafe(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.round(value));
  if (typeof value === "string") {
    // IG export tools often abbreviate counts: "1.2k", "3.4M", "12K+".
    const match = value
      .trim()
      .replace(/[,\s]/g, "")
      .match(/^(\d+(?:\.\d+)?)([kmb])?\+?$/i);
    if (match) {
      const multiplier =
        match[2]?.toLowerCase() === "k"
          ? 1_000
          : match[2]?.toLowerCase() === "m"
            ? 1_000_000
            : match[2]?.toLowerCase() === "b"
              ? 1_000_000_000
              : 1;
      return Math.max(0, Math.round(Number(match[1]) * multiplier));
    }
  }
  return fallback;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses either a JSON array or CSV text of Instagram follower profiles.
 * Accepts common column aliases from IG export tools (Apify, PhantomBuster, IGExport, custom CSVs).
 */
export function parseFollowerSampleText(rawText: string): {
  followers: FollowerAccount[];
  error?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) return { followers: [], error: "Uploaded file is empty." };

  // JSON format
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr: Record<string, unknown>[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.followers)
          ? parsed.followers
          : [];
      if (arr.length === 0) {
        return {
          followers: [],
          error: "JSON must be an array of follower objects or have a 'followers' array.",
        };
      }
      const followers: FollowerAccount[] = arr
        // Skip null / non-object entries instead of failing the whole import.
        .filter((item) => item !== null && typeof item === "object")
        .slice(0, 2000)
        .map((item, idx) => ({
          username: String(
            item.username ?? item.handle ?? item.user_name ?? `follower_${idx + 1}`
          ).replace(/^@/, ""),
          fullName: String(item.fullName ?? item.full_name ?? item.name ?? ""),
          hasProfilePic: parseBool(
            item.hasProfilePic ??
              item.has_profile_pic ??
              item.has_avatar ??
              // Only infer from profile_pic_url when the field is present;
              // a missing field means "unknown", not "no profile picture".
              (item.profile_pic_url ? true : undefined),
            true
          ),
          bio: String(item.bio ?? item.biography ?? ""),
          followersCount: parseIntSafe(
            item.followersCount ?? item.followers_count ?? item.followers ?? 0
          ),
          followingCount: parseIntSafe(
            item.followingCount ?? item.following_count ?? item.following ?? 0
          ),
          postsCount: parseIntSafe(
            item.postsCount ?? item.posts_count ?? item.posts ?? item.media_count ?? 0
          ),
          isPrivate: parseBool(item.isPrivate ?? item.is_private, false),
          isVerified: parseBool(item.isVerified ?? item.is_verified, false),
        }))
        .filter((f) => Boolean(f.username));

      if (followers.length === 0) {
        return {
          followers: [],
          error: "JSON must be an array of follower objects or have a 'followers' array.",
        };
      }
      return { followers };
    } catch {
      return { followers: [], error: "Invalid JSON syntax in follower sample." };
    }
  }

  // CSV format
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      followers: [],
      error: "CSV must include a header row and at least one follower row.",
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, "")
  );

  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  const colUsername = findCol(["username", "handle", "user_name", "user", "account"]);
  const colFullName = findCol(["fullname", "full_name", "name", "displayname"]);
  const colAvatar = findCol(["hasprofilepic", "has_profile_pic", "hasavatar", "avatar", "profilepic"]);
  const colBio = findCol(["bio", "biography", "description"]);
  const colFollowers = findCol(["followers", "followerscount", "followers_count", "follower_count"]);
  const colFollowing = findCol(["following", "followingcount", "following_count", "follows"]);
  const colPosts = findCol(["posts", "postscount", "posts_count", "media_count", "mediacount"]);
  const colPrivate = findCol(["isprivate", "is_private", "private"]);
  const colVerified = findCol(["isverified", "is_verified", "verified"]);

  if (colUsername === -1) {
    return {
      followers: [],
      error:
        "CSV header must contain a 'username' (or 'handle') column. Download the template to check the format.",
    };
  }

  const followers: FollowerAccount[] = [];
  for (let i = 1; i < Math.min(lines.length, 2001); i++) {
    const cols = splitCsvLine(lines[i]);
    const username = (cols[colUsername] ?? "").replace(/^@/, "").trim();
    if (!username) continue;

    followers.push({
      username,
      fullName: colFullName >= 0 ? cols[colFullName] ?? "" : "",
      hasProfilePic: colAvatar >= 0 ? parseBool(cols[colAvatar], true) : true,
      bio: colBio >= 0 ? cols[colBio] ?? "" : "",
      followersCount: colFollowers >= 0 ? parseIntSafe(cols[colFollowers], 0) : 0,
      followingCount: colFollowing >= 0 ? parseIntSafe(cols[colFollowing], 0) : 0,
      postsCount: colPosts >= 0 ? parseIntSafe(cols[colPosts], 0) : 0,
      isPrivate: colPrivate >= 0 ? parseBool(cols[colPrivate], false) : false,
      isVerified: colVerified >= 0 ? parseBool(cols[colVerified], false) : false,
    });
  }

  if (followers.length === 0) {
    return { followers: [], error: "No valid follower rows could be parsed from the CSV." };
  }

  return { followers };
}

export const SAMPLE_FOLLOWER_CSV = `username,full_name,has_profile_pic,bio,followers_count,following_count,posts_count,is_private,is_verified
priya.travels,Priya Nair,true,Weekend coffee & street photography,640,480,74,false,false
alex_designstudio,Alex Carter,true,Brand designer in Austin,2850,610,132,false,false
user_9482710,,false,,4,1890,0,false,false
crypto_signals889,FX Signals,false,DM for promo & crypto signals make $500 daily,19,2410,0,false,false
samira.bakes,Samira Patel,true,Home baker & sourdough lover,312,390,45,true,false
mass_follow_shopper,Rohan Verma,true,Fashion deals & giveaways,145,2840,28,false,false
bot_7738291,,false,,2,960,0,false,false
kieran.fitness,Kieran Cole,true,Hybrid athlete & marathon coach,14200,520,218,false,true
ananya_reads,Ananya Rao,true,Bookstagram & cozy cafes,520,410,63,false,false
promo_acct_5521,,false,Free followers click link below,11,1640,0,false,false
devon.films,Devon Brooks,true,DP & colorist,3420,890,91,false,false
mia.daily.vibes,Mia Lopez,true,NYC thrift finds,290,340,39,true,false`;
