import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = (file) => readFileSync(new URL("./public/" + file, import.meta.url), "utf8");

// Exercise the same classic scripts served to browsers, without a DOM dependency.
function app() {
  const noop = () => {};
  const element = { showModal: noop };
  return runInNewContext(source("app.js") + `
    ({downloadName, cachedWeather, weatherCache, weatherKey,
      openAttachment(doc) {
        trips = [{ docs: [doc] }];
        view(doc.id);
        return modal.innerHTML;
      }
    })`, {
    window: { addEventListener: noop },
    navigator: {}, localStorage: {},
    document: { body: { append: noop }, documentElement: {}, querySelector: () => element, addEventListener: noop },
    fetch: async () => Response.json({ trips: [], rev: 0 }),
    Date, Response,
  });
}

test("attachment dialog escapes its title exactly once", () => {
  const html = app().openAttachment({
    id: "doc", file: "a".repeat(64), mime: "application/pdf",
    title: 'A & B "seat" <ticket>.pdf',
  });
  assert.ok(html.includes("<h2>A &amp; B &quot;seat&quot; &lt;ticket&gt;.pdf</h2>"));
  assert.ok(html.includes('download="A &amp; B _seat_ _ticket_.pdf"'));
});

test("download names are safe, preserve matching extensions and handle JPEG aliases", () => {
  const { downloadName } = app();
  for (const [name, mime, expected] of [
    ["ticket.PDF", "application/pdf", "ticket.PDF"],
    ["x.JpEg", "image/jpeg", "x.JpEg"],
    ["x.JPG", "image/jpeg", "x.JPG"],
    ["x.webp ", "image/webp", "x.webp"],
    ["x.png", "image/png", "x.png"],
    ["a/b\\c:d*e?f\"g<h>i|j", "application/pdf", "a_b_c_d_e_f_g_h_i_j.pdf"],
    ["photo", "image/jpeg", "photo.jpg"],
    ["...", "image/png", "Roam.png"],
  ]) assert.equal(downloadName(name, mime), expected);
});

test("weather is scoped to coordinates and date, and expired entries disappear", () => {
  const { cachedWeather, weatherCache, weatherKey } = app();
  const d = { lat: 1, lng: 2, date: "2030-01-10" };
  const key = weatherKey(d);
  weatherCache.set(key, { html: "sun", expires: Date.now() + 60_000 });
  assert.equal(cachedWeather({ ...d }), "sun");
  for (const delta of [{ lat: 2 }, { lng: 3 }, { date: "2030-01-11" }])
    assert.notEqual(cachedWeather({ ...d, ...delta }), "sun");
  weatherCache.get(key).expires = Date.now();
  assert.notEqual(cachedWeather(d), "sun");
  assert.equal(weatherCache.size, 0);
});

test("shell serves stale data before refresh, survives outages and never intercepts APIs", async () => {
  const origin = "https://example.test";
  const handlers = {};
  const storage = new Map();
  let network;
  runInNewContext(source("sw.js"), {
    URL, location: { origin },
    self: { addEventListener: (key, fn) => { handlers[key] = fn; } },
    caches: { open: async () => ({
      match: async (req) => storage.get(req.url)?.clone(),
      put: async (req, response) => storage.set(req.url, response),
    }) },
    fetch: () => network,
  });
  function request(path, method = "GET") {
    const event = {
      request: new Request(new URL(path, origin), { method }),
      respondWith(task) { this.result = task; },
      waitUntil(task) { this.background = task; },
    };
    handlers.fetch(event);
    return event;
  }
  for (const path of ["/api/trips", "/api/roam-journal", "/api/memories", "https://other.test/app.js"])
    assert.equal(request(path).result, undefined);
  assert.equal(request("/", "POST").result, undefined);
  network = Promise.resolve(new Response("first"));
  const miss = request("/app.js");
  assert.equal(await (await miss.result).text(), "first");
  await miss.background;
  const pending = Promise.withResolvers();
  network = pending.promise;
  const hit = request("/app.js");
  assert.equal(await (await hit.result).text(), "first");
  pending.resolve(new Response("second"));
  await hit.background;
  network = Promise.resolve(new Response("error", { status: 503 }));
  const failure = request("/app.js");
  await failure.background;
  network = Promise.reject(new Error("offline"));
  const offline = request("/app.js");
  assert.equal(await (await offline.result).text(), "second");
  await offline.background;
});
