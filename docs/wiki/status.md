# Status (as of 2026-12-15)

## Branch state

- `main` = original app + GitHub Pages fix. **Still has the security holes.**
- `security-hardening` = all fixes below. **Local only: not pushed, not merged, not deployed.** Merge/deploy only when the owner says so.
- Old deployment `rare-tapir-96` is still running the *unfixed* backend. The fixes only protect it once deployed (or never, if you move to the new database first).

## Done

**Audit (level 1, data security)**: secrets, access control, personal data, storage, dependencies, open work. No secrets found in code or git history; `.env.local` is untracked.

**Hardening on `security-hardening`:**
- `upsertCachedEmployee` and `seedDemoEmployee` are internal-only (a public call could have created an admin account).
- Webhook is closed unless `PRISM_SYNC_SECRET` is set, compares in constant time, validates its input, can't assign Admin.
- Every store/task/history/metrics/employee query needs a valid login token. The open `employees.list` is gone.
- Login: secure random codes stored hashed, 5 guesses per code, 60 s gap and 5 codes/hour, identical responses for every failure and unknown emails, code no longer logged.
- One shared definition of admin; nobody edits their own role/department/active flag; employee directory admin-only; email clashes refused.
- `npm audit fix`: 0 vulnerabilities (was 22, 1 critical).
- `ErrorBoundary`: if a session is replaced or expires mid-use, the user lands on login instead of a blank page (found by the gstack review).

**Checked:** `npm run build` and `npx tsc -p convex --noEmit` pass. A 23-test suite of the security behaviour passes (kept in `reference/`, not wired into the repo, see runbook). gstack `/review` found 1 blocker (the blank page above, fixed) and 1 small bug (fixed). Employees table held one account (the owner's) on 2026-12-15.

## Pending

**Medium (from the audit, not started)**
1. DPDP basics: privacy notice and consent, retention/deletion rule for leavers (people are only deactivated, never removed), limit who sees phone numbers, a short breach procedure.
2. Uploads: `generateUploadUrl` doesn't check file type or size; docket download links (`getStore`) are long-lived once issued.
3. Backups: turn on and test Convex backups; write down who can open the Convex dashboard.
4. Move login to a proper provider (Clerk/Auth0) with cookie sessions, and a verified Resend sender domain (`onboarding@resend.dev` is Resend's test sender; it is believed to deliver only to the Resend account owner).
5. Repo root clutter: `Prism 1.2 Pilot.*`, `Opening Walkthrough checklist (830.txt`, `1. Open in new tab.txt` are internal notes; remove before the repo goes on Third Wave's GitHub.

**Housekeeping and small gaps**
- Delete the Prism webhook (`convex/http.ts`) and its secret, per decision.
- `getCurrentUser` doesn't return `role`, so role-based UI never matches the server.
- `role_permissions` matrix isn't enforced anywhere (enforce it or delete it).
- Login codes are plain SHA-256; HMAC with a server secret would be stronger.
- Someone can burn a colleague's 5 codes/hour by requesting them; accepted trade-off. The screen still says "code sent" when a request is suppressed.
- No automated tests in the repo yet (suite exists in `reference/`).
- Pre-existing lint debt: about 80 `no-explicit-any` errors.
- Excel download/upload: **later, optional, not started** (see decisions).
