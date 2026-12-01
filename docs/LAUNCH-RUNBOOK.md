# Launch runbook: shelbycounty911.org cutover to EmDash

**Status:** **live since 2026-11-30, about 4:40 pm CT.** The route `shelbycounty911.org/*` → `sc911-cms` was added that afternoon and the smoke test passed. The owner launched with gates 8 and 10 still open. Gate 8 (Spanish review) was finished on 2026-12-01; gate 10 (clerks promoted to Editor) is still open.

This runbook moves `https://shelbycounty911.org/` from WordPress to the EmDash site in `cms/`. The owner approved the move
to EmDash on 2026-11-20 (`docs/design/DECISIONS.md`). The cutover itself still needs the owner's sign-off at the end.

## How it works

- **A Workers route, not a DNS change.** The apex record `shelbycounty911.org A 134.209.121.124 Proxied` (WordPress) stays.
  Adding the route `shelbycounty911.org/*` → production Worker sends every request on the apex to EmDash, ahead of WordPress.
- **Rollback = delete the route.** WordPress serves again within seconds. No DNS edits, no TTL wait.
- `www.shelbycounty911.org` and `http://` already 301 to `https://shelbycounty911.org/` (WordPress does this) and keep working
  while WordPress stays up.
- The zone's other records (email, Microsoft 365, ArcGIS, tunnels) are untouched.

## Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| D1 | Production Worker: a new one, or promote the test Worker `sc911-cms-spike`? | **Decided 2026-11-20: new Worker `sc911-cms`** with its own database and file storage. The test Worker stays as staging, so changes can be tried before they reach the public site. Content to re-enter at launch is small (meetings, three jobs). |
| D2 | Who can sign in to the production admin? | **Decided 2026-11-20: Entra group `SEC-SSO-Employees-Users-Prod`.** Any member can sign in and arrives as Contributor (draft only); an Admin promotes clerks to Editor. Access needs the group's object ID and group claims enabled on the Entra login method. |
| D3 | How are uploaded files (agendas, minutes, RFP documents) served? | **Decided 2026-11-20: at `https://shelbycounty911.org/files/<name>`** on the main site (EmDash `publicUrl: "/files"` plus a small handler that reads the file from R2). Files are outside `/_emdash`, so Access protects the whole admin path with no exceptions. |
| D4 | What happens to the static review site `sc911-website.…workers.dev`? | **Decided 2026-11-20: retire it after launch.** The test Worker replaces it as the review site. |

## Sign-in on the public site

On the test site, Access protects the whole hostname. In production the public pages must be open, so Access protects only
the admin. Uploaded files are served at `/files/…`, outside the protected path (D3).

| Access application | Destination | Policy |
|---|---|---|
| SC911 site admin | `shelbycounty911.org/_emdash` (covers everything under it) **and** the production Worker's `workers.dev` hostname | Allow: Entra group `SEC-SSO-Employees-Users-Prod` (D2), Entra ID only |

- Use **one** application for both admin destinations. EmDash checks one Access audience tag (`CF_ACCESS_AUDIENCE`), and each
  application has its own.
- Access must be in place **before the first deploy** of the production Worker: the first person to sign in becomes Admin.
- New editors arrive as Contributor. An Admin promotes each clerk to Editor (workflow option A).

## Code changes before launch (one PR, "production mode")

**Done:** merged in #40 and #41 on 2026-11-24. `scripts/check-emdash-indexing.mjs` checks them in CI.

The test site must stay hidden from search engines while production is indexable, so production differences come from a
build setting (`CLOUDFLARE_ENV=production`, a Workers Builds variable on `sc911-cms`), not from editing the approved pages:

1. `cms/scripts/build-static.mjs`: in production, remove the `REVIEW SITE · Not the public website` banner, the
   `SC911 Design Review` / `Content Review` title suffixes and `<meta name="robots" content="noindex…">`; add
   `<link rel="canonical" href="https://shelbycounty911.org/…">`; write `sitemap.xml` from the page list.
2. `cms/scripts/sync-assets.mjs`: in production, write a `robots.txt` that allows crawling and names the sitemap, and drop the
   `noindex` rule from `_headers`.
