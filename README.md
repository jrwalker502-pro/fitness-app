# Fitness App

A personal training log that runs as a web app and an Android app from one codebase: 1,324
exercises with animated demonstrations, routines and set logging, a rest timer, history, a
food diary, and Fitbit data pulled in through Android Health Connect.

Built for daily use on a phone at the gym and a browser at a desk, with the same account and
the same data on both.

## What it does

- **Exercise browser** — 1,324 exercises with muscle group, equipment, instructions in nine
  languages, thumbnail and animation. Search, filter, paginate, tap to animate.
- **Routines and logging** — build a routine, log weight / dumbbell / kettlebell / band / reps
  / sets, rest timer between sets, full history.
- **Track** — water ring, supplement checklist, and a food diary backed by Open Food Facts
  (name search, barcode, custom entries).
- **Fitbit stats** — steps, heart rate, sleep and weight read from Android Health Connect and
  synced to the web app.
- **Music remote** — previous / play-pause / next for whatever the phone is playing, from the
  workout screen.
- **Installable** — PWA on desktop, Capacitor-wrapped APK on Android.

## Stack

Vite · React · TypeScript · Tailwind CSS 4 · Capacitor (Android) · Supabase (auth + Postgres
with row-level security) · Open Food Facts · Health Connect

## Run it

```bash
cd app
npm install
npm run dev        # http://localhost:5199
```

Environment (`.env.local`, gitignored):

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

The schema is in `supabase/schema.sql`. Row-level security scopes every row to the signed-in
user.

## Build the Android app

```bash
cd app && npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK lands in `android/app/build/outputs/apk/debug/`.

## Notes from building it

- **The Supabase free tier pauses after ~7 days idle.** `.github/workflows/supabase-keepalive.yml`
  pings it twice a week from GitHub's runners.
- **Open Food Facts blocks browser user-agents on `/cgi/search.pl`.** Name search goes through
  `app/api/off.js` via a `vercel.json` rewrite; barcode lookups work direct from the browser.
- **Vercel Deployment Protection defaults to on**, which makes the production URL 302 to SSO.
  It has to be turned off per project.
- **The legacy Fitbit Web API is closed to new apps and deprecating in 2026**, so health data
  is read through Health Connect instead. That path is read-only, so write-back is not
  implemented.
- Exercise data and media come from the MIT-licensed
  [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), hotlinked
  through jsDelivr rather than re-hosted.

## Layout

```
app/                 Vite/React SPA
  src/               screens, components, data layer
  api/off.js         Open Food Facts search proxy
  public/            exercises.json, PWA icons, manifest
supabase/schema.sql  tables + row-level security
docs/                research notes
PLAN.md              architecture and roadmap
```
