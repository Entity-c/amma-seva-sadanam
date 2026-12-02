import { readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  db,
  root,
  data,
  all,
  get,
  save,
  config,
  publicContent,
  session,
  newSession,
  digest,
  passwordMatches,
  addUser,
} from "./store.mjs";
const kinds = ["pages", "events", "people", "documents", "media"];
const reply = (res, status, value) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(value));
};
export async function body(req, limit = 20 * 1024 * 1024) {
  let parts = [],
    length = 0;
  for await (const p of req) {
    length += p.length;
    if (length > limit)
      throw Object.assign(new Error("Maximum upload size is 20 MB."), {
        status: 413,
      });
    parts.push(p);
  }
  return Buffer.concat(parts);
}
function cookie(token, req) {
  return `amma_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${req.socket.encrypted || process.env.PUBLIC_ORIGIN?.startsWith("https://") ? "; Secure" : ""}`;
}
function mediaVisible(m) {
  if (m.status !== "published") return false;
  if (m.id === "logo") return true;
  for (const kind of ["pages", "events", "people"])
    for (const r of all(kind, true)) {
      if (kind === "people" && (!r.permission || !r.showPhoto)) continue;
      if (
        r.cover === m.id ||
        r.gallery?.includes(m.id) ||
        r.video === "/media/" + m.id
      )
        return true;
    }
  return config().donationsVerified && config().qr === m.id;
}
const error = (message, status = 400) =>
  Object.assign(new Error(message), { status });
