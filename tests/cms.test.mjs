import test from "node:test";
import assert from "node:assert/strict";
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:4173";
let cookie = "",
  csrf = "",
  event,
  asset;
async function call(
  path,
  { method = "GET", body, auth = false, origin = true, token = true } = {},
) {
  const headers = {};
  if (method !== "GET" && origin) headers.Origin = base;
  if (auth) headers.Cookie = cookie;
  if (auth && token) headers["X-CSRF-Token"] = csrf;
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  return fetch(base + path, { method, headers, body, redirect: "manual" });
}
test("CMS authorization, publication, concurrency, media withdrawal and route parity", async (t) => {
  await t.test(
    "Anonymous readers cannot see resident drafts, private metadata or unverified payment identifiers",
    async () => {
      const r = await call("/api/content");
      assert.equal(r.status, 200);
      const d = await r.json();
      assert.equal(d.people.filter((x) => x.category === "Resident").length, 0);
      assert.ok(!JSON.stringify(d).includes("pendingDraft"));
      assert.ok(!("accountNumber" in d.settings));
      assert.equal((await call("/api/admin/records?kind=people")).status, 401);
      assert.equal((await call("/media/resident-1")).status, 404);
      for (const p of [
        "/seed/residents.json",
        "/.local/content.sqlite",
        "/server/seed.mjs",
        "/@fs/tmp/blocked",
      ])
        assert.equal((await call(p)).status, 404);
    },
  );
  await t.test(
    "Local fixture sign-in uses an HttpOnly SameSite session and CSRF token",
    async () => {
      const r = await call("/api/dev-login", { method: "POST", body: {} });
      assert.equal(r.status, 200);
      const c = r.headers.get("set-cookie");
      assert.ok(c.includes("HttpOnly") && c.includes("SameSite=Strict"));
      cookie = c.split(";")[0];
      const s = await (await call("/api/session", { auth: true })).json();
      assert.ok(s.user.csrf);
      csrf = s.user.csrf;
    },
  );
  await t.test(
    "Mutation rejects foreign origins and missing CSRF",
    async () => {
      assert.equal(
        (
          await call("/api/admin/records", {
            method: "PUT",
            body: {},
            auth: true,
            origin: false,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await call("/api/admin/records", {
            method: "PUT",
            body: {},
            auth: true,
            token: false,
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    "Drafts stay private, unapproved publication fails, and stale writes return 409",
    async () => {
      const value = {
        kind: "events",
        title: "QA publication fixture",
        slug: "qa-" + Date.now(),
        subtitle: "Synthetic test content",
        body: "Fixture only.",
        status: "draft",
        permission: false,
        gallery: [],
      };
      let r = await call("/api/admin/records", {
        method: "PUT",
        body: value,
        auth: true,
      });
      assert.equal(r.status, 200);
      event = await r.json();
      assert.ok(
        !(await (await call("/api/content")).json()).events.some(
          (e) => e.id === event.id,
        ),
      );
      r = await call("/api/admin/records", {
        method: "PUT",
        body: { ...event, status: "published" },
        auth: true,
      });
      assert.equal(r.status, 400);
      const stale = { ...event };
      r = await call("/api/admin/records", {
        method: "PUT",
        body: { ...event, permission: true, status: "published" },
        auth: true,
      });
      assert.equal(r.status, 200);
      event = await r.json();
      assert.equal((await call("/events/" + event.slug)).status, 200);
      assert.equal(
        (
          await call("/api/admin/records", {
            method: "PUT",
            body: stale,
            auth: true,
          })
        ).status,
        409,
      );
    },
  );
  await t.test(
    "Saving edits as a draft preserves the published page until publish",
    async () => {
      let r = await call("/api/admin/records", {
        method: "PUT",
        body: { ...event, title: "Changed QA title", status: "draft" },
        auth: true,
      });
      assert.equal(r.status, 200);
      event = await r.json();
      assert.ok(event.pendingDraft);
      const pub = (await (await call("/api/content")).json()).events.find(
        (e) => e.id === event.id,
      );
      assert.equal(pub.title, "QA publication fixture");
      assert.equal(pub.pendingDraft, undefined);
      r = await call("/api/admin/records", {
        method: "PUT",
        body: {
          ...event,
          ...event.pendingDraft,
          revision: event.revision,
          pendingDraft: undefined,
          status: "published",
        },
        auth: true,
      });
      assert.equal(r.status, 200);
      event = await r.json();
      assert.equal(
        (await (await call("/api/content")).json()).events.find(
          (e) => e.id === event.id,
        ).title,
        "Changed QA title",
      );
    },
  );
  await t.test(
    "Uploads validate type; unused or withdrawn images cannot be fetched anonymously",
    async () => {
      const bad = new FormData();
      bad.append(
        "file",
        new Blob(['<svg onload="alert(1)"></svg>'], { type: "image/svg+xml" }),
        "unsafe.svg",
      );
      assert.equal(
        (
          await call("/api/admin/upload", {
            method: "POST",
            body: bad,
            auth: true,
          })
        ).status,
        400,
      );
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aCr8AAAAASUVORK5CYII=",
        "base64",
      );
      const f = new FormData();
      f.append("file", new Blob([png], { type: "image/png" }), "fixture.png");
      let r = await call("/api/admin/upload", {
        method: "POST",
        body: f,
        auth: true,
      });
      assert.equal(r.status, 200);
      asset = await r.json();
      assert.equal((await call("/media/" + asset.id)).status, 404);
      asset = await (
        await call("/api/admin/records", {
          method: "PUT",
          body: {
            ...asset,
            alt: "Synthetic pixel",
            permission: true,
            status: "published",
          },
          auth: true,
        })
      ).json();
      assert.equal((await call("/media/" + asset.id)).status, 404);
      event = await (
        await call("/api/admin/records", {
          method: "PUT",
          body: { ...event, cover: asset.id, status: "published" },
          auth: true,
        })
      ).json();
      r = await call("/media/" + asset.id);
      assert.equal(r.status, 200);
      assert.ok(r.headers.get("cache-control").includes("no-store"));
      asset = await (
        await call("/api/admin/records", {
          method: "PUT",
          body: { ...asset, status: "archived" },
          auth: true,
        })
      ).json();
      assert.equal((await call("/media/" + asset.id)).status, 404);
    },
  );
  await t.test(
    "Archived stories return 404; six public PDFs open; restricted deed does not",
    async () => {
      event = await (
        await call("/api/admin/records", {
          method: "PUT",
          body: { ...event, status: "archived" },
          auth: true,
        })
      ).json();
      assert.equal((await call("/events/" + event.slug)).status, 404);
      const d = await (await call("/api/content")).json();
      assert.equal(d.documents.length, 6);
      for (const doc of d.documents) {
        const r = await call(doc.url);
        assert.equal(r.status, 200);
        assert.ok(
          Buffer.from(await r.arrayBuffer())
            .subarray(0, 5)
            .equals(Buffer.from("%PDF-")),
        );
      }
      assert.equal((await call("/documents/trust-deed/file")).status, 404);
    },
  );
  await t.test(
    "All public pages render server HTML, unknown paths give 404, legacy routes redirect",
    async () => {
      for (const path of [
        "/",
        "/about",
        "/life-at-the-home",
        "/events",
        "/documents",
        "/donate",
        "/contact",
        "/privacy",
      ]) {
        const r = await call(path);
        assert.equal(r.status, 200);
        const h = await r.text();
        assert.ok(h.includes("<h1>") || h.includes("<h1 "));
        assert.ok(h.includes("Amma Seva Sadanam"));
      }
      assert.equal((await call("/not-a-page")).status, 404);
      const r = await call("/general-3");
      assert.equal(r.status, 301);
      assert.equal(r.headers.get("location"), "/documents");
    },
  );
  await t.test("Logout invalidates the session", async () => {
    assert.equal(
      (await call("/api/logout", { method: "POST", body: {}, auth: true }))
        .status,
      200,
    );
    assert.equal(
      (await call("/api/admin/records?kind=events", { auth: true })).status,
      401,
    );
  });
});
