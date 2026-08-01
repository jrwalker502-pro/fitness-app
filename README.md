# Personal Fitness App

A cross-platform personal fitness app (PC browser + Android) for James.
Full architecture & roadmap: **[PLAN.md](PLAN.md)**.

**Live (any computer):** https://app-nine-alpha-33.vercel.app — sign in with your
app account; data is per-login and protected by row-level security.
**Repo:** https://github.com/jrwalker502-pro/fitness-app (private)
**Android:** sideload the APK (see below). **Cloud:** Supabase + a GitHub Action
keep-alive so the free tier never auto-pauses.

## Status

| Phase | What | State |
|-------|------|-------|
| **0** | Exercise browser: 1,324 exercises, filters, tap-to-animate | ✅ Done & verified |
| **1** | Supabase cloud sync + login + Android APK on both phones (3-device verified) | ✅ Done & verified |
| **2** | Routines + set logging (weight/dumbbell/kettlebell/band/reps/sets), rest timer, history | ✅ Done & verified |
| **3** | Track tab: water ring + supplements checklist + food diary (OFF search/barcode/custom) | ✅ Done & verified |
| **4** | Fitbit Stats: read steps/HR/sleep/weight from Health Connect on Android → synced to PC | ✅ Done & verified |
| **M** | Music remote on the workout screen (⏮⏯⏭ for Amazon Music/Spotify via Android media session) | ✅ Done & verified |
| **P** | Polish: app icon + splash, PWA/installable web, bug fixes from code review | ✅ Done & verified |
| 5 | Write workouts back to Fitbit | ⬜ deferred (needs heavy Google Health API cloud path) |

> Fitbit note: the legacy Fitbit Web API is closed to new apps + deprecating Sept 2026, so
> Phase 4 reads Fitbit data the free way — via Android Health Connect (`@capgo/capacitor-health`).
> See `docs/fitbit-data-path.md`. Write-back (Phase 5) is deferred; Health Connect is read-only.

## Run it (PC)

```bash
cd fitness-app/app
npm install      # first time only
npm run dev      # opens on http://localhost:5199
```

Then open **http://localhost:5199** in your browser and sign in (same login as the phones).

## Android

Installed on James's phones from `app/android/app/build/outputs/apk/debug/app-debug.apk`.
Rebuild + reinstall after code changes:

```bash
cd fitness-app/app && npm run build && npx cap sync android
cd android && export JAVA_HOME="C:/Program Files/Android/Android Studio/jbr" && ./gradlew assembleDebug
# then serve the apk folder: python -m http.server 8777 --bind 0.0.0.0
# phone (same Wi-Fi) downloads http://<PC-IP>:8777/app-debug.apk and installs over the old version
```

Cloud: Supabase project `khzexornoqbkirykiibm` (schema in `supabase/schema.sql`,
keys in `app/.env.local` — gitignored). Data is per-login; RLS keeps rows private.

> ✅ **Auto-pause solved (2026-08-01).** The free tier pauses after ~7 days idle (it did on
> 2026-07-31). `.github/workflows/supabase-keepalive.yml` now pings the DB every Mon + Thu
> from GitHub's servers — verified live (`HTTP 200 / Project is awake`). See
> `docs/keep-alive-setup.md`. If it ever does pause: open the Supabase dashboard and sign
> in; it restores in ~15s with no data loss.

## Deploying the web build

```bash
cd fitness-app/app
npx vercel deploy --yes --prod \
  --build-env VITE_SUPABASE_URL="$URL" --build-env VITE_SUPABASE_ANON_KEY="$KEY"
```

Two gotchas already handled, don't re-break them:
- **Deployment Protection** defaults to ON for new projects → the URL 302s to Vercel SSO.
  Turn it off at *Project → Settings → Deployment Protection* (needs a typed confirmation).
- **Food search needs a server hop.** OFF 503-blocks browser User-Agents on `/cgi/search.pl`,
  so production routes through `app/api/off.js` via a `vercel.json` rewrite. Do **not**
  rename it to a `[...path].js` catch-all — that filename deploys but never routes (404).

## Branding assets

Source art is `app/assets/logo.svg` (emerald dumbbell on near-black). Regenerate every
Android launcher icon + splash after editing it:

```bash
cd fitness-app/app
npx @capacitor/assets generate --android \
  --iconBackgroundColor '#0b0b0e' --iconBackgroundColorDark '#0b0b0e' \
  --splashBackgroundColor '#09090b' --splashBackgroundColorDark '#09090b'
```

Web icons (`public/pwa-192.png`, `pwa-512.png`, `apple-touch-icon.png`, `favicon-48.png`)
are rendered from the same SVG; `public/manifest.webmanifest` makes the PC build installable.

## Tech

- **Vite + React + TypeScript + Tailwind v4** — one codebase, later wrapped with
  Capacitor for an installable Android app.
- **Exercise data**: `app/public/exercises.json` — the MIT-licensed data from
  [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset)
  (1,324 exercises: muscle group, equipment, 9-language instructions, thumbnail, animation).
- **Media** (thumbnails + animation GIFs): hotlinked from the dataset repo via the
  jsDelivr CDN — nothing is re-hosted (decided 2026-07-13; see PLAN.md §10).
- **Food data**: Open Food Facts, free/no key. Barcode lookups go direct from the
  browser (CORS ok). Name search MUST go through the `/api/off/*` proxy (see
  `vite.config.ts`) because OFF 503-blocks generic-browser User-Agents on
  `search.pl` (verified 2026-07-14). In production this becomes an Edge
  Function / Capacitor native HTTP. Search is rate-limited ~10/min — the UI
  debounces and shows a "busy" notice.

## Layout

```
fitness-app/
  PLAN.md              # full verified architecture + roadmap
  README.md            # this file
  docs/                # raw research findings (JSON) from the design workflow
  app/                 # the Vite/React SPA
    public/exercises.json
    src/
      App.tsx          # browser: search, filters, grid, pagination
      types.ts         # Exercise data shape
      lib/data.ts      # data loading + CDN media URLs + facet counts
      components/
        ExerciseCard.tsx
        ExerciseModal.tsx   # tap-to-animate lightbox
```
