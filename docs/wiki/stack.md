# Stack and how it's wired

- **Front end:** React 19, TypeScript, Vite, Tailwind 4, React Router (HashRouter), lucide icons.
- **Backend and database:** [Convex](https://convex.dev). Read `convex/_generated/ai/guidelines.md` before touching Convex code (CLAUDE.md requires it).
- **Email:** Resend (HTTPS API from a Convex action), sender nsotracker@prismintelligence.in.
- **Hosting:** Cloudflare Worker (static assets) at https://nsotracker.prismintelligence.in, built with `VITE_BASE=/` (`wrangler.jsonc`). GitHub Pages + `deploy.yml` (base `/NSO-Tracker/`, old app) are left untouched.

## File map

| Path | What's there |
|------|--------------|
| `convex/schema.ts` | Tables: employees, role_permissions, task_standards, invites, login_codes, sessions, stores, tasks, timeline_history |
| `convex/loginCodes.ts` | `requestCode` and `verifyCode` (public), `storeCode` and `employeeBasics` (internal): code rules, limits, sessions |
| `convex/invites.ts` | Super Admin `sendInvite` (records it, queues the invite email) |
| `convex/email.ts`, `convex/codeUtil.ts` | Internal email senders (Resend) and code/hash helpers |
| `convex/auth.ts` | Current user, logout |
| `convex/employees.ts` | Session check, admin helpers, employee/permission/standard management, first-admin seed |
| `convex/stores.ts`, `convex/tasks.ts` | Store lifecycle, tasks, snag ledger, metrics |
| `convex/http.ts` | Removed (was the Prism webhook) |
| `src/lib/auth-context.tsx` | Login state; session token kept in `localStorage` |
| `src/components/ErrorBoundary.tsx` | Sends the user to login when a session dies mid-use |
| `src/pages/` | Dashboard, Stores, StoreDetail, SiteEditor, BulkSiteEditor, MapView, GanttChart, Analytics, Editing (Admin), Login |
| `src/components/IndiaMap.tsx`, `src/lib/indiaMapData.ts` (generated), `src/lib/indiaCities.ts`, `scripts/` | The India map: renderer, state shapes, city lookup, shape generator |

## Access model (important)

- Login is a custom emailed code, not an auth provider. A successful code creates a row in `sessions`; the browser stores the token.
- **Every public query and mutation takes a `token` argument and checks it on the server** with `getAuthenticatedUser` (`convex/employees.ts`). The front end hiding a button is never the protection.
- Admin rules live in one place: `isSuperAdmin`, `isAdminUser`, `requireSuperAdmin`, `enforceDepartment` in `convex/employees.ts`. Use them; don't write new inline role checks.
- `seedDemoEmployee` is an `internalMutation`: only server code or the CLI can run them, never a browser.
- Codes: 6 digits, salted SHA-256 in `login_codes`, 10-minute expiry, single use, 5 wrong guesses burn it, 60 s gap and 5 per hour per person; every failure looks the same.
- Gotcha: a Convex mutation that throws **rolls back its writes**. The wrong-guess counter only works because `loginCodes:verifyCode` *returns* a failure instead of throwing.
