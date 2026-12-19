import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";

function checkCache(response, immutable = false) {
  assert.equal(response.headers.get("cache-control"),
    immutable ? "private, max-age=31536000, immutable" : "no-store");
  if (immutable) assert.equal(response.headers.get("vary"), "Cookie");
  return response;
}

test("private data, conflict protection, file round-trip and persistence", async (ctx) => {
  const dir = mkdtempSync(join(tmpdir(), "roam-test-"));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const password = randomBytes(20).toString("hex");
  let server,
    session = "";
  ctx.after(async () => {
    if (server?.exitCode === null && server.signalCode === null) {
      server.kill();
      await once(server, "exit");
    }
    rmSync(dir, { recursive: true, force: true });
  });
  async function start() {
    server = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: port,
        DATA_DIR: dir,
        ROAM_PASSWORD: password,
        SECURE_COOKIE: "0",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(server.stdout, "data");
  }
  const call = (path, method = "GET", body, auth = true, headers = {}) =>
    fetch("http://127.0.0.1:" + port + path, {
      method,
      body,
      headers: { "X-Roam": "1", Cookie: auth ? session : "", ...headers },
    });
  async function login() {
    const r = await call("/api/login", "POST", password);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("set-cookie"), /HttpOnly/);
    session = r.headers.get("set-cookie").split(";")[0];
  }
  await start();
  assert.equal((await call("/healthz")).status, 200);
  assert.equal((await call("/api/trips")).status, 401);
  assert.equal((await call("/api/login", "POST", "wrong")).status, 401);
  await login();
  assert.equal((await fetch("http://127.0.0.1:" + port + "/api/trips", {
    method: "PUT", headers: { Cookie: session }, body: "{}",
  })).status, 403);
  assert.equal((await call("/api/files", "POST", "abc")).status, 415);
  for (const endpoint of ["/api/roam-journal", "/api/memories", "/api/journal-film"])
    assert.equal((await call(endpoint, "GET", undefined, false)).status, 401);
  assert.equal((await call("/api/journal-film", "POST", "<script>bad()</script>")).status, 404);
  const setup = await call("/api/roam-journal");
  checkCache(setup);
  checkCache(await call("/"));
  assert.equal(setup.status, 200);
  assert.match(setup.headers.get("content-security-policy"), /sha256-/);
  assert.match(await setup.text(), /Roam-Journal\.html/);
  const file = (await (await call("/api/files", "POST", "%PDF-test")).json())
    .file;
  const url = "/api/files/" + file;
  assert.equal(checkCache(await call(url, "GET", undefined, false)).status, 401);
  const trips = [
    {
      id: "t",
      name: "Test",
      days: [{ city: "Example", date: "2030-01-01" }],
      events: [],
      costs: [],
      docs: [{ day: 0, id: "d", file }, { day: 0, id: "copy", file }],
    },
  ];
  const put = (rev) =>
    call("/api/trips", "PUT", JSON.stringify({ rev, trips }));
  const docs = trips[0].docs;
  docs.push({ id: "missing", day: 0, file: "0".repeat(64) });
  assert.equal((await put(0)).status, 400);
  docs.pop();
  assert.deepEqual(await checkCache(await call("/api/trips")).json(), { rev: 0, trips: [] });
  const lock = new DatabaseSync(join(dir, "roam.sqlite"));
  try {
    lock.exec("BEGIN IMMEDIATE");
    const write = put(0);
    await delay(150);
    lock.exec("COMMIT");
    assert.equal((await write).status, 200);
  } finally {
    lock.close();
  }
  assert.equal((await put(0)).status, 409);
  server.kill();
  await once(server, "exit");
  // Exercise the album storage with a synthetic shell, without a real film.
  writeFileSync(join(dir, "Roam-Journal.html"),
    "<style></style><script>(()=>{function nh(){}function Cc(){}R1();})();</script>");
  await start();
  assert.equal((await call("/api/trips")).status, 401);
  await login();
  assert.deepEqual(await checkCache(await call("/api/trips")).json(), { rev: 1, trips });
  const attachment = checkCache(await call(url), true);
  assert.equal(attachment.headers.get("content-disposition"), "attachment");
  assert.equal(await attachment.text(), "%PDF-test");
  docs.pop();
  assert.equal((await put(1)).status, 200);
  assert.equal((await call(url)).status, 200);
  trips[0].docs = [];
  assert.equal((await put(2)).status, 200);
  assert.equal(checkCache(await call(url)).status, 404);
  const root = "/api/memories";
  const animation = root + "/animation";
  const edits = { 2: { style: 5, hold: 3.5 }, 3: { style: 1, camera: "eye" } };
  assert.equal((await call(animation, "GET", undefined, false)).status, 401);
  assert.equal((await call(animation, "PUT", "{}", false)).status, 401);
  assert.equal((await call(animation, "PUT", JSON.stringify(edits))).status, 200);
  assert.equal((await call(animation, "PUT", JSON.stringify({ 2: null, 3: {style:99} }))).status, 400);
  assert.deepEqual(await (await call(animation)).json(), edits);
  const entry = { id: "a".repeat(32), k: 1, at: 0.4, taken: "", note: "", order: 1 };
  const photo = root + "/" + entry.id;
  const jpg = Buffer.from("ffd8ff00ffd9", "hex");
  const pack = Buffer.concat([Buffer.from(JSON.stringify(entry) + "\n" + jpg.length + "\n"), jpg, jpg]);
  assert.match(await (await call("/api/roam-journal")).text(), /scene-search/);
  assert.equal((await call(root, "POST", pack.subarray(0, -1))).status, 415);
  assert.equal((await call(root, "POST", pack)).status, 201);
  assert.equal((await call(root, "POST", pack)).status, 409);
  entry.k = 3;
  entry.note = "A <caption>";
  assert.equal((await call(photo, "PUT", JSON.stringify(entry))).status, 200);
  server.kill();
  await once(server, "exit");
  await start();
  assert.equal((await call(photo)).status, 401);
  await login();
  assert.deepEqual(await checkCache(await call(root)).json(), [entry]);
  assert.deepEqual(await checkCache(await call(animation)).json(), edits);
  assert.equal((await call(animation, "PUT", JSON.stringify({ 2: null }))).status, 200);
  assert.deepEqual(await (await call(animation)).json(), { 3: edits[3] });
  const patch = (changes, headers) =>
    call(animation, "PATCH", JSON.stringify(changes), true, headers);
  assert.equal((await call(animation, "PATCH", "{}", false)).status, 401);
  assert.equal((await patch({ 3: { style: 2 }, 4: { unknown: null } })).status, 400);
  const merged = { ...edits[3], hold: 2 };
  assert.deepEqual((await (await patch({ 3: { hold: 2 } })).json()).updated, { 3: merged });
  await patch({ 3: { camera: null } });
  const backup = { 3: { camera: "ride", style: 4, hold: 10 } };
  assert.equal((await patch(backup, { "X-Roam-Fill": "1" })).status, 200);
  assert.deepEqual(await (await call(animation)).json(), { 3: { ...merged, camera: "ride" } });
  await patch({ 3: { camera: null, style: null, hold: null } });
  assert.deepEqual(await (await call(animation)).json(), {});
  for (const path of [photo, photo + "/small"]) {
    assert.equal(checkCache(await call(path, "GET", undefined, false)).status, 401);
    assert.deepEqual(Buffer.from(await checkCache(await call(path), true).arrayBuffer()), jpg);
  }
  assert.equal((await call(photo, "DELETE")).status, 200);
  assert.equal(checkCache(await call(photo)).status, 404);
  await call("/api/logout", "POST");
  assert.equal((await call("/api/trips")).status, 401);
});
