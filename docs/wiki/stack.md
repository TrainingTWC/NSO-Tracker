# Stack and how it's wired

- **Front end:** React 19, TypeScript, Vite, Tailwind 4, React Router (HashRouter), lucide icons.
- **Backend and database:** [Convex](https://convex.dev). Read `convex/_generated/ai/guidelines.md` before touching Convex code (CLAUDE.md requires it).
- **Email:** none. (Resend was removed with the OTP login.)
- **Hosting (today):** GitHub Pages via `.github/workflows/deploy.yml`, base path `/NSO-Tracker/` (`vite.config.ts`).

## File map

| Path | What's there |
|------|--------------|
| `convex/schema.ts` | Tables: employees, role_permissions, task_standards, credentials, sessions, stores, tasks, timeline_history |
| `convex/passwordAuth.ts` | Node actions: login, activate (from invite link), change password |
| `convex/invites.ts` | Admin `createInvite` and CLI `issueInviteCli` (invite link, 7-day expiry, hash only stored) |
| `convex/credentials.ts` | Internal DB steps for the above (lockout, invite check/consume, sessions, password storage) |
| `convex/auth.ts` | Current user, logout |
| `convex/employees.ts` | Session check, admin helpers, employee/permission/standard management, first-admin seed |
| `convex/stores.ts`, `convex/tasks.ts` | Store lifecycle, tasks, snag ledger, metrics |
| `convex/http.ts` | Removed (was the Prism webhook) |
| `src/lib/auth-context.tsx` | Login state; session token kept in `localStorage` |
| `src/components/ErrorBoundary.tsx` | Sends the user to login when a session dies mid-use |
| `src/pages/` | Dashboard, Stores, StoreDetail, SiteEditor, BulkSiteEditor, MapView, GanttChart, Analytics, Editing, Login |

## Access model (important)

- Login is a custom emailed code, not an auth provider. A successful code creates a row in `sessions`; the browser stores the token.
- **Every public query and mutation takes a `token` argument and checks it on the server** with `getAuthenticatedUser` (`convex/employees.ts`). The front end hiding a button is never the protection.
- Admin rules live in one place: `isSuperAdmin`, `isAdminUser`, `requireSuperAdmin`, `enforceDepartment` in `convex/employees.ts`. Use them; don't write new inline role checks.
- `seedDemoEmployee` is an `internalMutation`: only server code or the CLI can run them, never a browser.
- Passwords: scrypt hash in `credentials`; 5 wrong tries lock the account 15 min; every failure looks the same; an invite link works once and expires; tables `credentials` and `invites`.
- Gotcha: a Convex mutation that throws **rolls back its writes**. The failed-attempt counter only works because `passwordAuth:login` *returns* a failure instead of throwing.
