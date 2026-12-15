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
- **Login is Employee ID + email + password, invite-only (2026-12-15, owner's request).** The OTP/email-code login and the Resend dependency were removed. All three fields must match one active employee.
- **Invite = Super Admin creates the user, the app shows a one-time temporary password** to pass on privately. No email service is needed. The temp password forces a change at first sign-in, and the server blocks all data until it is changed. "Reset password" does the same and signs the person out everywhere.
- **Passwords:** scrypt (N=65536) in a Node action, stored in a separate `credentials` table so a hash can't leak via employee queries. 5 wrong passwords lock the account for 15 minutes. Same error for every failure. A user can lock a colleague out for 15 minutes by guessing wrong; accepted.
- **Failures return, not throw,** in `passwordAuth:login` (transaction rollback would erase the failed-attempt counter).
- Open choice: no self-service "forgot password"; the Super Admin resets it.
