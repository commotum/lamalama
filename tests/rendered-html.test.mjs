import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${pathname}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Lama Lama replica shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Creative digital agency — Lama Lama<\/title>/i);
  assert.match(html, /class="replica-shell is-dark"/);
  assert.match(html, /class="ll-header replica-header"/);
  assert.match(html, /class="replica-loader/);
  assert.match(html, /src="\/Showreel\.mp4"/);
  assert.match(html, /nav:\{"pathname":"\/"/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Building your site/i);
});

test("ships a complete localized source-page and media inventory", async () => {
  const pageManifest = JSON.parse(
    await readFile(new URL("../public/source-pages/manifest.json", import.meta.url), "utf8"),
  );
  const mediaManifest = JSON.parse(
    await readFile(new URL("../public/source-media/manifest.json", import.meta.url), "utf8"),
  );

  assert.equal(pageManifest.routeCount, 91);
  assert.equal(pageManifest.failureCount, 0);
  assert.equal(pageManifest.routes.length, 91);
  assert.equal(mediaManifest.pageCount, 91);
  assert.equal(mediaManifest.mediaCount, 277);
  assert.equal(mediaManifest.failureCount, 0);
  assert.ok(mediaManifest.totalBytes > 20_000_000);

  for (const entry of pageManifest.routes) {
    const fragmentUrl = new URL(`../public${entry.file}`, import.meta.url);
    const fragment = await readFile(fragmentUrl, "utf8");
    assert.match(fragment.trim(), /^<main\b/i, entry.route);
    assert.match(fragment, /\bid="page"/, entry.route);
  }

  for (const asset of ["Showreel.mp4", "home-hero.mp4", "favicon.ico"]) {
    await access(new URL(`../public/${asset}`, import.meta.url));
  }
});
