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
- **Failures return, not throw,** in `verifyOtp` (transaction rollback would erase the attempt counter).
- **Hash-only storage for login codes.** Plain SHA-256 of a 6-digit code is weak against a database leak; an HMAC with a server secret would be stronger (not done).
