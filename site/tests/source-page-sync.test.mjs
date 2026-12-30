import assert from "node:assert/strict";
import test from "node:test";
import { normalizeMain } from "../scripts/sync-source-pages.mjs";

test("source capture preserves Bunny video identity with a browser-native rendition", () => {
  const hls = "https://vz-example.b-cdn.net/video-id/playlist.m3u8";
  const source = `<html><body><main id="page"><video autoplay muted data-src="${hls}" style="opacity: 0"></video></main></body></html>`;
  const normalized = normalizeMain(source);

  assert.match(normalized, new RegExp(`data-source-hls="${hls}"`));
  assert.match(
    normalized,
    /src="https:\/\/vz-example\.b-cdn\.net\/video-id\/play_720p\.mp4"/,
  );
  assert.match(normalized, /preload="metadata" loop muted playsinline/);
  assert.doesNotMatch(normalized, /Showreel\.mp4/);
  assert.doesNotMatch(normalized, /opacity:\s*0/);
});

test("source capture uses the local placeholder only when no source exists", () => {
  const normalized = normalizeMain(
    "<main id=\"page\"><video class=\"decorative\"></video></main>",
  );
  assert.match(normalized, /src="\/Showreel\.mp4"/);
});
