# Runbook

## Run it locally

```bash
npm install
npx convex dev        # links/creates a Convex dev deployment, writes .env.local, pushes functions (needs a Convex login)
npm run dev           # in a second terminal: Vite on http://localhost:5173
```

`.env.local` (never commit; `*.local` is git-ignored) holds `CONVEX_DEPLOYMENT`, `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`.

Checks before any merge:

```bash
npm run build && npx tsc -p convex --noEmit && npm audit
```

## Server environment variables (set on the Convex deployment, not in git)

```bash
# none are required now (login no longer sends email)
# set each on BOTH deployments (dev robust-rooster-181 and prod scintillating-goshawk-841); add --prod for prod
```

## Seed the first admin on a new database

There is no signup, so a new database has nobody who can log in. Create the first super admin from a trusted terminal (this function is internal, so it can't be reached from a browser):

```bash
npx convex run employees:seedDemoEmployee '{"email":"you@thirdwavecoffee.in","name":"Your Name"}'
```

It also seeds the default task standards. Then give that admin a temporary password (printed in your terminal only, shown once):

```bash
npx convex run passwordAuth:issueTempPasswordCli '{"email":"you@thirdwavecoffee.in"}'   # add --prod for prod
```

Sign in with Employee ID `EMP001`, that email and the temp password, and choose your own password when asked. Then invite everyone else in **Editing → Users → Add User** (the app shows each person's one-time temp password; fill in phone numbers there).

## Move to the new Convex database and Third Wave's GitHub

1. Create the Convex project; run `npx convex dev` once so `.env.local` points to it.
2. Set the env vars above on it; run the seed command.
3. In `.github/workflows/deploy.yml` replace the two hardcoded `VITE_CONVEX_*` URLs (`rare-tapir-96`) with `scintillating-goshawk-841` (still pending, needs owner OK).
4. In `vite.config.ts` set `base` to the new repo name (`/<repo-name>/`).
5. Move/push the repo only when the owner says so; enable GitHub Pages (source: GitHub Actions) in the new repo.
6. Remove the internal note files from the repo root first (see status).

## Security tests

`reference/convex-password-login.test.ts.txt` is the current login suite (12 tests, needs vitest `environment: "node"` because login runs on Node). The older suite below predates the password login: its login-code and webhook tests no longer apply, its token/admin tests still do. It was (23 tests: login-code limits, token-gated queries, [webhook secret: those tests no longer apply, the webhook was removed], admin and self-edit rules, seed) was run in a throwaway copy using the repo's documented harness. To use it in the repo:

```bash
npm i -D convex-test vitest @edge-runtime/vm
# vitest.config.ts: test: { environment: "edge-runtime", server: { deps: { inline: ["convex-test"] } } }
# copy the .txt to convex/security.test.ts, run: npx vitest run
```

Note: `convex-test` calls any function directly, so it cannot prove a function is hidden from browsers; the suite checks the `isInternal` flag instead.

## Tools installed on the owner's machine (2026-12-15)

- gstack skills (from `github.com/garrytan/gstack`) in `~/.claude/skills/`: `/review`, `/qa`, `/careful` and others. It also added a destructive-command guard hook and a session timeline hook to `~/.claude/settings.json`, and Bun in `~/.local/bin`. Uninstall: `~/.claude/skills/gstack/bin/gstack-uninstall`.

## New deployments (set up 2026-12-15)

- Team `training-twc`, project `nso-tracker`. Prod `scintillating-goshawk-841`, dev `robust-rooster-181`. Same `security-hardening` backend on both, same data (1 employee, 8 stores, 96 tasks, 13 task standards, 2 history rows). Sessions were not copied.
- The frontend and `deploy.yml` still point at the OLD `rare-tapir-96`. Moving them is a separate step.
- CLI accounts: this folder is bound to saved account `twc-nso` (can see only `training-twc`). The older saved account `training-twc` is the login that owns `rare-tapir-96`. Switch with `npx convex account select <name> --force`.
- Deploy dev: `npx convex dev --once`. Deploy prod: `npx convex deploy` (check with `--dry-run` first; target must read `scintillating-goshawk-841`).
- Import gotcha: a zip from another deployment clashes with table numbers once the schema is pushed; on an empty deployment use `npx convex import --replace-all`.
- Backups: Convex dashboard, deployment `scintillating-goshawk-841`, Settings, Backups (turn on periodic backup). Manual: `npx convex export --prod --include-file-storage --path <file>.zip`. Keep exports outside the repo (they hold employee data).
