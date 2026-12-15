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
npx convex env set RESEND_API_KEY <key>          # needed to email login codes
npx convex env set PRISM_SYNC_SECRET <long-random>   # only if the webhook still exists; without it the webhook is closed
```

## Seed the first admin on a new database

There is no signup, so a new database has nobody who can log in. Create the first super admin from a trusted terminal (this function is internal, so it can't be reached from a browser):

```bash
npx convex run employees:seedDemoEmployee '{"email":"you@thirdwavecoffee.in","name":"Your Name"}'
```

It also seeds the default task standards. Log in with that email, then add everyone else in **Editing → Users** (fill in phone numbers there).

## Move to the new Convex database and Third Wave's GitHub

1. Create the Convex project; run `npx convex dev` once so `.env.local` points to it.
2. Set the env vars above on it; run the seed command.
3. In `.github/workflows/deploy.yml` replace the two hardcoded `VITE_CONVEX_*` URLs (`rare-tapir-96`) with the new ones.
4. In `vite.config.ts` set `base` to the new repo name (`/<repo-name>/`).
5. Move/push the repo only when the owner says so; enable GitHub Pages (source: GitHub Actions) in the new repo.
6. Remove the internal note files from the repo root first (see status).

## Security tests

The suite in `reference/convex-security.test.ts.txt` (23 tests: login-code limits, token-gated queries, webhook secret, admin and self-edit rules, seed) was run in a throwaway copy using the repo's documented harness. To use it in the repo:

```bash
npm i -D convex-test vitest @edge-runtime/vm
# vitest.config.ts: test: { environment: "edge-runtime", server: { deps: { inline: ["convex-test"] } } }
# copy the .txt to convex/security.test.ts, run: npx vitest run
```

Note: `convex-test` calls any function directly, so it cannot prove a function is hidden from browsers; the suite checks the `isInternal` flag instead.

## Tools installed on the owner's machine (2026-12-15)

- gstack skills (from `github.com/garrytan/gstack`) in `~/.claude/skills/`: `/review`, `/qa`, `/careful` and others. It also added a destructive-command guard hook and a session timeline hook to `~/.claude/settings.json`, and Bun in `~/.local/bin`. Uninstall: `~/.claude/skills/gstack/bin/gstack-uninstall`.
