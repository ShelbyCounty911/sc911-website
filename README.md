# SC911 website

The new public website for the Shelby County, TN Emergency Communications District, replacing the WordPress site at
`shelbycounty911.org`. It is built on [EmDash](https://github.com/emdash-cms/emdash) (Cloudflare's CMS on Astro) and runs
as a Cloudflare Worker. Staff edit meetings, jobs, trainings, RFPs and audits in the EmDash admin; everything else is
approved page content in this repository.

**Status:** live since 2026-11-30. `shelbycounty911.org` is served by the production Worker `sc911-cms` through the
Workers route `shelbycounty911.org/*`. WordPress still runs, untouched, as the rollback target until it is retired
(see [`docs/LAUNCH-RUNBOOK.md`](docs/LAUNCH-RUNBOOK.md), "After launch").

## Sites

| Site | Address | What it is |
|---|---|---|
| Staging (test) site | https://staging.shelbycounty911.org/ (also https://sc911-cms-spike.shelby-county-911-district.workers.dev/) | Worker `sc911-cms-spike`, built from `main`, with its own content. **District staff only:** since 2026-12-01 Cloudflare Access protects the whole site (both addresses), District staff group, the same as production's admin. Not indexed by search engines. Staff can practice here. |
| Static review site | (offline) | Worker `sc911-website`, the original approved mockup (`public/`). Retired 2026-12-01 (launch decision D4): its workers.dev and preview addresses are off (`wrangler.jsonc`). The Worker still builds on every PR because `Workers Builds: sc911-website` is a required check; delete it only after removing that check from branch protection. |
| Production | https://shelbycounty911.org/ | Worker `sc911-cms`, built from `main`, with its own content. The admin (`/_emdash/admin`) needs Microsoft sign-in through Cloudflare Access (District staff group). Its own `workers.dev` address is behind Access and `noindex`. |

## Repository layout

| Path | Contents |
|---|---|
| `site/pages/` | The approved pages, English and `es-` Spanish pairs. **Edit page text here.** |
| `site/shared/` | Shared header and footer (`en-`/`es-header.html`, `-footer.html`), used by every page on both sites. |
| `public/` | Stylesheets, images, `documents/` (the 2006–2025 archive PDFs), `_redirects` (old WordPress addresses). `public/*.html` is generated: never edit it by hand. |
| `cms/` | The EmDash site: `astro.config.mjs`, `wrangler.jsonc`, collections in `seed/seed.json`, page logic in `src/`, build scripts in `scripts/`. |
| `cms/src/lib/` | How collections become page content: `meetings.js` + `render.js` (Meetings, Meeting records, audits), `listings.js` (Training, Careers, RFPs), `feeds.js` (RSS). |
| `scripts/` | Root build and checks for the page files (`build-site.mjs`, `check-site.mjs`, `check-cleanup.mjs`). |
| `docs/` | Decisions, runbook and notes (below). |

## How changes get published

- **Content** (meetings, minutes, jobs, trainings, RFPs, audits, uploaded PDFs) is edited in the admin and is live as soon
  as it is published. No code change. Staff instructions: the "SC911 Website: Staff How-To" doc (ask the project owner).
- **Code and page changes** go through a pull request:
  1. Branch from `main` (`content/…`, `cms/…`, `docs/…`).
  2. Make the change, then run the checks below.
  3. Open a PR. Required checks: `validate-site` and `Workers Builds: sc911-website`. `main` is protected, and branches
     must be up to date with `main` before merging. Merge with **squash**.
  4. Merging to `main` deploys automatically through Cloudflare Workers Builds: production (`sc911-cms`) and staging
     (`sc911-cms-spike`), both from root `cms/`, and the static review site (`sc911-website`). A deploy takes about 2
     minutes and never changes content. **A merge goes live on shelbycounty911.org**: staging and production deploy from
     the same merge at the same time, so check risky changes locally (`npm run dev` in `cms/`) before merging.

## Editing pages, header, footer and styles

1. Edit `site/pages/*.html` (both languages), `site/shared/*`, or `public/*.css`.
2. `npm run build` regenerates `public/*.html`. Commit both the source and the generated files.
3. `npm run check`, `node scripts/build-site.mjs --check`, `node scripts/check-cleanup.mjs` and
   `node scripts/check-emdash-indexing.mjs` must pass. CI runs the same.

## Test site and production builds

One build setting decides which site a build is for (`cms/scripts/site-env.mjs`): Workers Builds for the production
Worker `sc911-cms` sets the build variable `CLOUDFLARE_ENV=production`. That selects the `production` environment in
`cms/wrangler.jsonc` (its own D1 database and R2 bucket) and builds the indexable site:

| | Test site (`sc911-cms-spike`) | Production (`sc911-cms`) |
|---|---|---|
| Search engines | `noindex` meta and header, `robots.txt` disallows all | Indexed on `shelbycounty911.org` only; its `workers.dev` address stays `noindex` |
| Canonical and `hreflang` links | none | `https://shelbycounty911.org/…` |
| `sitemap.xml` | none | every page, EN and ES |
| Footer | "· Review site" label | no label |

`scripts/check-emdash-indexing.mjs` builds both and fails if either is wrong. The `shelbycounty911.org/*` route is not in
`wrangler.jsonc`; it was added by hand in the dashboard at cutover (2026-11-30), and deploys leave it in place (checked
after the first deploys). The staging name `staging.shelbycounty911.org` is a custom domain on `sc911-cms-spike`, also
added in the dashboard.

The EmDash site reads the same `site/` files at build time (`cms/scripts/build-static.mjs`), serves them at short URLs
(`/meetings/`, Spanish under `/es/`, mapped in `cms/redirects/url-map.json`), and fills in the collection-driven parts at
request time.

## Running the EmDash site locally

Requires the Node version in `cms/node_modules/astro` (22.23 or newer).

```bash
cd cms
npm install
npm run dev
```

Open http://localhost:4321/. For the admin, open `/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin` (local only;
signs you in as a test Admin). Local data lives in `cms/.wrangler/state` and can be deleted to start fresh. On Windows,
stopping the dev server can leave `workerd` processes that lock that folder; end them before deleting it.

