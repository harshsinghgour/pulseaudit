// Validation for client-supplied audit payloads.
//
// The audit engine assumes well-typed input: it calls .trim() on usernames,
// reads numeric fields directly, and iterates post/sample entries. Anything
// malformed that reaches it either throws (surfacing as a 500) or turns into
// NaN in the report. These helpers check the shape up front so the API route
// can answer 400 instead. They never mutate the payload - a valid payload
// passes through exactly as sent, extra fields included.

export type ValidationResult = { ok: true } | { ok: false; error: string };

const OK: ValidationResult = { ok: true };

function fail(error: string): ValidationResult {
  return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

// Optional fields may be absent, but when present they must have the type
// the engine and UI expect.
function checkOptional(
  obj: Record<string, unknown>,
  field: string,
  kind: "string" | "boolean" | "number",
  where: string
): ValidationResult {
  const value = obj[field];
  if (value === undefined) return OK;
  const valid =
    kind === "string"
      ? typeof value === "string"
      : kind === "boolean"
        ? typeof value === "boolean"
        : isFiniteNumber(value);
  return valid ? OK : fail(`${where}.${field} must be a ${kind}.`);
}

function checkOptionals(
  obj: Record<string, unknown>,
  fields: Record<string, "string" | "boolean" | "number">,
  where: string
): ValidationResult {
  for (const [field, kind] of Object.entries(fields)) {
    const result = checkOptional(obj, field, kind, where);
    if (!result.ok) return result;
  }
  return OK;
}

const POST_TYPES = new Set(["reel", "carousel", "image"]);

function validatePost(entry: unknown, index: number): ValidationResult {
  const where = `profile.posts[${index}]`;
  if (!isRecord(entry)) return fail(`${where} must be an object.`);
  // likesCount may be negative: the engine treats that as hidden likes.
  if (!isFiniteNumber(entry.likesCount)) {
    return fail(`${where}.likesCount must be a number.`);
  }
  if (!isFiniteNumber(entry.commentsCount)) {
    return fail(`${where}.commentsCount must be a number.`);
  }
  if (entry.type !== undefined && !POST_TYPES.has(entry.type as string)) {
    return fail(`${where}.type must be "reel", "carousel" or "image".`);
  }
  return checkOptionals(
    entry,
    {
      id: "string",
      shortcode: "string",
      timestamp: "string",
      caption: "string",
      thumbnailUrl: "string",
      permalink: "string",
      viewsCount: "number",
      likesHidden: "boolean",
      isSponsored: "boolean",
    },
    where
  );
}

export function validateFollowerSample(sample: unknown): ValidationResult {
  if (!Array.isArray(sample)) return fail("followerSample must be an array.");
  for (let i = 0; i < sample.length; i++) {
    const entry: unknown = sample[i];
    const where = `followerSample[${i}]`;
    if (!isRecord(entry)) return fail(`${where} must be an object.`);
    if (typeof entry.username !== "string" || entry.username.trim() === "") {
      return fail(`${where}.username must be a non-empty string.`);
    }
    if (typeof entry.hasProfilePic !== "boolean") {
      return fail(`${where}.hasProfilePic must be a boolean.`);
    }
    for (const field of ["followersCount", "followingCount", "postsCount"]) {
      if (!isFiniteNumber(entry[field])) {
        return fail(`${where}.${field} must be a number.`);
      }
    }
    const optional = checkOptionals(
      entry,
      {
        fullName: "string",
        bio: "string",
        isPrivate: "boolean",
        isVerified: "boolean",
      },
      where
    );
    if (!optional.ok) return optional;
  }
  return OK;
}

export function validateCommentSample(sample: unknown): ValidationResult {
  if (!Array.isArray(sample)) return fail("commentSample must be an array.");
  for (let i = 0; i < sample.length; i++) {
    const entry: unknown = sample[i];
    const where = `commentSample[${i}]`;
    if (!isRecord(entry)) return fail(`${where} must be an object.`);
    if (typeof entry.username !== "string" || entry.username.trim() === "") {
      return fail(`${where}.username must be a non-empty string.`);
    }
    if (typeof entry.text !== "string") {
      return fail(`${where}.text must be a string.`);
    }
    const optional = checkOptionals(
      entry,
      { id: "string", postId: "string", timestamp: "string" },
      where
    );
    if (!optional.ok) return optional;
  }
  return OK;
}

// Client-supplied samples can arrive with a lookup request too, so they are
// validated separately from the manual profile.
export function validateClientSamples(body: {
  followerSample?: unknown;
  commentSample?: unknown;
}): ValidationResult {
  if (body.followerSample !== undefined) {
    const result = validateFollowerSample(body.followerSample);
    if (!result.ok) return result;
  }
  if (body.commentSample !== undefined) {
    const result = validateCommentSample(body.commentSample);
    if (!result.ok) return result;
  }
  return OK;
}

export function validateManualProfile(profile: unknown): ValidationResult {
  if (!isRecord(profile)) return fail("profile must be an object.");
  if (typeof profile.username !== "string") {
    return fail("profile.username must be a string.");
  }
  if (!isFiniteNumber(profile.followersCount)) {
    return fail("profile.followersCount must be a number.");
  }
  for (const field of ["followingCount", "postsCount"]) {
    if (!isFiniteNumber(profile[field]) || (profile[field] as number) < 0) {
      return fail(`profile.${field} must be a number of 0 or more.`);
    }
  }

  const optional = checkOptionals(
    profile,
    {
      fullName: "string",
      bio: "string",
      avatarUrl: "string",
      avatarColor: "string",
      category: "string",
      businessEmail: "string",
      externalUrl: "string",
      dataSource: "string",
      fetchedAt: "string",
      isVerified: "boolean",
      isPrivate: "boolean",
      isBusiness: "boolean",
      cached: "boolean",
      creditsRemaining: "number",
    },
    "profile"
  );
  if (!optional.ok) return optional;

  if (profile.posts !== undefined) {
    if (!Array.isArray(profile.posts)) {
      return fail("profile.posts must be an array.");
    }
    for (let i = 0; i < profile.posts.length; i++) {
      const result = validatePost(profile.posts[i], i);
      if (!result.ok) return result;
    }
  }

  if (
    profile.relatedProfiles !== undefined &&
    (!Array.isArray(profile.relatedProfiles) ||
      profile.relatedProfiles.some((entry) => !isRecord(entry)))
  ) {
    return fail("profile.relatedProfiles must be an array of objects.");
  }

  return validateClientSamples(profile);
}
