import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fetchAllowedImage,
  isAllowedInstagramImageUrl,
  MAX_IMAGE_BYTES,
} from "../src/lib/image-proxy.ts";

const ALLOWED = "https://scontent.cdninstagram.com/v/t51.2885-19/pic.jpg";
const ALLOWED_2 = "https://scontent.xx.fbcdn.net/v/t51.2885-19/pic.jpg";

function imageResponse(body = "jpeg-bytes", headers: Record<string, string> = {}) {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "image/jpeg", ...headers },
  });
}

function redirectResponse(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

test("only https URLs on allowed Instagram host suffixes pass", () => {
  assert.equal(isAllowedInstagramImageUrl(ALLOWED), true);
  assert.equal(isAllowedInstagramImageUrl(ALLOWED_2), true);
  assert.equal(
    isAllowedInstagramImageUrl("https://www.instagram.com/pic.jpg"),
    true
  );
  // Lookalike hosts, plain http and junk are all refused.
  assert.equal(
    isAllowedInstagramImageUrl("https://evilcdninstagram.com/pic.jpg"),
    false
  );
  assert.equal(
    isAllowedInstagramImageUrl("https://cdninstagram.com.evil.example/pic.jpg"),
    false
  );
  assert.equal(
    isAllowedInstagramImageUrl("http://scontent.cdninstagram.com/pic.jpg"),
    false
  );
  assert.equal(isAllowedInstagramImageUrl("not a url"), false);
  assert.equal(isAllowedInstagramImageUrl(""), false);
});

test("a disallowed URL is refused without any upstream fetch", async () => {
  let calls = 0;
  const result = await fetchAllowedImage("https://evil.example/pic.jpg", async () => {
    calls += 1;
    return imageResponse();
  });
  assert.deepEqual(result, { ok: false, status: 400 });
  assert.equal(calls, 0);
});

test("an allowed image is returned with its content type", async () => {
  const result = await fetchAllowedImage(ALLOWED, async () => imageResponse());
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.contentType, "image/jpeg");
    assert.equal(new TextDecoder().decode(result.bytes), "jpeg-bytes");
  }
});

test("a redirect to another allowed host is followed", async () => {
  const seen: string[] = [];
  const result = await fetchAllowedImage(ALLOWED, async (url) => {
    seen.push(url);
    return url === ALLOWED ? redirectResponse(ALLOWED_2) : imageResponse();
  });
  assert.equal(result.ok, true);
  assert.deepEqual(seen, [ALLOWED, ALLOWED_2]);
});

test("a redirect to a disallowed host is blocked, not followed", async () => {
  const seen: string[] = [];
  const result = await fetchAllowedImage(ALLOWED, async (url) => {
    seen.push(url);
    return redirectResponse("https://169.254.169.254/latest/meta-data/");
  });
  assert.deepEqual(result, { ok: false, status: 400 });
  // The disallowed target was never requested.
  assert.deepEqual(seen, [ALLOWED]);
});

test("an endless redirect chain gives up with 502", async () => {
  let calls = 0;
  const result = await fetchAllowedImage(ALLOWED, async () => {
    calls += 1;
    return redirectResponse(ALLOWED_2);
  });
  assert.deepEqual(result, { ok: false, status: 502 });
  assert.ok(calls <= 5);
});

test("non-image and oversized responses are refused", async () => {
  const html = await fetchAllowedImage(ALLOWED, async () =>
    imageResponse("<html></html>", { "content-type": "text/html" })
  );
  assert.deepEqual(html, { ok: false, status: 415 });

  const declared = await fetchAllowedImage(ALLOWED, async () =>
    imageResponse("small", { "content-length": String(MAX_IMAGE_BYTES + 1) })
  );
  assert.deepEqual(declared, { ok: false, status: 413 });

  const actual = await fetchAllowedImage(ALLOWED, async () =>
    new Response(new Uint8Array(MAX_IMAGE_BYTES + 1), {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    })
  );
  assert.deepEqual(actual, { ok: false, status: 413 });
});

test("upstream failures map to 404 or 502", async () => {
  const missing = await fetchAllowedImage(
    ALLOWED,
    async () => new Response(null, { status: 404 })
  );
  assert.deepEqual(missing, { ok: false, status: 404 });

  const down = await fetchAllowedImage(ALLOWED, async () => {
    throw new Error("network down");
  });
  assert.deepEqual(down, { ok: false, status: 502 });
});