`npm run build` in `cms/` checks a production build.

## Things to know about EmDash here

- **Collections:** `meetings`, `trainings`, `psap_jobs` (other agencies' 9-1-1 center jobs; District jobs stay in
  BambooHR), `rfps`, `audits`. Defined in `cms/seed/seed.json`.
- **A seed only applies when a site is first set up.** A new collection or field must also be added to existing sites
  (test, production) through the admin's Content types or the schema API.
- **Times are Central wall-clock time.** EmDash stores datetimes without a time zone; the site converts them
  (`centralWallToUtc` in `cms/src/lib/meetings.js`).
- **Uploaded files** are public at `/files/<key>`; Access protects everything under `/_emdash`.
- **RSS feeds:** `/feed/`, `/meetings/feed.xml`, `/training/feed.xml`, `/careers/feed.xml`, `/rfps/feed.xml`.
- **Roles:** new sign-ins are Contributors (drafts only). Clerks are Editors. Admins manage users and content types.
- **Meeting recordings:** staff add them at `/tools/add-recording/` (Dropbox link → Cloudflare Stream with captions);
  see [`docs/ADD-RECORDING.md`](docs/ADD-RECORDING.md).
- **Secrets** (`EMDASH_ENCRYPTION_KEY`, `CF_ACCESS_AUDIENCE`, and on production `STREAM_API_TOKEN`) are Worker secrets, never in the repository. `.env.*` and
  `.dev.vars` are git-ignored or must stay uncommitted.

## Rules

- **Bilingual:** every page and public text has an English and a Spanish version.
- **Approved decisions** are recorded in [`docs/design/DECISIONS.md`](docs/design/DECISIONS.md); change them only with the
  project owner's approval, and record the change there. District naming follows
  [`docs/DISTRICT-NAMING.md`](docs/DISTRICT-NAMING.md): "Shelby County, TN Emergency Communications District".
- **No production DNS or route changes** without the project owner. The live site depends on the Workers route
  `shelbycounty911.org/*`; deleting it rolls the site back to WordPress (runbook, "Rollback").
- **Keep the test site non-indexed** (`noindex`); only the production build is indexable (see above).
- **Never commit** WordPress backups, SQL dumps, credentials, tokens or restricted records. This repository is public.
- **Accessibility:** WCAG 2.1 AA for pages; uploaded PDFs should be tagged.

## Docs

| Doc | What it covers |
|---|---|
| [`docs/EMDASH-SPIKE.md`](docs/EMDASH-SPIKE.md) | How the EmDash site is built, roles, collections, records, feeds, deploys |
| [`docs/LAUNCH-RUNBOOK.md`](docs/LAUNCH-RUNBOOK.md) | Launch decisions, gates, cutover, smoke test, rollback, sign-off, and retiring WordPress |
| [`docs/ADD-RECORDING.md`](docs/ADD-RECORDING.md) | The staff page that adds meeting recordings from Dropbox to Stream |
| [`docs/ACCESSIBILITY-CHECK.md`](docs/ACCESSIBILITY-CHECK.md) | The WCAG 2.1 AA check done before launch, and open content items |
| [`docs/design/DECISIONS.md`](docs/design/DECISIONS.md) | Owner-approved design and content decisions |
| [`docs/DISTRICT-NAMING.md`](docs/DISTRICT-NAMING.md) | The District's formal name and where it is used |
| `docs/design/*-MOCKUP.md` | Design history of individual pages |
