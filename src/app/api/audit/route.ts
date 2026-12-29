import { NextResponse } from "next/server";
import { runInstagramAudit } from "@/lib/analytics/engine";
import { normalizeInstagramHandle } from "@/lib/analytics/format";
import {
  validateClientSamples,
  validateManualProfile,
} from "@/lib/analytics/validate-profile";
import type {
  CommentItem,
  DataProviderId,
  FollowerAccount,
  InstagramProfileInput,
  ProviderCredentials,
} from "@/lib/analytics/types";
import {
  fetchInstagramProfile,
  getDefaultServerProvider,
  type ProviderFetchError,
} from "@/lib/providers/instagram-providers";

interface LookupBody {
  mode: "lookup";
  handle: string;
  provider?: Exclude<DataProviderId, "manual" | "csv_upload">;
  credentials?: Partial<ProviderCredentials>;
  followerSample?: FollowerAccount[];
  commentSample?: CommentItem[];
}

interface ManualBody {
  mode: "manual";
  profile: InstagramProfileInput;
}

type AuditRequestBody = LookupBody | ManualBody;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AuditRequestBody;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, code: "BAD_REQUEST", error: "Invalid request payload." },
        { status: 400 }
      );
    }

    if (body.mode === "manual") {
      const validation = validateManualProfile(body.profile);
      if (!validation.ok) {
        return NextResponse.json(
          { ok: false, code: "INVALID_PROFILE", error: validation.error },
          { status: 400 }
        );
      }
      const p = body.profile;
      const cleanHandle = normalizeInstagramHandle(p?.username ?? "");
      if (!cleanHandle) {
        return NextResponse.json(
          { ok: false, code: "INVALID_HANDLE", error: "Username is required." },
          { status: 400 }
        );
      }
      if (!p.followersCount || p.followersCount < 1) {
        return NextResponse.json(
          {
            ok: false,
            code: "INVALID_METRICS",
            error: "Follower count must be greater than 0.",
          },
          { status: 400 }
        );
      }

      const normalized: InstagramProfileInput = {
        ...p,
        username: cleanHandle,
        fullName: p.fullName?.trim() || `@${cleanHandle}`,
        bio: p.bio?.trim() || "",
        posts: Array.isArray(p.posts) ? p.posts : [],
        followerSample: Array.isArray(p.followerSample) ? p.followerSample : undefined,
        commentSample: Array.isArray(p.commentSample) ? p.commentSample : undefined,
        dataSource:
          p.followerSample && p.followerSample.length > 0
            ? "csv_upload"
            : p.dataSource || "manual",
        fetchedAt: p.fetchedAt || new Date().toISOString(),
      };

      const report = runInstagramAudit(normalized);
      return NextResponse.json({ ok: true, report, rawProfile: normalized });
    }

    // Client-supplied samples go straight into the audit, so validate them
    // before spending a provider fetch on the profile.
    const sampleValidation = validateClientSamples(body);
    if (!sampleValidation.ok) {
      return NextResponse.json(
        { ok: false, code: "INVALID_PROFILE", error: sampleValidation.error },
        { status: 400 }
      );
    }

    const provider = body.provider ?? getDefaultServerProvider();
    const profile = await fetchInstagramProfile(
      body.handle ?? "",
      provider,
      body.credentials
    );

    const enriched: InstagramProfileInput = {
      ...profile,
      followerSample:
        body.followerSample && body.followerSample.length > 0
          ? body.followerSample
          : profile.followerSample,
      commentSample:
        body.commentSample && body.commentSample.length > 0
          ? body.commentSample
          : profile.commentSample,
    };

    const report = runInstagramAudit(enriched);
    return NextResponse.json({ ok: true, report, rawProfile: enriched });
  } catch (err) {
    const providerErr = err as ProviderFetchError;
    const status =
      typeof providerErr?.status === "number" && providerErr.status >= 400
        ? providerErr.status
        : 500;
    return NextResponse.json(
      {
        ok: false,
        code: providerErr?.code || "AUDIT_FAILED",
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error while auditing profile.",
      },
      { status }
    );
  }
}
