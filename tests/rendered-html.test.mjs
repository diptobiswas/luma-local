import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the Luma local editor shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Luma — Local RAW Editor<\/title>/i);
  assert.match(html, /Local RAW studio/);
  assert.match(html, /Choose ARW folder/);
  assert.match(html, /Processed entirely on your device/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("frontend advertises only formats and controls the backend supports", async () => {
  const [page, editor, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/editor.ts", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /\(arw\|jpe\?g\|png\)/i);
  assert.match(page, /luma-exports\.zip/);
  assert.match(page, /\/api\/sessions\/\$\{encodeURIComponent\(sessionId\)\}\/export/);
  assert.doesNotMatch(page, /webp|tiff/i);
  assert.doesNotMatch(editor, /sharpness/i);
  assert.doesNotMatch(packageJson, /react-loading-skeleton|drizzle/i);
  assert.match(page, /Only this photo/);
  assert.match(page, /Crop horizontal position/);
  assert.match(editor, /crop: normalizeCrop/);
});
