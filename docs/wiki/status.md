# Status (as of 2026-12-15)

## Branch state

- `main` = original app + GitHub Pages fix. **Still has the security holes.** Branch `security-hardening` (all the work) was pushed to GitHub on 2026-12-16 (head 3616834). Not merged: merging to `main` triggers `deploy.yml`, which would publish the new frontend against the OLD Convex backend (rare-tapir-96) and break the Pages site. Decide what to do with that workflow first.
- `security-hardening` = all fixes below. **Local only: not pushed, not merged, not deployed.** Merge/deploy only when the owner says so.
- Old deployment `rare-tapir-96` is still running the *unfixed* backend. The fixes only protect it once deployed (or never, if you move to the new database first).

## Done

**Audit (level 1, data security)**: secrets, access control, personal data, storage, dependencies, open work. No secrets found in code or git history; `.env.local` is untracked.

**Hardening on `security-hardening`:**
- `upsertCachedEmployee` and `seedDemoEmployee` are internal-only (a public call could have created an admin account).
- Prism webhook deleted (404 on both new deployments).
- Every store/task/history/metrics/employee query needs a valid login token. The open `employees.list` is gone.
- Login is Employee ID + email + emailed 6-digit code (2026-12-16; replaces password and invite-link login). 14 local tests pass. Emails restyled (dark espresso + amber, big code). **Live:** Convex prod scintillating-goshawk-841 runs this backend; site at https://nsotracker.prismintelligence.in (Cloudflare Worker). Prod holds one account, EMP001 (SuperAdmin). Backups before the switch: prod-before-code-login.zip, dev-before-code-login.zip (outside the repo).
- One shared definition of admin; nobody edits their own role/department/active flag; employee directory admin-only; email clashes refused.
- `npm audit fix`: 0 vulnerabilities (was 22, 1 critical).
- `ErrorBoundary`: if a session is replaced or expires mid-use, the user lands on login instead of a blank page (found by the gstack review).

**Checked:** `npm run build` and `npx tsc -p convex --noEmit` pass. A 23-test suite of the security behaviour passes (kept in `reference/`, not wired into the repo, see runbook). gstack `/review` found 1 blocker (the blank page above, fixed) and 1 small bug (fixed). Employees table held one account (the owner's) on 2026-12-15.

## Redesign: "Roastery Board" (2026-12-16, working tree only)

- **Done (committed as a5334ed, not deployed):** tokens and fonts (`index.css`), UI kit (`src/components/ui/`), shell (sidebar, topbar, tab bar, drawer nav, collapsible rail), sign in (now a two-step emailed-code screen), dashboard, stores, store detail with task list and snag log, site editor, bulk editor, map chrome, timeline, analytics, admin. Legacy CSS removed.
- **Checks run:** `npm run build` and `npx tsc -p convex --noEmit` pass. Lint went from 77 to 17 problems (13 errors left are pre-existing in `convex/` and two context files).
- **Checked visually (headless Chrome):** sign in at 1440 and 390; shell at 1440, 900 and 390; collapsed rail; mobile nav drawer. Data screens were not seen with real data (no login in the sandbox).
- **Pending:** owner to look at every screen with real data in light and dark. Map pins are now accessible buttons. The emailed-code login and invite emails need real email set up to test end to end.

## Real India map (2026-12-17, committed on the branch, not deployed)

- State borders (official outline), zoom/pan/pinch, buttons, pins that cluster and spread, zoom to the chosen store. Checked in headless Chrome with fake pins (country view, zoom to Mumbai and Leh, dark theme, phone width). The real page was not opened with a login, and drag/pinch were not exercised in a real browser: the owner should try both.
- Known limits: Lakshadweep and the Andaman islands are tiny after simplification; the boundary data's licence is unclear (see decisions).

## Pending

**Medium (from the audit, not started)**
1. DPDP basics: privacy notice and consent, retention/deletion rule for leavers (people are only deactivated, never removed), limit who sees phone numbers, a short breach procedure.
2. Uploads: `generateUploadUrl` doesn't check file type or size; docket download links (`getStore`) are long-lived once issued.
3. Backups: turn on and test Convex backups; write down who can open the Convex dashboard.
4. Optional: a managed auth provider with cookie sessions. Session token is in localStorage today. No "forgot password" flow (admin resets).
5. Repo root clutter: `Prism 1.2 Pilot.*`, `Opening Walkthrough checklist (830.txt`, `1. Open in new tab.txt` are internal notes; remove before the repo goes on Third Wave's GitHub.

**Housekeeping and small gaps**
- `getCurrentUser` doesn't return `role`, so role-based UI never matches the server.
- `role_permissions` matrix isn't enforced anywhere (enforce it or delete it).
- Someone can burn a colleague's 5 codes/hour by requesting them; accepted trade-off. The screen still says "code sent" when a request is suppressed.
- No automated tests in the repo yet (suite exists in `reference/`).
- Pre-existing lint debt: about 80 `no-explicit-any` errors.
- Excel download/upload: **later, optional, not started** (see decisions).
