import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createServer as createVite } from "vite";
import { root, publicContent } from "./store.mjs";
import { route } from "./api.mjs";
const production = process.argv.includes("--production"),
  port = Number(process.env.PORT || 4173),
  host = process.env.HOST || "127.0.0.1";
const publicOrigin = process.env.PUBLIC_ORIGIN;
const editorEnabled = !production || process.env.ENABLE_EDITOR === "true";
if (production && (publicOrigin || editorEnabled || host !== "127.0.0.1")) {
  const origin = publicOrigin && new URL(publicOrigin);
  if (!origin || origin.protocol !== "https:" || origin.origin !== publicOrigin)
    throw new Error(
      "Set PUBLIC_ORIGIN to the full HTTPS origin, without a trailing slash.",
    );
}
const vite = production
  ? null
  : await createVite({ server: { middlewareMode: true }, appType: "custom" });
const redirects = {
  "/who-we-are": "/about",
  "/event": "/events",
  "/senior-citizens": "/life-at-the-home",
  "/general-3": "/documents",
};
const server = http.createServer(async (req, res) => {
  let url, decodedPath;
  try {
    url = new URL(
      req.url,
      production && publicOrigin ? publicOrigin : `http://${req.headers.host}`,
    );
    decodedPath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end("Invalid URL");
    return;
  }
  if (
    ["/server/", "/seed/", "/.local/", "/.git/", "/@fs/"].some((p) =>
      decodedPath.startsWith(p),
    )
  ) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (!editorEnabled && decodedPath.startsWith("/admin")) {
    res.writeHead(404, { "Cache-Control": "no-store" });
    res.end("Not found");
    return;
  }
  if (!["localhost", "127.0.0.1"].includes(url.hostname) && !production) {
    res.writeHead(403);
    res.end("Local preview only.");
    return;
  }
  if (await route(req, res, url, { dev: !production, editorEnabled })) return;
  if (redirects[url.pathname]) {
    res.writeHead(301, { Location: redirects[url.pathname] });
    res.end();
    return;
  }
  if (url.pathname === "/robots.txt") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("User-agent: *\nDisallow: /admin\nDisallow: /api\n");
    return;
  }
  if (url.pathname === "/sitemap.xml") {
    res.writeHead(200, { "Content-Type": "application/xml" });
    res.end(
      '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        [
          "/",
          "/about",
          "/life-at-the-home",
          "/events",
          "/documents",
          "/donate",
          "/contact",
          "/privacy",
          ...publicContent().events.map((e) => "/events/" + e.slug),
        ]
          .map(
            (p) =>
              "<url><loc>https://www.ammasevasadanam.org" + p + "</loc></url>",
          )
          .join("") +
        "</urlset>",
    );
    return;
  }
  if (
    (url.pathname.includes(".") ||
      url.pathname.startsWith("/@") ||
      url.pathname.startsWith("/node_modules/")) &&
    !url.pathname.startsWith("/admin")
  ) {
    if (vite) {
      vite.middlewares(req, res, () => {
        res.writeHead(404);
        res.end("Not found");
      });
      return;
    }
    const f = path.resolve(
      root,
      "dist/client",
      "." + decodeURIComponent(url.pathname),
    );
    if (!f.startsWith(path.join(root, "dist/client") + path.sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    try {
      const b = await readFile(f),
        types = {
          ".js": "text/javascript",
          ".css": "text/css",
          ".ttf": "font/ttf",
          ".png": "image/png",
          ".webp": "image/webp",
        };
      res.writeHead(200, {
        "Content-Type": types[path.extname(f)] || "application/octet-stream",
        "Cache-Control": "public, max-age=86400",
      });
      res.end(b);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
    return;
  }
  try {
    const data = publicContent(),
      m = production
        ? await import("../dist/ssr/entry-server.js")
        : await vite.ssrLoadModule("/src/entry-server.jsx");
    let template = await readFile(
      path.join(root, production ? "dist/client/index.html" : "index.html"),
      "utf8",
    );
    if (vite) template = await vite.transformIndexHtml(req.url, template);
    const title = m.pageTitle(url.pathname, data),
      required = {
        "/": "home",
        "/about": "about",
        "/life-at-the-home": "life",
        "/donate": "donate",
        "/contact": "contact",
      },
      available =
        !required[url.pathname] ||
        data.pages.some((p) => p.id === required[url.pathname]),
      known =
        [
          "/",
          "/about",
          "/life-at-the-home",
          "/events",
          "/documents",
          "/donate",
          "/contact",
          "/privacy",
        ].includes(url.pathname) ||
        data.events.some((e) => url.pathname === "/events/" + e.slug) ||
        url.pathname.startsWith("/admin");
    const nonce = randomBytes(18).toString("base64");
    template = template
      .replace(
        '<div id="root"></div>',
        `<div id="root">${m.render(url.pathname, data)}</div><script nonce="${nonce}">window.__CONTENT__=${JSON.stringify(data).replaceAll("<", "\\u003c")};window.__PATH__=${JSON.stringify(url.pathname).replaceAll("<", "\\u003c")};</script>`,
      )
      .replace(
        "<title>Amma Seva Sadanam</title>",
        `<title>${title.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</title>`,
      );
    if (url.pathname.startsWith("/admin"))
      template = template.replace(
        "</head>",
        '<meta name="robots" content="noindex,nofollow"></head>',
      );
    if (production)
      res.setHeader(
        "Content-Security-Policy",
        `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'self'; form-action 'self'; frame-ancestors 'self'`,
      );
    res.writeHead(known && available ? 200 : 404, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(template);
  } catch (e) {
    vite?.ssrFixStacktrace(e);
    console.error(e.message);
    res.writeHead(503, { "Content-Type": "text/plain" });
    res.end("Temporarily unavailable. Please call +91 97030 28560.");
  }
});
server.listen(port, host, () =>
  console.log(`Amma Seva Sadanam preview: http://${host}:${port}`),
);
