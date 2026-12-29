#!/usr/bin/env node
// Builds a read-only copy of the public site for Cloudflare Workers.
//
// Run after `pnpm build` (or use `pnpm build:cloudflare`). It starts the
// production server against a fresh database seeded from `server/seed.mjs`
// and `seed/`, saves every public page, the content API, published media and
// published documents as static files in `dist/cloudflare/`, then stops the
// server. `worker/cloudflare.js` serves those files with the same URLs.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist", "cloudflare");
const workerData = path.join(root, "dist", "cloudflare-worker");

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

const dataDir = await mkdtemp(path.join(tmpdir(), "amma-export-"));
const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["server/dev.mjs", "--production"], {
  cwd: root,
  env: { ...process.env, DATA_DIR: dataDir, PORT: String(port), HOST: "127.0.0.1", PUBLIC_ORIGIN: "", ENABLE_EDITOR: "" },
  stdio: ["ignore", "inherit", "inherit"],
});
const stop = () => server.exitCode === null && server.kill();
process.on("exit", stop);

async function get(p, expected = [200]) {
  const r = await fetch(base + p, { redirect: "manual" });
  if (!expected.includes(r.status))
    throw new Error(`Export failed: ${p} returned ${r.status}`);
  return r;
}

try {
  for (let i = 0; ; i++) {
    try {
      await fetch(base + "/robots.txt");
      break;
    } catch {
      if (i > 100 || server.exitCode !== null)
        throw new Error("The production server did not start.");
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  await rm(out, { recursive: true, force: true });
  await rm(workerData, { recursive: true, force: true });
  await cp(path.join(root, "dist", "client"), out, { recursive: true });
  await mkdir(workerData, { recursive: true });

  const content = await (await get("/api/content")).json();
  await mkdir(path.join(out, "api"), { recursive: true });
  await writeFile(path.join(out, "api", "content.json"), JSON.stringify(content));

  // Pages. "/about" is saved as about.html so Cloudflare serves it at /about.
  const routes = [
    "/",
    "/about",
    "/life-at-the-home",
    "/events",
    "/documents",
    "/donate",
    "/contact",
    "/privacy",
    ...content.events.map((e) => "/events/" + e.slug),
  ];
  const headers = [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    "  X-Frame-Options: SAMEORIGIN",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ];
  const savePage = async (route, file, status) => {
    let html = await (await get(route, [status])).text();
    // The server adds a per-request nonce. A static page uses a hash instead.
    html = html.replace(/<script nonce="[^"]*">/g, "<script>");
    const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
      (m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`,
    );
    await mkdir(path.dirname(path.join(out, file)), { recursive: true });
    await writeFile(path.join(out, file), html);
    const csp = `default-src 'self'; script-src 'self' ${hashes.join(" ")}; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`;
    const urls = status !== 200 ? [] : route === "/" ? ["/", "/index.html"] : [route, "/" + file];
    for (const u of urls) headers.push(u, "  Content-Security-Policy: " + csp, "  Cache-Control: public, max-age=0, must-revalidate", "");
    return csp;
  };
  for (const route of routes)
    await savePage(route, route === "/" ? "index.html" : route.slice(1) + ".html", 200);
  const notFoundCsp = await savePage("/this-page-does-not-exist", "404.html", 404);
  headers.push("/404.html", "  Content-Security-Policy: " + notFoundCsp, "");

  for (const f of ["robots.txt", "sitemap.xml"])
    await writeFile(path.join(out, f), await (await get("/" + f)).text());

  // Media: /media/<id> and /media/<id>?w=<width>.
  const ext = { "image/webp": ".webp", "image/jpeg": ".jpg", "image/png": ".png", "video/mp4": ".mp4", "application/pdf": ".pdf" };
  const media = {};
  for (const m of content.media) {
    const files = {};
    for (const w of [null, ...(m.variants || [])]) {
      const r = await get("/media/" + m.id + (w ? "?w=" + w : ""), [200, 404]);
      if (r.status !== 200) continue;
      const type = r.headers.get("content-type");
      const name = `/_media/${m.id}/${w || "full"}${ext[type] || ""}`;
      await mkdir(path.join(out, "_media", m.id), { recursive: true });
      await writeFile(path.join(out, name), Buffer.from(await r.arrayBuffer()));
      files[w || "full"] = name;
    }
    if (files.full) media[m.id] = files;
  }

  // Documents: /documents/<slug>/file, plus old Wix /_files/ links.
  const documents = {};
  for (const d of content.documents) {
    if (!d.url) continue;
    const r = await get(d.url, [200, 404]);
    if (r.status !== 200) continue;
    const name = `/_docs/${d.slug}.pdf`;
    await mkdir(path.join(out, "_docs"), { recursive: true });
    await writeFile(path.join(out, name), Buffer.from(await r.arrayBuffer()));
    documents[d.slug] = name;
  }
  process.env.DATA_DIR = dataDir;
  const { all, db } = await import("../server/store.mjs");
  const legacy = {};
  for (const d of all("documents", true))
    if (d.legacy && documents[d.slug]) legacy[d.legacy] = "/documents/" + d.slug + "/file";
  db.close();

  const redirects = {
    "/who-we-are": "/about",
    "/event": "/events",
    "/senior-citizens": "/life-at-the-home",
    "/general-3": "/documents",
  };
  await writeFile(
    path.join(out, "_redirects"),
    Object.entries(redirects).map(([a, b]) => `${a} ${b} 301`).join("\n") + "\n",
  );
  await writeFile(path.join(out, "_headers"), headers.join("\n"));
  await writeFile(
    path.join(workerData, "manifest.json"),
    JSON.stringify({ media, documents, legacy }, null, 2),
  );
  console.log(
    `Cloudflare build: ${routes.length} pages, ${Object.keys(media).length} media items, ${Object.keys(documents).length} documents in dist/cloudflare`,
  );
} finally {
  stop();
  await rm(dataDir, { recursive: true, force: true });
}
