# Keep Supabase from auto-pausing

**Why:** Supabase's free tier pauses a project after ~7 days of no activity. That's what
happened on 2026-07-31 (endpoint went dead, app couldn't sync). Data is never lost — but
you have to sign in and restore it, which is friction you don't want mid-workout.

The workflow at `.github/workflows/supabase-keepalive.yml` pings the database **twice a week**
(Mon + Thu, 09:00 UTC) from GitHub's servers, so the project never sleeps. **Your PC does not
need to be on.** Free — public repos get unlimited Actions minutes, private repos get 2,000/mo
and this uses seconds.

**Verified 2026-08-01:** the exact curl in the workflow returned `HTTP 200` against the live
project.

---

## Setup (one time, ~5 minutes — James does this)

### 1. Put the project on GitHub
The repo needs to be on GitHub for Actions to run. From `fitness-app/`:

```bash
git init && git add . && git commit -m "Personal fitness app"
gh repo create fitness-app --private --source=. --push
```

> ⚠️ **Before pushing, confirm `app/.env.local` is ignored** (it holds your Supabase keys).
> `app/.gitignore` already contains `*.local`, so it is — but verify with `git status`
> that `.env.local` is NOT in the list of files to be committed.

### 2. Add the two secrets
GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
Add both (values are in `app/.env.local`):

| Secret name | Value |
|---|---|
| `SUPABASE_URL` | `https://khzexornoqbkirykiibm.supabase.co` |
| `SUPABASE_ANON_KEY` | the `VITE_SUPABASE_ANON_KEY` value (the *publishable* key — never the secret one) |

### 3. Turn it on and test
Repo → **Actions** tab → enable workflows if prompted → pick **Supabase keep-alive** →
**Run workflow**. A green check means it's working. After that it runs itself.

---

## If you'd rather not use GitHub

Just **open the app once a week** — any use resets the 7-day timer. That's genuinely all it takes.

A Windows Task Scheduler job could also do it, but only when your PC is on, which makes it
less reliable than the GitHub option.

## If it pauses again anyway
1. Go to https://supabase.com/dashboard/project/khzexornoqbkirykiibm
2. Sign in (Continue with GitHub) — visiting the project triggers the restore automatically
3. It's back in ~15–30 seconds. No data is lost.
