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

It also seeds the default task standards. Then sign in with Employee ID `EMP001` and that email: a code is emailed to you. (So the email setup below must be done first.) Invite everyone else in **Admin → Users → Add user**.

### Email setup (needed for sign-in codes and invites)

1. In Resend, add the domain `prismintelligence.in` and let it add its DNS records in Cloudflare; wait until it shows Verified.
2. Create a Resend API key (sending access only). **Put it in the Convex dashboard yourself** (deployment → Settings → Environment Variables) as `RESEND_API_KEY`. Never paste it into chat or a file.
3. Also set `APP_URL` = `https://nsotracker.prismintelligence.in` and `EMAIL_FROM` = `NSO Tracker <nsotracker@prismintelligence.in>` on each deployment (dev and prod separately).
4. Without `RESEND_API_KEY` nobody can sign in: the app says a code was sent but none arrives (a line "RESEND_API_KEY is not set" appears in the Convex logs).

## Deploy to the live site (nsotracker.prismintelligence.in)

The site is a Cloudflare Worker serving the built `dist` folder (config: `wrangler.jsonc`), account "Prismintelligence.in". The backend is Convex prod `scintillating-goshawk-841`. GitHub Pages and `deploy.yml` are untouched and still point at the old app.

1. Backend: `npx convex deploy` (check the target says `scintillating-goshawk-841`). Back up first: `npx convex export --prod --path <file>`.
2. Frontend, in **PowerShell** (Git Bash rewrites `/`):
   ```powershell
   $env:VITE_BASE='/'; $env:VITE_CONVEX_URL='https://scintillating-goshawk-841.convex.cloud'; npm run build
   $env:CLOUDFLARE_ACCOUNT_ID='<Prismintelligence.in account id>'; npx wrangler deploy
   ```
3. Prod needs `RESEND_API_KEY`, `APP_URL`, `EMAIL_FROM` set in the Convex dashboard (done 2026-12-16).

## Move to the new Convex database and Third Wave's GitHub

1. Create the Convex project; run `npx convex dev` once so `.env.local` points to it.
2. Set the env vars above on it; run the seed command.
3. In `.github/workflows/deploy.yml` replace the two hardcoded `VITE_CONVEX_*` URLs (`rare-tapir-96`) with `scintillating-goshawk-841` (still pending, needs owner OK).
4. In `vite.config.ts` set `base` to the new repo name (`/<repo-name>/`).
5. Move/push the repo only when the owner says so; enable GitHub Pages (source: GitHub Actions) in the new repo.
6. Remove the internal note files from the repo root first (see status).

## Security tests

`reference/convex-code-login.test.ts.txt` is the current login suite (14 tests; needs vitest + convex-test; it fakes the email service and fake timers). `reference/convex-password-login.test.ts.txt` is the previous password suite and `reference/convex-security.test.ts.txt` the older one; their login tests are obsolete, the token/admin tests still apply.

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
