# NSO Tracker wiki

Short notes so you (or a future Claude session) can catch up in five minutes.
Read this page first, then only the page you need.

| Page | Read it for |
|------|-------------|
| [app.md](app.md) | What the app does, step by step, and who can do what |
| [stack.md](stack.md) | Tech stack, file map, how login and access checks work |
| [decisions.md](decisions.md) | Decisions already made (don't re-argue them) |
| [status.md](status.md) | What's done, what's pending, branch state |
| [runbook.md](runbook.md) | Run it, seed the first admin, env vars, tests, move to a new Convex/GitHub |
| [reference/](reference/) | Saved test suite for the security behaviour |

## Keeping this wiki alive

- **Update it in the same change** as the work: new decision → `decisions.md`, finished or newly found work → `status.md`, changed run/setup steps → `runbook.md`.
- Keep it short. Facts the code already shows (function bodies, field lists) don't belong here. Decisions, reasons, gotchas and state do.
- Put a date on anything that can go stale. Last full refresh: **2026-12-15**.
- Never put secrets, phone numbers or real employee data in here.
