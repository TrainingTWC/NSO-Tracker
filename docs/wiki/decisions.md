# Decisions so far

Settled by the owner. Don't re-open without asking.

| Decision | Date | Consequence |
|----------|------|-------------|
| Internal Third Wave Coffee tool, **not part of Prism** | 2026-12-15 | No Prism data flows; "Prism" in old comments/files is history |
| To be **hosted on Third Wave's GitHub** (currently `TrainingTWC/NSO-Tracker`) | 2026-12-15 | Repo moves; update Pages base path and workflow (see runbook) |
| **New Convex database**, created by the owner | 2026-12-15 | Created: team `training-twc`, project `nso-tracker`, prod `scintillating-goshawk-841`, dev `robust-rooster-181`. Old `rare-tapir-96` is read-only reference. Data copied across 2026-12-15 (sessions deliberately not copied) |
| **Stays entirely on Convex**, no live Excel sync | 2026-12-15 | Convex is the single source of truth |
| **Excel download/upload comes later**, as an optional per-user feature | 2026-12-15 | **Not built. Don't build until asked.** |
| **The Prism webhook can go** | 2026-12-15 | **Done 2026-12-15:** `convex/http.ts` and `upsertCachedEmployee` deleted; no `PRISM_SYNC_SECRET` needed. The webhook URL now returns 404 |
| Security fixes are done on a branch and **never merged, pushed or deployed without the owner saying so** | 2026-12-15 | `security-hardening` is local only |

## Choices made while hardening (reasoned, change if you disagree)

- **Two admin tiers** (super admin vs admin) instead of the three inconsistent checks that existed. See [app.md](app.md).
- **Nobody edits their own role, department or active flag**, so a lone admin can't lock themselves out or promote themselves.
- **Employee directory is admin-only** because it holds phone numbers.
- **Login is Employee ID + work email + a 6-digit code emailed to that address (2026-12-16, owner's request; replaces the password login of 2026-12-15).** No passwords. Both ID and email must match one active employee; the employee list is the allow-list. Codes: random, 10-minute expiry, single use, only a salted SHA-256 is stored, 5 wrong guesses burn the code, 60 s between sends, 5 per hour per person. Every answer is the same whether or not the account exists.
- **Invite = Super Admin adds the user; the app emails them a link to the app** (nothing secret in it). Status in Admin: Not invited / Invited (email sent) / Active (has signed in). Re-sendable any time.
- **Email is sent through Resend from nsotracker@prismintelligence.in** (owner chose Resend; domain is on Cloudflare). Env vars on each Convex deployment: RESEND_API_KEY (secret, set in the dashboard only), APP_URL, EMAIL_FROM. The sign-in code is never stored in plain text or logged; the email action creates it and stores only the hash.
- **Failures return, not throw,** in `loginCodes:verifyCode` (a throw would roll back the wrong-guess counter).
- **No Cloudflare Access gate** (owner: "just the app login"). Open choice: anyone who can reach the site sees the login page; the code login is the only gate. Because the code goes to an email inbox, whoever controls that mailbox is that person.

## Redesign "Roastery Board" (owner approved 2026-12-16)

- **Look:** espresso ink on warm stone; colour only for lifecycle stage (5 phases) and delay (late / at risk / early). No gradients, glows or pulses. Spec kept in the owner's scratchpad, not in the repo.
- **Default theme follows the device setting** until the user picks one with the toggle. Only a picked choice is saved (key `nso-theme`, unchanged).
- **Sidebar collapses** on desktop (232px to a 72px icon rail). Choice saved in `nso.sidebar.collapsed`. Below 1024px the sidebar is a drawer; below 768px a bottom tab bar.
- **"Stores" is in the sidebar. "Editing" is now "Admin" in the UI** (route stays `/dashboard/editing`). Admin tabs: Users, Permissions, Task standards, Store registry; BD sees only Store registry.
- **Status labels are sentence case** ("LOI signed"). Stored values are unchanged.
- **Permissions tab keeps its "saved, not yet enforced" banner** until the grid is enforced.
- **No Activate or Change-password pages any more** (passwords are gone).

- **Hosting on Cloudflare, custom domain nsotracker.prismintelligence.in (2026-12-16, owner's choice over AWS).** Published straight from the owner's machine with wrangler; nothing pushed to GitHub. `vite.config.ts` base is `VITE_BASE` if set, else `/NSO-Tracker/` (so the old GitHub Pages build is unchanged).
- **India map is drawn by us from state-boundary data, no map library and no tiles (2026-12-17).** Shapes: `scripts/data/india-states.geojson`, from udit-001/india-maps-data (Census 2011 district boundaries, dissolved to 36 states/UTs and simplified 25% with mapshaper). It follows India's official outer boundary (all of J&K, Ladakh incl. Aksai Chin, Arunachal whole). **That dataset has no licence and says it was collected from public sources**, so check it before the map is shown outside the company. Regenerate with `node scripts/build-india-map.cjs` (writes `src/lib/indiaMapData.ts`). Mercator projection; pan/zoom/pinch implemented in `src/components/IndiaMap.tsx`.
- **Stores have no coordinates, only a free-text city and state.** `src/lib/indiaCities.ts` holds ~120 cities with spellings (Vigaz = Visakhapatnam, Delhi NCR = Delhi). Unknown city: pin at the middle of its state (dashed pin, noted under the map). Unknown state too: listed as "Not on the map". To add a city, add one line there. Possible later change: store latitude/longitude on the store.
- Pins close together become a count badge; same-city pins spread in a ring once zoomed in. Picking a store (pin or list) zooms to it.
- **Initial data comes from the owner's Excel (2026-12-17).** Loaded once; the app (Convex) is now the source of truth, not the sheet. Owner chose: all 887 sites including dropped, replace the 8 old stores, tasks only for live sites. Further sheet imports are a new request.
