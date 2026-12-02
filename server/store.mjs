import { DatabaseSync } from "node:sqlite";
import { mkdir, readFile, writeFile, copyFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { settings, content, docs } from "./seed.mjs";
export const root = path.resolve(import.meta.dirname, "..");
export const data = path.resolve(root, process.env.DATA_DIR || ".local");
await mkdir(path.join(data, "uploads"), { recursive: true });
export const db = new DatabaseSync(path.join(data, "content.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,kind TEXT NOT NULL,status TEXT NOT NULL,data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,updated TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS records_kind_status ON records(kind,status);
 CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY,data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,hash TEXT NOT NULL,role TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,csrf TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS changes(id INTEGER PRIMARY KEY,record_id TEXT,actor TEXT,action TEXT,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS login_attempts(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset INTEGER NOT NULL);`);
const now = () => new Date().toISOString();
export const parse = (r) =>
  r
    ? { ...JSON.parse(r.data), revision: r.revision, updated: r.updated }
    : null;
export const all = (kind, published = false) =>
  db
    .prepare(
      "SELECT * FROM records WHERE kind=?" +
        (published ? " AND status='published'" : "") +
        " ORDER BY updated DESC,id ASC",
    )
    .all(kind)
    .map(parse);
export const get = (id) =>
  parse(db.prepare("SELECT * FROM records WHERE id=?").get(id));
export function save(value, expected, actor = "local-seed") {
  const old = get(value.id);
  if (old && expected !== old.revision)
    throw Object.assign(
      new Error("This item changed in another session. Reload before saving."),
      { status: 409 },
    );
  const revision = (old?.revision || 0) + 1;
  const updated = now();
  db.prepare(
    "INSERT INTO records(id,kind,status,data,revision,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,status=excluded.status,data=excluded.data,revision=excluded.revision,updated=excluded.updated",
  ).run(
    value.id,
    value.kind,
    value.status,
    JSON.stringify(value),
    revision,
    updated,
  );
  db.prepare(
    "INSERT INTO changes(record_id,actor,action,created) VALUES(?,?,?,?)",
  ).run(value.id, actor, old ? "update" : "create", updated);
  return get(value.id);
}
if (!db.prepare("SELECT id FROM config WHERE id=1").get()) {
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO config(id,data) VALUES(1,?)").run(
      JSON.stringify(settings),
    );
    for (const r of [
      ...content,
      ...JSON.parse(
        await readFile(path.join(root, "seed/residents.json"), "utf8"),
      ),
    ])
      save(r);
    for (const r of JSON.parse(
      await readFile(path.join(root, "seed/media.json"), "utf8"),
    ))
      save({
        ...r,
        kind: "media",
        mediaKind: r.kind,
        permission: r.status === "published",
      });
    for (const [id, title, category, file, pages, description] of docs) {
      const source = path.resolve(root, "../documents", file),
        target = path.join(root, "seed/media", file);
      const sourceInfo = await stat(source).catch(() => null),
        info = sourceInfo || (await stat(target).catch(() => null));
      if (id !== "trust-deed" && sourceInfo) await copyFile(source, target);
      save({
        id: "document-" + id,
        kind: "documents",
        slug: id,
        title,
        category,
        file: id === "trust-deed" ? "" : file,
        legacy: file,
        pages,
        bytes: info?.size || 0,
        body: description,
        status: id === "trust-deed" ? "draft" : "published",
        permission: id !== "trust-deed",
      });
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function config() {
  const r = db.prepare("SELECT * FROM config WHERE id=1").get();
  return { ...JSON.parse(r.data), revision: r.revision };
}
export function publicContent() {
  const s = config();
  delete s.revision;
  if (!s.donationsVerified)
    for (const k of [
      "accountNumber",
      "ifsc",
      "accountName",
      "qr",
      "milaap",
      "gofundme",
    ])
      delete s[k];
  const clean = (r) => {
    const x = { ...r };
    for (const key of [
      "permission",
      "revision",
      "source",
      "sha256",
      "file",
      "legacy",
      "showName",
      "showPhoto",
      "internalNotes",
      "approval",
      "pendingDraft",
    ])
      delete x[key];
    return x;
  };
  const pages = all("pages", true).map(clean);
  const events = all("events", true)
    .map(clean)
    .sort(
      (a, b) =>
        Number(!!b.featured) - Number(!!a.featured) ||
        (b.date || "").localeCompare(a.date || "") ||
        a.title.localeCompare(b.title),
    );
  const people = all("people", true)
    .filter((r) => r.permission && r.showName)
    .map((r) => clean({ ...r, cover: r.showPhoto ? r.cover : "" }));
  const documents = all("documents", true).map((r) => ({
    ...clean(r),
    url: "/documents/" + r.slug + "/file",
  }));
  const media = all("media", true).map((m) => ({
    id: m.id,
    alt: m.alt || m.title,
    width: m.width,
    height: m.height,
    mediaKind: m.mediaKind,
    variants: (m.variants || []).map((v) => v.width),
  }));
  return { settings: s, pages, events, people, documents, media };
}
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export const passwordHash = (p, s) => scryptSync(p, s, 64).toString("hex");
export function passwordMatches(p, u) {
  const a = Buffer.from(passwordHash(p, u.salt), "hex");
  const b = Buffer.from(u.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export function addUser(email, password) {
  const salt = randomBytes(16).toString("hex");
  const id = randomBytes(16).toString("hex");
  db.prepare(
    "INSERT INTO users(id,email,salt,hash,role) VALUES(?,?,?,?,?)",
  ).run(
    id,
    email.toLowerCase().trim(),
    salt,
    passwordHash(password, salt),
    "admin",
  );
  return id;
}
export function session(req) {
  const token = (req.headers.cookie || "").match(
    /(?:^|; )amma_session=([a-f0-9]+)/,
  )?.[1];
  if (!token) return null;
  return db
    .prepare(
      "SELECT u.id,u.email,u.role,s.csrf FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>?",
    )
    .get(digest(token), Date.now());
}
export function newSession(id) {
  const token = randomBytes(32).toString("hex");
  const csrf = randomBytes(24).toString("hex");
  db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  db.prepare(
    "INSERT INTO sessions(hash,user_id,expires,csrf) VALUES(?,?,?,?)",
  ).run(digest(token), id, Date.now() + 8 * 3600000, csrf);
  return { token, csrf };
}