3. `cms/src/pages/[...path].astro` and `404.astro`: send `X-Robots-Tag: noindex` only outside production.
4. `cms/wrangler.jsonc`: a `production` environment with name `sc911-cms`, its own D1 and R2, `workers_dev: true`
   (behind Access, for admin setup before cutover), `preview_urls: false`, and **no** `routes` (the route is added by hand).
5. Site checks (`scripts/check-site.mjs`) learn the EmDash build: the test build must be `noindex`; the production build must not be.
6. README: replace the review-only charter with the production process.

**Verified:** the build picks the production environment from `CLOUDFLARE_ENV=production` (production builds since #40).
**Still to verify** after the first deploy following cutover: that a Workers Builds deploy leaves the dashboard-added route in
place (see "After launch").

## Gates (all checked before cutover)

| # | Gate | Owner | Status |
|---|---|---|---|
| 1 | Old WordPress URLs redirect (pages, posts, events, uploads); 269 rules in `cms/public/_redirects` | Dev | Done (in the production build too) |
| 2 | Bilingual 404 page | Dev | Done (in the production build too) |
| 3 | Decisions D1–D4 made | Owner | Decided 2026-11-20 |
| 4 | Production-mode PR merged; test site still `noindex` | Dev | Done 2026-11-24 (#40, #41) |
| 5 | Production Worker, D1, R2 and the Access app created; Admin signed in first | Owner (dashboard) | Done 2026-11-24. Build token replaced 2026-11-30 (the old one belonged to a departed user) |
| 6 | Content entered on production: upcoming meetings, 9-1-1 center jobs, any trainings/RFPs; checked against the official calendar | Clerk + Owner | Done: owner confirmed up to date 2026-11-25. 2026 records imported; Nov 23 recording added |
| 7 | RFPs page: real content, and the RFP card design approved | Owner | Done 2026-11-25: no open RFPs (the District posts few); card design reviewed with a test RFP, since deleted (2026-11-30) |
| 8 | Spanish review of all pages, including the new collection wording | Owner | Done 2026-12-01: Bruno's review; fixes live in #53 |
| 9 | Accessibility (WCAG 2.1 AA) and responsive checks, EN and ES, public pages and the admin screens clerks use | Dev + Owner | Done 2026-11-25 (#45, `docs/ACCESSIBILITY-CHECK.md`). Open content items: radio spot transcripts, Vimeo captions, Media page note |
| 10 | Clerks have signed in, been promoted to Editor, and received the one-page how-to | Owner | **Open after launch:** until then only the owner can publish. Staff guide is current (RFP listing period, Add recording page) |
| 11 | Owner sign-off, with name and date recorded below | Owner | Given 2026-11-30 (below) |

## Cutover steps

Run in a low-traffic window on a weekday morning. The project owner (or a delegate) runs every Cloudflare step.

**T-1 day**
1. Screenshot the `shelbycounty911.org` A record and the zone's **Workers Routes**. Keep the screenshots out of the
   repo. As of 2026-11-30 (screenshots taken that day):
   - A record: `shelbycounty911.org A 134.209.121.124 Proxied` (WordPress), the only record with that IP.
   - Workers Routes, four, none on the apex, so the cutover route does not conflict:

     | Route | Worker |
     |---|---|
     | `budget-api.shelbycounty911.org/*` | `ecd-budget-auth` |
     | `api.shelbycounty911.org/*` | `psap-validation-auth` |
     | `psap.shelbycounty911.org/api/*` | `psap-validation-auth` |
     | `psap-test.shelbycounty911.org/api/*` | `psap-validation-auth-test` |

   Anything already on `shelbycounty911.org/*` or `*shelbycounty911.org/*` → stop and investigate before cutover.
2. Confirm `main` is green and the production Worker's latest build succeeded. Note its Version ID: `________` (2026-11-30: `dbbde9e6`).
   Check that **sc911-cms → Settings → Builds → API token** belongs to a current account member. On 2026-11-30 a departed
   user's token made every build fail ("build token that belongs to a user who has left your organization").
3. On the production `workers.dev` address (signed in), spot-check Home, Meetings and Careers in EN and ES.
4. Tell staff the window and a contact. Freeze WordPress edits.

**T-0**
1. Zone `shelbycounty911.org` → **Workers Routes** → **Add route**: `shelbycounty911.org/*` → Worker `sc911-cms`. Time: `________` (2026-11-30: about 4:40 pm CT. The first save did not take, because the grey example text in the Route box looks like a filled-in value; type the route, then check the list shows five)
   The list should then show five routes: the four above plus this one.
2. **Caching → Configuration → Purge Everything** on the zone.
3. Run the smoke test. Any failure → **Rollback**.
4. Once it passes, tell Mike to switch the Launch Pad `style.css` to `shelbycounty911.org`.

**Smoke test** (from outside the District network if possible)

```bash
for p in / /es/ /meetings/ /es/meetings/ /records/ /careers/ /training/ /rfps/ /does-not-exist/; do printf '%-18s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' https://shelbycounty911.org$p)"; done
```

Expect `200` for pages and `404` for `/does-not-exist/`.

```bash
for p in /meetings.html /careers.html /transparency/ /using-9-1-1/ /wp-content/uploads/2016/02/02-05-15-Board-Meeting-Minutes.pdf; do printf '%-62s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' https://shelbycounty911.org$p)"; done
```

Expect `301` to the new page or `/documents/…` file.

```bash
curl -sI https://shelbycounty911.org/ | grep -i x-robots-tag
```

Expect no output (no `noindex`).

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://shelbycounty911.org/_emdash/admin
```

Expect a redirect to `sc911.cloudflareaccess.com` (the admin is protected).

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://shelbycounty911.org/tools/add-recording/
```

Expect `401` when not signed in (the staff recording page is open only to signed-in Editors; `docs/ADD-RECORDING.md`).

By hand: open a meeting agenda PDF from the Meetings page in a private window (files must open without signing in); sign in
to `/_emdash/admin` as an editor; check that `https://www.shelbycounty911.org/` lands on the new home page; check that other
subdomains (`gis`, `board`, `budget`, `dashboard`, `staging`) still work.

## Rollback

Under a minute. Use it if the smoke test fails or a serious problem is reported.

1. Zone → **Workers Routes** → delete `shelbycounty911.org/*`.
2. **Purge Everything** on the zone.
3. `curl -sI https://shelbycounty911.org/ | grep -i wp-json` returns the WordPress `Link:` header.

WordPress is not changed at any point, so rollback restores the pre-launch site. Content entered in EmDash stays in the
production database for the next attempt.

## After launch

- **Day 1:** submit `https://shelbycounty911.org/sitemap.xml` to Google Search Console and Bing Webmaster Tools. Watch
  Cloudflare analytics for 404s and add redirects for real old URLs that show up.
- **First deploy after cutover:** confirm the `shelbycounty911.org/*` route is still listed under **Workers Routes** and
  the site still serves EmDash (a Workers Builds deploy must not remove a dashboard-added route).
- **Week 1:** keep WordPress running, untouched, as the rollback target.
- **Day 30 or later**, with owner approval: reproduce the `www` and `http` redirects as a Cloudflare Redirect Rule, archive
  a final WordPress export and uploads per the records-retention schedule, then retire WordPress and replace the apex A
  record with a proxied placeholder (`AAAA 100::`, as `api` uses). Retire the static review Worker `sc911-website` (D4).

## Sign-off

| Role | Name | Date |
|---|---|---|
| Project owner (approves cutover) | Carlton Ray | 2026-11-30 |
| Cutover performed by | Carlton Ray | 2026-11-30 |
| Smoke test verified by | Claude Code (run for Carlton Ray): all checks passed | 2026-11-30 |

**Launch notes (2026-11-30).** All pages 200 in EN and ES, `/does-not-exist/` 404, old WordPress URLs 301 to the new pages and
`/documents/` files, `/files/` PDFs open without signing in, no `noindex`, `robots.txt` and `sitemap.xml` served, admin
redirects to Access, `/tools/add-recording/` 401, `www` and `http` 301 to the apex. `gis`, `board`, `budget`, `dashboard`
fine. `apps.shelbycounty911.org` returned 526 (a proxied CNAME to Microsoft, which has no certificate for that name; the apex route does not touch it). The record was deleted on 2026-12-01.

**2026-12-01:** the test Worker `sc911-cms-spike` got the custom domain `staging.shelbycounty911.org`, added to its Access app
(`staging.shelbycounty911.org/_emdash`), which now allows the District staff group so staff can practice there. Still `noindex`.
