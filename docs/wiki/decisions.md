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
- **Invite = Super Admin creates the user, the app shows a personal one-time invite link (7-day expiry).** The person opens it, enters Employee ID + email, chooses a password (typed twice on one screen) and is in. No temp password, no email service. (Changed same day from a temp-password flow the owner found too long.) The secret in the link is what stops a stranger from claiming an unclaimed account by guessing an ID and email; only its SHA-256 is stored. "Reset access" sends a fresh link, deletes the old password and signs the person out everywhere.
- **Passwords:** scrypt (N=65536) in a Node action, stored in a separate `credentials` table so a hash can't leak via employee queries. 5 wrong passwords lock the account for 15 minutes. Same error for every failure. A user can lock a colleague out for 15 minutes by guessing wrong; accepted.
- **Failures return, not throw,** in `passwordAuth:login` (transaction rollback would erase the failed-attempt counter).
- Open choice: no self-service "forgot password"; the Super Admin resets it.

## Redesign "Roastery Board" (owner approved 2026-12-16)

- **Look:** espresso ink on warm stone; colour only for lifecycle stage (5 phases) and delay (late / at risk / early). No gradients, glows or pulses. Spec kept in the owner's scratchpad, not in the repo.
- **Default theme follows the device setting** until the user picks one with the toggle. Only a picked choice is saved (key `nso-theme`, unchanged).
- **Sidebar collapses** on desktop (232px to a 72px icon rail). Choice saved in `nso.sidebar.collapsed`. Below 1024px the sidebar is a drawer; below 768px a bottom tab bar.
- **"Stores" is in the sidebar. "Editing" is now "Admin" in the UI** (route stays `/dashboard/editing`). Admin tabs: Users, Permissions, Task standards, Store registry; BD sees only Store registry.
- **Status labels are sentence case** ("LOI signed"). Stored values are unchanged.
- **Permissions tab keeps its "saved, not yet enforced" banner** until the grid is enforced.
- **Activate page is built** at `/activate?token=` (outside the login guard). Errors stay one generic message.
- **India map:** only the page chrome is restyled. The SVG outline and pins are unchanged. A real country map is the next task (owner's request).
