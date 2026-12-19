import { NextResponse } from "next/server";
import type { DataProviderId, ProviderCredentials } from "@/lib/analytics/types";
import {
  fetchInstagramProfile,
  type ProviderFetchError,
} from "@/lib/providers/instagram-providers";

export async function POST(request: Request) {
  const started = Date.now();
  try {
    const body = (await request.json()) as {
      provider: Exclude<DataProviderId, "manual" | "csv_upload">;
      testHandle?: string;
      credentials?: Partial<ProviderCredentials>;
    };

    const testHandle =
      body.provider === "demo"
        ? "maya.minimal"
        : body.testHandle?.trim() || "instagram";

    const profile = await fetchInstagramProfile(
      testHandle,
      body.provider,
      body.credentials
    );

    return NextResponse.json({
      ok: true,
      latencyMs: Date.now() - started,
      message: `Connected! Fetched @${profile.username} (${profile.followersCount.toLocaleString()} followers, ${profile.posts.length} recent posts).`,
    });
  } catch (err) {
    const pErr = err as ProviderFetchError;
    return NextResponse.json(
      {
        ok: false,
        latencyMs: Date.now() - started,
        code: pErr?.code || "CONNECTION_FAILED",
        error: err instanceof Error ? err.message : "Connection test failed.",
      },
      { status: typeof pErr?.status === "number" ? pErr.status : 400 }
    );
  }
}
