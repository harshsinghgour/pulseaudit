import { NextResponse } from "next/server";
import { fetchAllowedImage } from "@/lib/image-proxy";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url") ?? "";

  const result = await fetchAllowedImage(url);
  if (!result.ok) {
    if (result.status === 400) {
      return NextResponse.json(
        { error: "Invalid or disallowed image URL." },
        { status: 400 }
      );
    }
    return new NextResponse(null, { status: result.status });
  }

  return new NextResponse(result.bytes, {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
