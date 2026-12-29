# Amma Seva Sadanam

Working public website and private content manager, built from the approved UI draft. Original organization photography is bundled as responsive WebP assets. The first-anniversary video and a supplied Lions Club video are integrated.

## Download and customize

Download a ZIP from **Code → Download ZIP** if you have access to the private GitHub repository, or use the ZIP sent to you by the project owner. Extract it and open the folder containing `package.json`. You can give that folder to a developer or open it in a coding agent. Tell them what you want to change, and point them to `AGENTS.md` for project instructions and this README for deployment.

For design changes, start with `src/PublicSite.jsx` and `src/styles.css`. For content that should ship with a fresh installation, use `server/seed.mjs` and `seed/`. Once the site has its own database, changes to seed files do not overwrite its existing content. Ask your developer or agent to preview the changes locally before using them on your domain.

## Run

Use Node.js 24 or newer and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The preview runs at `http://127.0.0.1:4173`. Staff access is at `/admin/login`. In local development, **Open preview editor** opens an isolated preview account. That shortcut is unavailable in production mode. There is no public sign-up.

```sh
pnpm build
pnpm start
```

The full application uses React/Vite with server rendering, Node HTTP and persistent SQLite. This keeps the preview and CMS usable without provisioning paid services or requiring a third-party account. The supplied TanStack/Supabase documents were advisory; this implementation preserves the UI and publishing behavior while choosing a self-contained backend.

`pnpm preview` is the Vite static preview only. Use `pnpm dev` or `pnpm start` for the full CMS and guarded document/media delivery. The retained `worker/` starter is a static Sites packaging adapter, not the deployment target for this Node/SQLite application.

## Host on your domain

Use a host that can run a Node.js 24 server continuously and attach persistent storage. Install dependencies with `pnpm install --frozen-lockfile`, then build with `pnpm build`. Set these variables in the hosting dashboard or service configuration and use `pnpm start` as the start command.

| Setting | Value |
| --- | --- |
| `PUBLIC_ORIGIN` | Your exact public HTTPS address, such as `https://www.ammasevasadanam.org`, without a trailing slash |
| `DATA_DIR` | Absolute path to a private, writable persistent disk directory outside the web root |
| `HOST` | Use `0.0.0.0` if required by your host. For a reverse proxy on the same machine, keep the default of `127.0.0.1`. |
| `PORT` | The internal port assigned by your host or used by your reverse proxy |

Add the domain in your hosting dashboard, point the domain's DNS records to the values supplied by the host, and enable HTTPS. Keep existing mail records when editing DNS. Route web traffic through the HTTPS frontend to the Node server. If you manage your own proxy, keep the internal Node port private. A static host such as GitHub Pages cannot run this application.

With the default production settings, visitors can browse the site and open public documents. The login page and editing API are disabled. Leave `ENABLE_EDITOR` unset to keep the entire site read-only. Serve one application instance per SQLite database. Back up `content.sqlite` and `uploads/` from `DATA_DIR` together with the app stopped, or use a consistent storage snapshot. The local default is `.local/`.

## Host on Cloudflare (read-only)

Cloudflare Workers cannot run the Node/SQLite server, so `pnpm build:cloudflare` builds a read-only copy of the public site instead. It starts the production server against a fresh database seeded from `server/seed.mjs` and `seed/`, saves every public page, `/api/content`, the published photos, videos and documents into `dist/cloudflare/`, and stops. `worker/cloudflare.js` serves those files at the same URLs, including `/media/<id>?w=<width>`, `/documents/<slug>/file`, old `/_files/` links and the old Wix redirects. `wrangler.jsonc` holds the Cloudflare settings.

In Cloudflare, connect this repository under **Workers & Pages → Create → Import a repository**, with build command `pnpm build:cloudflare` and deploy command `npx wrangler deploy`. Add the build variable `NODE_VERSION` with the value `24` in the Worker's **Settings → Build → Variables and secrets**. Every push to the production branch rebuilds and redeploys the site.

The `/admin` editor and all other APIs return 404 on Cloudflare. To change content, edit `server/seed.mjs` or `seed/` and push. Because each build starts from a fresh seeded database, the seed files are the source of truth for the Cloudflare site. To check the result locally, run `pnpm build:cloudflare` and then `npx wrangler dev`.

## Optional owner-only editing

If the owner later wants to edit, create exactly one account on the server. Use the same `DATA_DIR` as the running app and replace the example email with the owner's email. In Bash, this prompts for a unique password of at least 14 characters without echoing it or putting it in shell history.

```bash
read -rsp 'New owner password: ' owner_password
printf '\n'
printf '%s' "$owner_password" | node server/create-admin.mjs owner@example.org
unset owner_password
```

Set `ENABLE_EDITOR=true`, restart the production service, and sign in at `/admin/login` on the HTTPS domain. There is no public sign-up. Use a password manager and keep the server and hosting account under the owner's control. If your host provides an access gate with MFA, it can add protection for the admin UI and editing API. Remove `ENABLE_EDITOR` and restart to close editing access again.

The login uses salted scrypt password hashes, Secure and HttpOnly session cookies over HTTPS, sign-in rate limits, and CSRF checks for edits. This repository starts with public content and an empty resident list.

## Editing

- **Pages:** headings, introductions, body copy and photos. The homepage has a separate short introduction for phones.
- **Events:** title, optional date, category, summary, story, cover, gallery order, YouTube/uploaded video, transcript and featured status.
- **People:** trustees, staff, volunteers and residents. Name and portrait publication are separate controls. Review resident names, photographs and permission before publishing.
- **Documents:** categories, descriptive titles, reviewed PDF uploads and stable links. Replacing a file changes the public copy when published, preserving the URL.
- **Media:** JPEG, PNG, WebP, MP4 and PDF upload. Images require a description and publication permission before publishing. Withdrawn assets stop serving publicly, including direct links.
- **Settings:** organization contact details, social/directions links, verified donation routes, QR image and an optional dated budget.

Save Draft preserves an already published version. Review & Publish applies the draft. Hide withdraws an item. Concurrent edits produce a conflict instead of silently overwriting changes. Changes record actor, action and time. Public API responses omit drafts, pending revisions, source file paths and private resident fields.

## Content awaiting owner decisions

- Donation routes start disabled. Staff can enter and verify the current payment details in Settings. The public Donate page offers useful call/email and volunteer paths meanwhile.
- The old trust-deed file contains personal identity material. Its public record stays in draft with no file attached, awaiting a redacted replacement. Six other source PDFs are available.
- Event dates are omitted when only suggested by filenames. Resident profiles remain private until names, photographs and permission are reviewed.
- Confirm current trustee roles, contact details, map destination, document periods and public copy before the domain cutover.

## Verification

```sh
# With the local server running:
pnpm test
pnpm test:sites
pnpm build
```

Tests exercise public/draft boundaries, CSRF and origin checks, publication, stale-write conflicts, media withdrawal, PDFs, server HTML, 404s and redirects. Browser checks cover all seven primary pages at 320, 390, 768 and 1332 px, plus menu keyboard behavior and core CMS controls. These checks do not constitute full WCAG certification or physical iOS/Android testing.

Production hosting, real staff account setup, owner content sign-off and domain cutover remain deployment work. The current live domain was not changed.
