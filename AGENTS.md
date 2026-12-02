# Working on Amma Seva Sadanam

This repository contains the public site and an optional private editor. Ask the owner what they want to change, then use these entry points. Read README.md for exact setup and hosting commands.

## Unpack and run

- If the owner provides a ZIP, extract it and open the folder containing `package.json`. A Git clone works too.
- Use Node.js 24 or newer and pnpm 11.25.0. Run `pnpm install --frozen-lockfile` and `pnpm dev` for a loopback preview. Use the local preview editor to demonstrate changes when requested. Keep local preview mode on the local machine.
- Run `pnpm build` before handoff. With the development server running, run `pnpm test` for CMS changes. Use `pnpm start` for a production check.

## Make the owner's changes

- Layout and public screens live in `src/PublicSite.jsx`, shared components in `src/components.jsx`, and styles and font declarations in `src/styles.css`.
- Initial page copy, events, people, document entries and site settings live in `server/seed.mjs`. Initial asset metadata and files live under `seed/`. Seed edits affect new databases. For an existing site, use the owner-approved editor or an explicit migration that preserves the owner's content.
- Editor screens live in `src/Admin.jsx`. Authentication, publication checks and SQLite storage are in `server/`. Preserve the separation between public material and private drafts, including separate controls for resident names and photos.
- Retain the responsive layouts, real organization media, Libertinus Serif and Zalando Sans unless the owner requests a redesign. Preview the result at desktop and phone widths.

## Hosting and access

- Production runs as a Node service with HTTPS, the exact `PUBLIC_ORIGIN`, and a persistent private `DATA_DIR`. The editor is disabled by default. Leave `ENABLE_EDITOR` unset for a read-only site.
- If the owner requests editing access, follow the account setup in README.md. The owner chooses and enters their own password on the server. Keep credentials, resident drafts, uploads and runtime databases out of Git and shareable archives.
- Use a separate staging domain or local preview for review. Changes to live hosting, DNS, staff access and publication need the owner's authorization.
