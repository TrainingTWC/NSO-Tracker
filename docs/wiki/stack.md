# Stack and how it's wired

- **Front end:** React 19, TypeScript, Vite, Tailwind 4, React Router (HashRouter), lucide icons.
- **Backend and database:** [Convex](https://convex.dev). Read `convex/_generated/ai/guidelines.md` before touching Convex code (CLAUDE.md requires it).
- **Email:** Resend, used only for login codes.
- **Hosting (today):** GitHub Pages via `.github/workflows/deploy.yml`, base path `/NSO-Tracker/` (`vite.config.ts`).

## File map

| Path | What's there |
|------|--------------|
| `convex/schema.ts` | Tables: employees, role_permissions, task_standards, login_otps, login_throttle, sessions, stores, tasks, timeline_history |
| `convex/auth.ts` | Request and verify login code, current user, logout, email sender |
| `convex/employees.ts` | Session check, admin helpers, employee/permission/standard management, first-admin seed |
| `convex/stores.ts`, `convex/tasks.ts` | Store lifecycle, tasks, snag ledger, metrics |
| `convex/http.ts` | The Prism employee-sync webhook (to be removed, see decisions) |
| `convex/security.ts` | Hashing, constant-time compare, secure 6-digit code (no Convex functions here) |
| `src/lib/auth-context.tsx` | Login state; session token kept in `localStorage` |
| `src/components/ErrorBoundary.tsx` | Sends the user to login when a session dies mid-use |
| `src/pages/` | Dashboard, Stores, StoreDetail, SiteEditor, BulkSiteEditor, MapView, GanttChart, Analytics, Editing, Login |

## Access model (important)

- Login is a custom emailed code, not an auth provider. A successful code creates a row in `sessions`; the browser stores the token.
- **Every public query and mutation takes a `token` argument and checks it on the server** with `getAuthenticatedUser` (`convex/employees.ts`). The front end hiding a button is never the protection.
- Admin rules live in one place: `isSuperAdmin`, `isAdminUser`, `requireSuperAdmin`, `enforceDepartment` in `convex/employees.ts`. Use them; don't write new inline role checks.
- `upsertCachedEmployee` and `seedDemoEmployee` are `internalMutation`: only server code or the CLI can run them, never a browser.
- Login codes: stored as a hash, 5 wrong guesses kill the code, 60 s gap and 5 codes per hour per email, every failure looks the same, nothing is logged.
- Gotcha: a Convex mutation that throws **rolls back its writes**. The wrong-guess counter only works because `verifyOtp` *returns* a failure instead of throwing.