function auth(req) {
  const u = session(req);
  if (!u) throw error("Please sign in to continue.", 401);
  return u;
}
export async function route(
  req,
  res,
  url,
  { dev = false, editorEnabled = false } = {},
) {
  const p = url.pathname;
  if (
    !p.startsWith("/api/") &&
    !p.startsWith("/media/") &&
    !p.startsWith("/_files/") &&
    !/^\/documents\/[^/]+\/file$/.test(p)
  )
    return false;
  try {
    if (!editorEnabled && p.startsWith("/api/") && p !== "/api/content") {
      reply(res, 404, { error: "Not found." });
      return true;
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      if (req.headers.origin !== url.origin)
        throw error("Request origin is not allowed.", 403);
      if (
        !["/api/login", "/api/dev-login"].includes(p) &&
        req.headers["x-csrf-token"] !== auth(req).csrf
      )
        throw error("Reload and try again.", 403);
    }
    if (p === "/api/content" && req.method === "GET") {
      reply(res, 200, publicContent());
      return true;
    }
    if (p === "/api/session" && req.method === "GET") {
      reply(res, 200, { user: session(req), localPreview: dev });
      return true;
    }
    if (p === "/api/dev-login" && req.method === "POST" && dev) {
      let u = db
        .prepare("SELECT id FROM users WHERE email=?")
        .get("preview@ammasevasadanam.local");
      if (!u)
        u = {
          id: addUser(
            "preview@ammasevasadanam.local",
            randomUUID() + randomUUID(),
          ),
        };
      const s = newSession(u.id);
      res.setHeader("Set-Cookie", cookie(s.token, req));
      reply(res, 200, { ok: true });
      return true;
    }
    if (p === "/api/login" && req.method === "POST") {
      const { email: inputEmail, password } = JSON.parse(
        (await body(req, 12000)).toString(),
      );
      const email = String(inputEmail).toLowerCase().trim();
      const key = digest((req.socket.remoteAddress || "") + "\n" + email);
      const a = db.prepare("SELECT * FROM login_attempts WHERE key=?").get(key);
      if (a && a.reset > Date.now() && a.count >= 8)
        throw error("Too many attempts. Try again in 15 minutes.", 429);
      const u = db.prepare("SELECT * FROM users WHERE email=?").get(email);
      if (!u || !passwordMatches(String(password), u)) {
        db.prepare(
          "INSERT INTO login_attempts(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset<? THEN 1 ELSE count+1 END,reset=CASE WHEN reset<? THEN excluded.reset ELSE reset END",
        ).run(key, Date.now() + 900000, Date.now(), Date.now());
        throw error("The email or password is incorrect.", 401);
      }
      db.prepare("DELETE FROM login_attempts WHERE key=?").run(key);
      const s = newSession(u.id);
      res.setHeader("Set-Cookie", cookie(s.token, req));
      reply(res, 200, { ok: true });
      return true;
    }
    if (p === "/api/logout" && req.method === "POST") {
      const t = (req.headers.cookie || "").match(
        /amma_session=([a-f0-9]+)/,
      )?.[1];
      if (t) db.prepare("DELETE FROM sessions WHERE hash=?").run(digest(t));
      res.setHeader(
        "Set-Cookie",
        "amma_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
      );
      reply(res, 200, { ok: true });
      return true;
    }
    if (p === "/api/admin/records" && req.method === "GET") {
      auth(req);
      const k = url.searchParams.get("kind");
      if (!kinds.includes(k)) throw error("Choose a content type.");
      reply(res, 200, all(k));
      return true;
    }
    if (p === "/api/admin/history" && req.method === "GET") {
      auth(req);
      reply(
        res,
        200,
        db
          .prepare(
            "SELECT c.record_id,c.actor,c.action,c.created,COALESCE(json_extract(r.data,'$.title'),c.record_id) as title FROM changes c LEFT JOIN records r ON r.id=c.record_id ORDER BY c.id DESC LIMIT 20",
          )
          .all(),
      );
      return true;
    }
    if (p === "/api/admin/settings") {
      const u = auth(req);
      if (req.method === "GET") reply(res, 200, config());
      else if (req.method === "PUT") {
        const v = JSON.parse((await body(req, 100000)).toString());
        const old = config();
        if (v.revision !== old.revision)
          throw error("Settings changed. Reload before saving.", 409);
        const next = { ...old };
        for (const k of Object.keys(old))
          if (k !== "revision" && k in v) next[k] = v[k];
        for (const k of [
          "facebook",
          "youtube",
          "directions",
          "milaap",
          "gofundme",
        ])
          if (next[k] && !String(next[k]).startsWith("https://"))
            throw error("Links must use https://");
        if (
          !Array.isArray(next.budget) ||
          next.budget.length > 30 ||
          next.budget.some(
            (r) =>
              !r.label ||
              !Number.isFinite(r.amount) ||
              r.amount < 0 ||
              !["monthly", "annual"].includes(r.cadence),
          )
        )
          throw error(
            "Check the labels, non-negative INR amounts and frequency for each budget line.",
          );
        if (
          next.donationsVerified &&
          (!next.accountName || !next.accountNumber || !next.ifsc)
        )
          throw error("Complete the verified bank details first.");
        db.prepare(
          "UPDATE config SET data=?,revision=revision+1 WHERE id=1",
        ).run(JSON.stringify(next));
        db.prepare(
          "INSERT INTO changes(record_id,actor,action,created) VALUES(?,?,?,?)",
        ).run("settings", u.email, "update", new Date().toISOString());
        reply(res, 200, config());
      } else throw error("Method not allowed", 405);
      return true;
    }
    if (p === "/api/admin/records" && req.method === "PUT") {
      const u = auth(req),
        v = JSON.parse((await body(req, 180000)).toString());
      if (
        !kinds.includes(v.kind) ||
        typeof v.title !== "string" ||
        !v.title.trim() ||
        v.title.length > 180
      )
        throw error("A title of 1-180 characters is required.");
      if (!["draft", "published", "archived"].includes(v.status))
        throw error("Choose draft, published or archived.");
      for (const key of [
        "title",
        "slug",
        "subtitle",
        "mobileSubtitle",
        "body",
        "category",
        "eyebrow",
        "alt",
        "caption",
        "role",
        "video",
        "transcript",
      ])
        if (
          v[key] != null &&
          (typeof v[key] !== "string" || v[key].length > 60000)
        )
          throw error("Check the text in " + key + ".");
      if (
        v.gallery != null &&
        (!Array.isArray(v.gallery) ||
          v.gallery.length > 100 ||
          v.gallery.some((id) => typeof id !== "string"))
      )
        throw error("Choose up to 100 valid gallery images.");
      if (
        v.date &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) ||
          isNaN(Date.parse(v.date)) ||
          new Date(v.date).toISOString().slice(0, 10) !== v.date)
      )
        throw error("Choose a valid event date.");
      if (v.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug))
        throw error("Use lowercase words separated by hyphens in the URL.");
      if (["events", "documents"].includes(v.kind) && !v.slug)
        throw error("Add a URL slug before saving.");
      if (v.slug && all(v.kind).some((r) => r.id !== v.id && r.slug === v.slug))
        throw error("Another item already uses this URL.");
      if (
        v.video &&
        !/^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)/.test(
          v.video,
        ) &&
        !/^\/media\/[a-z0-9-]+$/.test(v.video)
      )
        throw error("Use a YouTube link or choose an uploaded video.");
      if (
        v.status === "published" &&
        ["events", "people", "documents", "media"].includes(v.kind) &&
        !v.permission
      )
        throw error("Confirm publication permission before publishing.");
      if (v.kind === "documents" && v.status === "published" && !v.file)
        throw error("Upload a reviewed public PDF before publishing.");
      if (
        v.status === "published" &&
        ["pages", "events", "people"].includes(v.kind)
      ) {
        const images = [
          ...(v.gallery || []),
          ...(v.cover && (v.kind !== "people" || v.showPhoto) ? [v.cover] : []),
        ];
        if (
          images.some(
            (id) =>
              get(id)?.kind !== "media" || get(id)?.status !== "published",
          )
        )
          throw error(
            "Approve the selected photos in Media before publishing this content.",
          );
        if (
          v.video?.startsWith("/media/") &&
          get(v.video.slice(7))?.status !== "published"
        )
          throw error("Approve the selected video in Media first.");
      }
      const current = v.id ? get(v.id) : null;
      if (current && current.kind !== v.kind)
        throw error("This item belongs to another content type.");
      if (current && ["documents", "pages"].includes(v.kind))
        v.slug = current.slug;
      if (v.kind === "media" && !current?.file)
        throw error("Upload a file before saving this media item.");
      if (v.kind === "media" && current) {
        v.file = current.file;
        v.variants = current.variants;
        v.mediaKind = current.mediaKind;
        v.type = current.type;
        v.bytes = current.bytes;
        v.width = current.width;
        v.height = current.height;
      }
      if (
        v.kind === "documents" &&
        v.file &&
        !(await stat(
          path.join(root, "seed/media", path.basename(v.file)),
        ).catch(() => null)) &&
        !(await stat(path.join(data, "uploads", path.basename(v.file))).catch(
          () => null,
        ))
      )
        throw error("The file is unavailable. Upload it again.");
      if (
        v.kind === "media" &&
        v.mediaKind === "image" &&
        v.status === "published" &&
        !String(v.alt || "").trim()
      )
        throw error("Add an image description before publishing.");
      v.id = current?.id || randomUUID();
      v.title = v.title.trim();
      db.exec("BEGIN IMMEDIATE");
      try {
        if (v.kind === "people" && v.status === "archived" && current?.cover) {
          const portrait = get(current.cover);
          if (portrait?.kind === "media" && portrait.status === "published")
            save(
              { ...portrait, status: "archived" },
              portrait.revision,
              u.email,
            );
        }
        const result =
          current?.status === "published" && v.status === "draft"
            ? save({ ...current, pendingDraft: v }, v.revision, u.email)
            : save({ ...v, pendingDraft: undefined }, v.revision, u.email);
        if (v.kind === "events" && v.status === "published" && v.featured)
          for (const e of all("events").filter(
            (e) => e.id !== v.id && e.featured,
          ))
            save({ ...e, featured: false }, e.revision, u.email);
        db.exec("COMMIT");
        reply(res, 200, result);
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return true;
    }
    if (p === "/api/admin/upload" && req.method === "POST") {
      const u = auth(req),
        bytes = await body(req);
      const request = new Request(url, {
        method: "POST",
        headers: { "Content-Type": req.headers["content-type"] },
        body: bytes,
      });
      const form = await request.formData(),
        f = form.get("file");
      if (!f || !f.arrayBuffer || !f.size) throw error("Choose a file.");
      const b = Buffer.from(await f.arrayBuffer());
      let type, ext, mediaKind;
      if (b.subarray(0, 5).toString() === "%PDF-") {
        type = "application/pdf";
        ext = "pdf";
        mediaKind = "pdf";
      } else if (b[0] === 255 && b[1] === 216 && b[2] === 255) {
        type = "image/jpeg";
        ext = "jpg";
        mediaKind = "image";
      } else if (
        b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ) {
        type = "image/png";
        ext = "png";
        mediaKind = "image";
      } else if (
        b.subarray(0, 4).toString() === "RIFF" &&
        b.subarray(8, 12).toString() === "WEBP"
      ) {
        type = "image/webp";
        ext = "webp";
        mediaKind = "image";
      } else if (b.subarray(4, 8).toString() === "ftyp") {
        type = "video/mp4";
        ext = "mp4";
        mediaKind = "video";
      } else throw error("Upload JPEG, PNG, WebP, PDF or MP4.");
      const id = randomUUID(),
        file = id + "." + ext;
      await writeFile(path.join(data, "uploads", file), b, { flag: "wx" });
      reply(
        res,
        200,
        save(
          {
            id,
            kind: "media",
            mediaKind,
            title: f.name,
            alt: "",
            caption: "",
            status: "draft",
            permission: false,
            file,
            type,
            bytes: b.length,
            variants: [],
          },
          undefined,
          u.email,
        ),
      );
      return true;
    }
    if (
      p.startsWith("/media/") ||
      p.startsWith("/_files/") ||
      /^\/documents\/[^/]+\/file$/.test(p)
    ) {
      if (!["GET", "HEAD"].includes(req.method))
        throw error("Method not allowed", 405);
      let file, type;
      if (p.startsWith("/media/")) {
        const m = get(p.slice(7));
        if (
          !m ||
          m.kind !== "media" ||
          (!mediaVisible(m) && !(editorEnabled && session(req)))
        )
          throw error("Media not found.", 404);
        file =
          m.variants?.find((v) => v.width === Number(url.searchParams.get("w")))
            ?.file || m.file;
        type = m.type || "image/webp";
      } else {
        const d = p.startsWith("/_files/")
          ? all("documents").find((d) => d.legacy === p.split("/").at(-1))
          : all("documents").find((d) => d.slug === p.split("/")[2]);
        if (
          !d ||
          (d.status !== "published" && !(editorEnabled && session(req))) ||
          !d.file
        )
          throw error("Document not available. Please contact the home.", 404);
        if (p.startsWith("/_files/")) {
          res.writeHead(301, {
            Location: "/documents/" + d.slug + "/file",
            "Cache-Control": "no-store",
          });
          res.end();
          return true;
        }
        file = d.file;
        type = "application/pdf";
      }
      const name = path.basename(file);
      let location = path.join(data, "uploads", name);
      if (!(await stat(location).catch(() => null)))
        location = path.join(root, "seed/media", name);
      const b = await readFile(location);
      const headers = {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Accept-Ranges": "bytes",
        "Content-Disposition": `${url.searchParams.has("download") ? "attachment" : "inline"}; filename="${name}"`,
      };
      const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      let start = 0,
        end = b.length - 1,
        status = 200;
      if (range) {
        start = Number(range[1]);
        end = range[2] ? Math.min(Number(range[2]), end) : end;
        if (start > end) {
          res.writeHead(416, { "Content-Range": `bytes */${b.length}` });
          res.end();
          return true;
        }
        status = 206;
        headers["Content-Range"] = `bytes ${start}-${end}/${b.length}`;
      }
      headers["Content-Length"] = end - start + 1;
      res.writeHead(status, headers);
      res.end(req.method === "HEAD" ? undefined : b.subarray(start, end + 1));
      return true;
    }
    reply(res, 404, { error: "This endpoint was not found." });
    return true;
  } catch (e) {
    const status = e.status || (e instanceof SyntaxError ? 400 : 500);
    reply(res, status, {
      error:
        status >= 500
          ? "Content is temporarily unavailable. Please try again or contact the home."
          : e.message,
    });
    return true;
  }
}
