// Cloudflare Worker for the read-only public site built by
// `pnpm build:cloudflare`. Pages, scripts, fonts, _redirects and _headers are
// served straight from dist/cloudflare. This worker only handles the URLs that
// need mapping: the content API, /media/<id>?w=<width>, document files and old
// Wix /_files/ links. The editor and every other API are not available here.
import manifest from "../dist/cloudflare-worker/manifest.json";

const security = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function json(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...security, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function asset(request, env, pathname, extra = {}) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = "";
  const r = await env.ASSETS.fetch(new Request(url, request));
  let response = new Response(r.body, r);
  // Safari only plays video when byte ranges work, so answer Range requests
  // ourselves if the asset store returned the whole file.
  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && r.status === 200 && (range[1] || range[2])) {
    const body = await r.arrayBuffer();
    const size = body.byteLength;
    let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    let end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size)
      return new Response(null, { status: 416, headers: { ...security, "Content-Range": `bytes */${size}` } });
    response = new Response(request.method === "HEAD" ? null : body.slice(start, end + 1), { status: 206, headers: r.headers });
    response.headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    response.headers.set("Content-Length", String(end - start + 1));
  }
  response.headers.set("Accept-Ranges", "bytes");
  for (const [k, v] of Object.entries({ ...security, ...extra })) response.headers.set(k, v);
  return response;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    const read = ["GET", "HEAD"].includes(request.method);

    if (p === "/api/content" && read)
      return asset(request, env, "/api/content.json", { "Cache-Control": "no-store" });
    if (p.startsWith("/api/")) return json(404, { error: "Not found." });

    let m = p.match(/^\/media\/([a-z0-9-]+)$/);
    if (m) {
      const files = manifest.media[m[1]];
      if (!files || !read) return json(404, { error: "Media not found." });
      const file = files[url.searchParams.get("w")] || files.full;
      return asset(request, env, file, { "Cache-Control": "public, max-age=3600" });
    }

    m = p.match(/^\/documents\/([^/]+)\/file$/);
    if (m) {
      const file = manifest.documents[m[1]];
      if (!file || !read) return json(404, { error: "Document not available. Please contact the home." });
      return asset(request, env, file, {
        "Content-Type": "application/pdf",
        "Cache-Control": "public, max-age=3600",
        "Content-Disposition": `${url.searchParams.has("download") ? "attachment" : "inline"}; filename="${m[1]}.pdf"`,
      });
    }

    m = p.match(/^\/_files\/.*\/([^/]+)$/) || p.match(/^\/_files\/([^/]+)$/);
    if (m && manifest.legacy[m[1]])
      return new Response(null, { status: 301, headers: { Location: manifest.legacy[m[1]], "Cache-Control": "no-store" } });

    // Anything else, including /admin, gets the site's 404 page.
    return env.ASSETS.fetch(request);
  },
};
