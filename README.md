# Amma Seva Sadanam

Working public website and private content manager, built from the approved UI draft. Original organization photography is bundled as responsive WebP assets. The first-anniversary video and a supplied Lions Club video are integrated.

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

## Staff accounts and storage

Production accounts are created by the server administrator using `node server/create-admin.mjs staff@example.org`, with a password of at least 14 characters supplied through stdin. The command does not log the password. No real organization account or password has been configured. Staff credentials use salted scrypt hashes; sessions are HttpOnly, SameSite cookies with server-side expiry and CSRF protection.

Runtime data is in `.local/content.sqlite` and `.local/uploads/`. Back up both together. They are excluded from source control and the handoff archive. This repository starts with public content and an empty resident list. Add profiles through the private editor.

For a hosted release, use a Node host with a persistent filesystem, HTTPS, and `PUBLIC_ORIGIN=https://www.ammasevasadanam.org` (or the staging origin). `HOST` and `PORT` configure the listener. Set `HOST=0.0.0.0` only where the hosting environment requires it. Secure cookies activate when HTTPS is configured through `PUBLIC_ORIGIN`. Production responses have a restrictive content security policy.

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
