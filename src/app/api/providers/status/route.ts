import { NextResponse } from "next/server";
import { DEMO_PROFILE_SUMMARIES } from "@/lib/analytics/demo-profiles";
import {
  getDefaultServerProvider,
  getEnvProviderStatus,
} from "@/lib/providers/instagram-providers";

export async function GET() {
  return NextResponse.json({
    ok: true,
    defaultProvider: getDefaultServerProvider(),
    envConfigured: getEnvProviderStatus(),
    demoProfiles: DEMO_PROFILE_SUMMARIES,
  });
}
