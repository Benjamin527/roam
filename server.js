import { journalHandler } from "./public/journal/server.mjs";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const password = process.env.ROAM_PASSWORD || "";
if (password.length < 16) throw Error("ROAM_PASSWORD 至少需要 16 个字符");
const dir = process.env.DATA_DIR || "data";
process.umask(0o077);
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(join(dir, "roam.sqlite"));
db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT);
 INSERT OR IGNORE INTO state VALUES(1,0,'[]');
 CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, mime TEXT, bytes BLOB, created INTEGER);
`);
const media = {
  "/": "text/html",
  "/style.css": "text/css",
  "/app.js": "text/javascript",
  "/sw.js": "text/javascript",
  "/icon.svg": "image/svg+xml",
  "/bay.svg": "image/svg+xml",
  "/manifest.webmanifest": "application/manifest+json",
};
const assets = new Map(
  Object.keys(media).map((k) => [
    k,
    readFileSync(
      new URL("./public" + (k === "/" ? "/index.html" : k), import.meta.url),
    ),
  ]),
);
const sessions = new Map(),
  attempts = [];
const digest = (value) => createHash("sha256").update(value).digest();
const expected = digest(password);
const ttl = 7 * 86400;
const token = () => randomBytes(32).toString("hex");
const secure = process.env.SECURE_COOKIE === "1" ? "; Secure" : "";
const cookie = (id, t) =>
  "roam=" + id + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + t + secure;
function fail(status, message) {
  throw Object.assign(Error(message), { status });
}
async function read(req, max) {
  if (Number(req.headers["content-length"]) > max) fail(413, "内容过大");
  let n = 0;
  const data = [];
  for await (const chunk of req) {
    n += chunk.length;
    if (n > max) fail(413, "内容过大");
    data.push(chunk);
  }
  return Buffer.concat(data);
}
function validate(trips, files) {
  if (!Array.isArray(trips) || trips.length > 100) return false;
  const ids = new Set();
  for (const t of trips) {
    if (
      !t ||
      typeof t.name !== "string" ||
      !t.name.trim() ||
      !Array.isArray(t.days) ||
      !t.days.length ||
      t.days.length > 366
    )
      return false;
    if (![t.events, t.costs, t.docs].every(Array.isArray)) return false;
    for (const item of [t, ...t.events, ...t.costs, ...t.docs]) {
      if (
        !item ||
        typeof item.id !== "string" ||
        !/^[-a-zA-Z0-9]{1,80}$/.test(item.id) ||
        ids.has(item.id)
      )
        return false;
      ids.add(item.id);
      if (item !== t && (!Number.isInteger(item.day) || !t.days[item.day]))
        return false;
    }
    if (
      !t.days.every(
        (d) =>
          d && typeof d.city === "string" && /^\d{4}-\d\d-\d\d$/.test(d.date),
      )
    )
      return false;
    if (
      !t.costs.every(
        (c) => isFinite(c.amount * c.rate) && c.amount > 0 && c.rate > 0,
      )
    )
      return false;
    for (const { file } of t.docs) {
      if (typeof file !== "string" || !/^[0-9a-f]{64}$/.test(file)) return false;
      files.add(file);
    }
  }
  return true;
}
// One bound parameter also handles lists larger than SQLite's variable limit.
const findFiles = db.prepare(
  "SELECT id FROM files WHERE id IN (SELECT value FROM json_each(?))",
);
function cacheBinary(res) {
  res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
  res.setHeader("Vary", "Cookie");
}
const journal = journalHandler({db,dir,fail,read,cacheBinary});
const server = http.createServer(async (req, res) => {
  const send = (code, body, type = "application/json") => {
    res.writeHead(code, { "Content-Type": type });
    res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const now = Date.now(),
    path = req.url,
    method = req.method;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self' https://api.open-meteo.com",
  );
  try {
    if (method === "GET" && path === "/healthz")
      return send(200, { ok: !!db.prepare("SELECT rev FROM state").get() });
    if (method === "GET" && assets.has(path))
      return send(200, assets.get(path), media[path] + "; charset=utf-8");
    if (!path.startsWith("/api/")) return send(404, {});
    if (method !== "GET" && req.headers["x-roam"] !== "1") return send(403, {});
    const sid = (req.headers.cookie || "").match(
      /(?:^|;\s*)roam=([a-f0-9]{64})/,
    )?.[1];
    if (path === "/api/login" && method === "POST") {
      while (attempts.length && attempts[0] < now - 60000) attempts.shift();
      if (attempts.length >= 12) fail(429, "尝试次数过多，请稍后再试");
      const input = await read(req, 1024);
      if (!timingSafeEqual(digest(input), expected)) {
        attempts.push(now);
        fail(401, "密码不正确");
      }
      for (const [key, until] of sessions)
        if (until <= now) sessions.delete(key);
      const id = token();
      sessions.set(id, now + ttl * 1000);
      res.setHeader("Set-Cookie", cookie(id, ttl));
      return send(200, { ok: true });
    }
    if (path === "/api/logout" && method === "POST") {
      sessions.delete(sid);
      res.setHeader("Set-Cookie", cookie("", 0));
      return send(200, { ok: true });
    }
    if (!(sessions.get(sid) > now)) fail(401, "请重新登录");
    if (path === "/api/roam-journal" || path === "/api/memories" || path.startsWith("/api/memories/"))
      return await journal(req, res, send);
    if (path === "/api/trips" && method === "GET") {
      const { rev, body } = db.prepare("SELECT * FROM state").get();
      return send(200, { rev, trips: JSON.parse(body) });
    }
    if (path === "/api/trips" && method === "PUT") {
      const { rev, trips } = JSON.parse(
        (await read(req, 4 * 1024 ** 2)).toString(),
      );
      const keep = new Set();
      if (!Number.isSafeInteger(rev) || !validate(trips, keep))
        fail(400, "行程格式有误");
      db.exec("BEGIN IMMEDIATE");
      try {
        const old = JSON.parse(db.prepare("SELECT body FROM state").get().body);
        if (keep.size && findFiles.all(JSON.stringify([...keep])).length !== keep.size)
          fail(400, "行程格式有误");
        const result = db
          .prepare("UPDATE state SET rev=rev+1,body=? WHERE rev=?")
          .run(JSON.stringify(trips), rev);
        if (!result.changes) fail(409, "其他设备已更新，请刷新后重试");
        const del = db.prepare("DELETE FROM files WHERE id=?");
        for (const doc of old.flatMap((t) => t.docs))
          if (!keep.has(doc.file)) del.run(doc.file);
        db.prepare(
          "DELETE FROM files WHERE created<? AND id NOT IN (SELECT json_extract(d.value,'$.file') FROM state, json_each(state.body) t, json_each(t.value,'$.docs') d)",
        ).run(now - 86400000);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return send(200, { rev: rev + 1 });
    }
    if (path === "/api/files" && method === "POST") {
      const b = await read(req, 10 * 1024 ** 2);
      const mime =
        b.subarray(0, 5).toString() === "%PDF-"
          ? "application/pdf"
          : b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
            ? "image/png"
            : b.subarray(0, 3).toString("hex") === "ffd8ff"
              ? "image/jpeg"
              : b.subarray(0, 4).toString() === "RIFF" &&
                  b.subarray(8, 12).toString() === "WEBP"
                ? "image/webp"
                : null;
      if (!mime) fail(415, "仅支持 PDF、JPEG、PNG 和 WebP");
      const id = token();
      db.prepare("INSERT INTO files VALUES(?,?,?,?)").run(id, mime, b, now);
      return send(201, { file: id, mime });
    }
    if (method === "GET" && /^\/api\/files\/[a-f0-9]{64}$/.test(path)) {
      const row = db
        .prepare("SELECT * FROM files WHERE id=?")
        .get(path.slice(11));
      if (!row) fail(404, "找不到附件");
      if (row.mime === "application/pdf")
        res.setHeader("Content-Disposition", "attachment");
      cacheBinary(res);
      return send(200, Buffer.from(row.bytes), row.mime);
    }
    send(404, {});
  } catch (e) {
    const code = e.status || (e instanceof SyntaxError ? 400 : 500);
    if (code === 500) console.error(e);
    send(code, {
      error: e.status ? e.message : "请求失败，请检查数据或服务器",
    });
  }
});
server.requestTimeout = 60000;
server.listen(
  Number(process.env.PORT || 8080),
  process.env.HOST || "127.0.0.1",
  () => console.log("Roam ready"),
);
