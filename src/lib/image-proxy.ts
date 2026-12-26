// Helpers for the /api/image-proxy route.
//
// The proxy only fetches Instagram CDN images. Two rules keep it from
// becoming an open proxy:
// - every URL, including each redirect hop, must be https on an allowed
//   Instagram host suffix (fetch follows redirects by default, so an
//   allowed host could otherwise bounce the request anywhere), and
// - responses are capped in size so a huge upstream file cannot exhaust
//   memory on the server.

export const ALLOWED_HOST_SUFFIXES = [
  ".cdninstagram.com",
  ".fbcdn.net",
  ".instagram.com",
];

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_REDIRECTS = 3;

export function isAllowedInstagramImageUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export type ImageProxyResult =
  | { ok: true; bytes: ArrayBuffer; contentType: string }
  | { ok: false; status: 400 | 404 | 413 | 415 | 502 };

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Fetch an allowed Instagram image, validating the URL again on every
 * redirect hop and refusing oversized or non-image responses.
 */
export async function fetchAllowedImage(
  rawUrl: string,
  fetchFn: FetchFn = fetch
): Promise<ImageProxyResult> {
  let url = rawUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!url || !isAllowedInstagramImageUrl(url)) {
      return { ok: false, status: 400 };
    }

    let upstream: Response;
    try {
      upstream = await fetchFn(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PulseAuditImageProxy/1.0)",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return { ok: false, status: 502 };
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get("location");
      if (!location) return { ok: false, status: 502 };
      // Resolve relative redirects, then let the loop re-validate the
      // target host before following it.
      try {
        url = new URL(location, url).toString();
      } catch {
        return { ok: false, status: 502 };
      }
      continue;
    }

    if (!upstream.ok) {
      return { ok: false, status: 404 };
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return { ok: false, status: 415 };
    }

    const declaredLength = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
      return { ok: false, status: 413 };
    }

    let bytes: ArrayBuffer;
    try {
      bytes = await upstream.arrayBuffer();
    } catch {
      return { ok: false, status: 502 };
    }
    if (bytes.byteLength > MAX_IMAGE_BYTES) {
      return { ok: false, status: 413 };
    }

    return { ok: true, bytes, contentType };
  }

  // Redirect chain longer than MAX_REDIRECTS.
  return { ok: false, status: 502 };
}
