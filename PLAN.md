# Personal Fitness App — Build-Ready Architecture Plan

*Lead-architect plan for James's personal (single-user) fitness app. Every integration claim below is grounded in the supplied adversarial verification; inferences and unverified figures are labeled as such per the no-guessing rule.*

---

## 1. Executive summary

A **single React web codebase** (Vite + React 19 + Tailwind v4) serves two targets from one build: a **Vercel-hosted PWA** for James's Windows PC browser, and a **Capacitor-wrapped Android APK** for his phone (installable, with native camera + Health Connect access that a plain PWA cannot reach). **Supabase free tier** is the cloud backbone — Postgres (workouts, nutrition, logs), Storage (exercise media), Auth (single user), and Edge Functions (the only place API secrets live: Fitbit token exchange, USDA proxy). The **1,324-exercise hasaneyldrm dataset** is bulk-imported into Postgres, its 180×180 thumbnails/GIFs cached in a Storage bucket, and surfaced as a filterable browser where tapping a thumbnail plays the animation. **Health data flows one direction cleanly and one direction with a caveat**: the phone *reads* steps/heart-rate/sleep/weight from **Android Health Connect** (which is where Samsung Health deposits its data — no Samsung SDK exists), and separately connects to the **Fitbit Web API** over OAuth-PKCE to read Fitbit metrics and to *write* summary workout/food/water logs. Nutrition is barcode-first via **@capacitor-mlkit/barcode-scanning → Open Food Facts (no key) → USDA fallback (free key)**. Everything runs on free tiers; nothing is deleted.

**The single biggest architectural constraint** (see §2): *no maintained Capacitor plugin can write a true exercise/workout session into Health Connect.* v1 therefore **reads** workouts from Health Connect and **pushes** completed workouts to **Fitbit's activity-log endpoint** instead.

---

## 2. Verified facts & corrections

Verdicts folded in from the adversarial pass. "Held up" = confirmed at primary source; anything that did **not** hold up to a naive expectation is flagged with the corrected fact.

| # | Claim / assumption | Verdict | Corrected / load-bearing fact |
|---|---|---|---|
| 1 | Dataset repo accessible, 1,324 exercises, every record has muscle group + equipment + instructions + thumbnail + animation | ✅ Held (high) | `data/exercises.json`, array length **1,324**, 0 records missing `image`/`gif_url`/`instructions.en`. Keep `id` as zero-padded **TEXT** (do not cast to int). |
| 2 | Thumbnails/animations are self-hosted committed files (not external CDN) | ✅ Held (high) | 180×180 JPGs in `images/`, 180×180 **GIFs** (not MP4) in `videos/`; pattern `{id}-{media_id}.{ext}`; paths are relative. Raw fetch returned HTTP 200 for both. |
| 3 | Dataset is MIT / free to use | ⚠️ **Partially — did NOT fully hold** | **Split license.** *Text/metadata = MIT* (free to use/sell). ***Media (JPGs + GIFs) = Gym Visual's property, NOT MIT*** — redistributed in-repo by a repo-specific permission at 180×180 only, `© Gym visual` attribution required. **Cloning ≠ a media license.** Worse: on **2026-06-30 the repo nulled all media** citing "conflicting ownership claims," then restored it. → **Decision for James, §10.** For a *personal single-user* app the exposure is low, but do not treat the GIFs as freely redistributable. |
| 4 | "Google Health" / Google Fit for sync | ❌ **Did NOT hold — dead end** | Google Fit APIs (incl. REST) **deprecated; no new signups since 2024-05-01; support ends end of 2026.** Verbatim banner confirmed. **Build zero Google Fit code.** James's "Google Health" resolves to **on-device Health Connect** (the correct target). A separate *cloud* "Google Health API" exists for server integrations — out of scope, do not conflate. |
| 5 | Health Connect can write my workout sessions | ❌ **Did NOT hold** | **No maintained Capacitor plugin writes an ExerciseSession to Health Connect.** `@capgo/capacitor-health` marks workouts **read-only** (`queryWorkouts()`); `ubie-oss capacitor-health-connect` has **no ExerciseSession type** and is stale (last publish 2024-08-29). → v1 **reads** workouts from HC; **pushes** workouts to **Fitbit**. Writing to HC would require forking a plugin + native `ExerciseSessionRecord` code (deferred). |
| 6 | Health Connect can log hydration/nutrition | ❌ **Did NOT hold** | Neither plugin reads/writes **Hydration or Nutrition**. → water + food push to **Fitbit's** nutrition/water endpoints only. |
| 7 | `@capgo/capacitor-health` is the maintained HC plugin | ✅ Held (high) | npm latest **8.9.3**, modified 2026-07-11, Capacitor 8, MIT, read+write via `saveSample()`; exposes `requestHistoryAccess` (needed — see #12). Verified `github.com/Cap-go/capacitor-health`. |
| 8 | Fitbit Web API is free and can read+write | ✅ Held (high) | Free. **OAuth 2.0 Authorization Code + PKCE** (recommended for mobile), custom-scheme redirect, **Chrome Custom Tab — WebView explicitly prohibited.** Writes: summary **activity log** (`POST …/activities.json`), **weight, food, water, sleep**. Rate limit **150 req/hr/user**. |
| 9 | Fitbit works for James's single account | ✅ Held — favorable | A **Personal-type** Fitbit app can only touch the **developer's own account**. Since James is the only user, **Personal type is exactly right** (also grants intraday data free). Multi-user would need Client/Server type — not needed. |
| 10 | Fitbit activity write = full workout | ⚠️ Caveat | The write is a **summary entry** (name/duration/calories/distance), **not** a rich GPS/interval/set-by-set upload. Adequate for "logged a strength session" attribution. |
| 11 | Samsung syncs via Health Connect (no SDK) | ✅ Held with caveats | Samsung Health writes steps/exercise/HR/sleep into Health Connect (since v6.22.5, Oct 2022); app **reads Samsung data indirectly**. Caveats: user must grant Samsung Health→HC write permission **+** enable Samsung's data-processing consent; **documented intermittent 2026 sync failures** (steps/exercise stop writing after Samsung app updates). No public Samsung SDK (partner-gated). |
| 12 | Health Connect history | ✅ Held | Reads capped to **~last 30 days** unless the app holds **`READ_HEALTH_DATA_HISTORY`** (`requestHistoryAccess`). Also: requires a **published privacy policy** in the permission dialog, min **Android 8 (API 26)**; pre-Android-14 needs the HC app from Play Store. |
| 13 | Open Food Facts = free barcode lookup, no key | ✅ Held (high) | Reads free, **no key**; requires `User-Agent: AppName/Version (ContactEmail)`. Endpoint `GET /api/v3/product/{barcode}.json`. Limits **15 req/min product**, **10 req/min search**; **full-text search not in main API**. Crowd-sourced → coverage gaps common (strongest in EU). |
| 14 | USDA FoodData Central = free, richer nutrients | ✅ Held (high) | **CC0 public domain**, but **needs a data.gov key on every request** (free instant email from `fdc.nal.usda.gov/api-key-signup`). **1,000 req/hr** real key (DEMO_KEY only 30/hr, 50/day). `X-RateLimit-*` headers; 429 on overage. **Not barcode-first** — pair with OFF for scanning. |
| 15 | Barcode plugin choice | ✅ Held (high) | Use **`@capacitor-mlkit/barcode-scanning`** (ML Kit, Android+iOS, maintained; release May 2026). **`@capacitor-community/barcode-scanner` is deprecated/archived** since 2024-10-10 → do not use. |
| 16 | James has prior Capacitor/Supabase/Vite/PWA/barcode work | ❌ **Did NOT hold — all greenfield** | Session search returned **zero hits** for Capacitor, Vite, barcode, PWA, Supabase-as-owned-project. Battle-tested stack is **Next.js 16 + React 19 + Tailwind v4 + Vercel Hobby**. → reuse Tailwind tokens/components + deploy pattern; treat the native shell + DB as new ground (§8, §10). |

---

## 3. System architecture diagram

```mermaid
flowchart LR
    subgraph PC["🖥️ Windows PC (browser)"]
        PWA["PWA / Vercel-hosted SPA\nVite + React 19 + Tailwind v4\n(manual barcode entry only)"]
    end

    subgraph PHONE["📱 Android phone"]
        CAP["Capacitor APK\nsame React SPA\n+ native plugins"]
        MLKIT["@capacitor-mlkit\nbarcode (camera)"]
        HCPLUG["@capgo/capacitor-health\n(Health Connect bridge)"]
        CAP --- MLKIT
        CAP --- HCPLUG
    end

    subgraph SB["☁️ Supabase (free tier)"]
        PG[("Postgres\nplans · routines · logs\nfoods · water · supplements\nexercises · health_metrics")]
        ST[("Storage bucket\nexercise-media\n180×180 JPG/GIF")]
        AUTH["Auth (single user)"]
        EF["Edge Functions\n🔐 Fitbit token exchange\n🔐 USDA proxy"]
    end

    subgraph DEVICE_HC["Health Connect (on-device hub)"]
        SAMSUNG["Samsung Health\n→ writes steps/exercise/HR/sleep"]
        HC["Health Connect store"]
        SAMSUNG --> HC
    end

    subgraph FITBIT["Fitbit Web API (cloud, OAuth-PKCE)"]
        FB["read: activity/HR/sleep/weight\nwrite: summary activity, food, water"]
    end

    PWA <-->|"REST / realtime (RLS)"| PG
    CAP <-->|"REST / realtime (RLS)"| PG
    PWA -->|read media URLs| ST
    CAP -->|read media URLs| ST
    PWA --- AUTH
    CAP --- AUTH

    HCPLUG -->|"READ steps/HR/sleep/weight\n(incl. Samsung data)"| HC
    HCPLUG -->|cache reads| PG

    CAP -->|"Custom Tab OAuth-PKCE"| FB
    EF <-->|"token exchange (client secret)"| FB
    CAP -->|"push completed workout / food / water"| EF --> FB
    FB -->|"read metrics"| EF --> PG

    classDef dead fill:#3a1f1f,stroke:#a33;
```

**ASCII fallback (data-flow spine):**

```
PC browser (PWA) ─┐
                  ├──► Supabase [Postgres + Storage + Auth + Edge Fns] ◄─┐
Android app (Cap) ─┘                                                      │
       │                                                                  │
       ├──► Health Connect (READ steps/HR/sleep/weight)  ◄── Samsung Health
       │        └─ workouts are READ-ONLY (cannot write sessions) ✗
       │
       └──► Fitbit Web API (OAuth-PKCE via Custom Tab)
                READ activity/HR/sleep/weight
                WRITE summary workout / food / water   ◄─ (secret exchange via Edge Fn)

   ✗ Google Fit — DEAD, no code
   ✗ Health Connect hydration/nutrition — unavailable via plugins
```

---

## 4. Supabase data model (PostgreSQL DDL)

Notes baked in: `exercises.id` stays **TEXT** (zero-pad preserved); reference tables (`exercises`, `muscle_groups`, `equipment`) are **public read**; every user table has **RLS `user_id = auth.uid()`**. `secondary_muscles`, `instructions`, `instruction_steps` land as JSON/array per the import guidance, with normalized lookups added for clean filter facets.

```sql
-- ========== AUTH / PROFILE ==========
-- Supabase provides auth.users. Add a profile row per user.
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text,
  units             text not null default 'metric',   -- 'metric' | 'imperial'
  daily_water_goal_ml   integer not null default 2500,
  default_serving_ml    integer not null default 250,
  fitbit_connected  boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ========== REFERENCE / NORMALIZATION (public read) ==========
create table public.muscle_groups (
  id             serial primary key,
  raw_name       text unique not null,   -- e.g. 'lats', 'latissimus dorsi'
  canonical_name text not null,          -- e.g. 'Latissimus Dorsi'  (dedupes 29 messy values)
  body_region    text                    -- 'back' | 'legs' | 'arms' | ...
);

create table public.equipment (
  id        serial primary key,
  raw_name  text unique not null,        -- 'dumbbell','kettlebell','band','resistance band',...
  category  text                         -- 'free-weight' | 'machine' | 'bodyweight' | 'band'
);

-- ========== EXERCISES (imported from exercises.json) ==========
create table public.exercises (
  id                text primary key,          -- '0001' — KEEP zero-padded TEXT
  name              text not null,
  category          text,
  body_part         text,                       -- 10-value enum
  equipment         text,                       -- raw string from dataset
  equipment_id      integer references public.equipment(id),
  muscle_group      text,                       -- raw primary synergist string
  primary_muscle_id integer references public.muscle_groups(id),
  target            text,                       -- primary target muscle string
  secondary_muscles text[] not null default '{}',   -- native PG array
  instructions      jsonb not null,             -- {en,es,it,tr,ru,zh,hi,pl,ko}
  instruction_steps jsonb not null,             -- per-lang array of steps
  image             text not null,              -- storage path or relative repo path
  gif_url           text not null,
  media_id          text,
  attribution       text not null,              -- '© Gym visual — https://gymvisual.com/'
  media_status      text not null default 'bundled', -- 'bundled'|'missing'|'placeholder'
  created_at        timestamptz
);
create index exercises_body_part_idx   on public.exercises(body_part);
create index exercises_equipment_idx   on public.exercises(equipment);
create index exercises_muscle_idx      on public.exercises(muscle_group);
create index exercises_name_trgm_idx   on public.exercises using gin (name gin_trgm_ops); -- name search
create index exercises_secmusc_idx     on public.exercises using gin (secondary_muscles); -- filter facet

-- optional many-to-many for clean primary/secondary muscle filtering
create table public.exercise_muscles (
  exercise_id     text references public.exercises(id) on delete cascade,
  muscle_group_id integer references public.muscle_groups(id) on delete cascade,
  role            text not null,              -- 'primary' | 'secondary' | 'target'
  primary key (exercise_id, muscle_group_id, role)
);

-- ========== WORKOUT PLANNING ==========
create table public.workout_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,                  -- 'Push/Pull/Legs — 4 week'
  description text,
  goal        text,                           -- 'strength'|'hypertrophy'|'endurance'
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  plan_id     uuid references public.workout_plans(id) on delete set null,
  name        text not null,                  -- 'Push Day A'
  day_of_week smallint,                        -- 0=Sun..6=Sat, nullable (freeform)
  position    integer not null default 0,
  notes       text,
  created_at  timestamptz not null default now()
);

-- The prescription. Explicit per-modality load columns per James's spec:
-- weight + dumbbell + kettlebell + resistance-band + reps + sets.
create table public.routine_exercises (
  id                 uuid primary key default gen_random_uuid(),
  routine_id         uuid not null references public.routines(id) on delete cascade,
  exercise_id        text not null references public.exercises(id),
  position           integer not null default 0,
  target_sets        integer,
  target_reps        integer,
  weight_kg          numeric,        -- generic/barbell/plate/cable load
  dumbbell_kg        numeric,        -- per-dumbbell load
  kettlebell_kg      numeric,        -- kettlebell load
  band_level         text,           -- 'light'|'medium'|'heavy' | color
  band_resistance_kg numeric,        -- optional equiv. resistance
  rest_seconds       integer,
  tempo              text,           -- optional '3-1-1'
  notes              text
);
create index routine_exercises_routine_idx on public.routine_exercises(routine_id);

-- ========== WORKOUT LOGGING (actuals) ==========
create table public.workout_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  routine_id       uuid references public.routines(id) on delete set null,
  performed_at     timestamptz not null default now(),
  duration_seconds integer,
  total_volume_kg  numeric,
  notes            text,
  synced_to_fitbit boolean not null default false,
  fitbit_log_id    text,
  created_at       timestamptz not null default now()
);
create index workout_logs_user_time_idx on public.workout_logs(user_id, performed_at desc);

create table public.set_logs (
  id              uuid primary key default gen_random_uuid(),
  workout_log_id  uuid not null references public.workout_logs(id) on delete cascade,
  exercise_id     text not null references public.exercises(id),
  set_number      integer not null,
  reps            integer,
  weight_kg       numeric,
  equipment_used  text,            -- 'dumbbell'|'kettlebell'|'band'|'barbell'|'bodyweight'
  rpe             numeric,
  completed       boolean not null default true,
  logged_at       timestamptz not null default now()
);
create index set_logs_workout_idx on public.set_logs(workout_log_id);

-- ========== NUTRITION ==========
create table public.foods (
  id            uuid primary key default gen_random_uuid(),
  source        text not null,            -- 'off' | 'usda' | 'custom'
  source_id     text,                     -- barcode (OFF) or fdcId (USDA)
  barcode       text,
  name          text not null,
  brand         text,
  serving_size_g numeric,
  serving_desc  text,                     -- '1 cup (240 ml)'
  calories      numeric,                  -- per serving
  protein_g     numeric,
  carbs_g       numeric,
  fat_g         numeric,
  fiber_g       numeric,
  sugar_g       numeric,
  sodium_mg     numeric,
  nutrients     jsonb,                    -- full raw nutrient map (USDA is rich)
  created_by    uuid references auth.users(id),  -- null for cached public foods
  created_at    timestamptz not null default now()
);
create unique index foods_barcode_idx on public.foods(barcode) where barcode is not null;

create table public.food_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  food_id          uuid references public.foods(id),
  logged_at        timestamptz not null default now(),
  meal             text,                  -- 'breakfast'|'lunch'|'dinner'|'snack'
  servings         numeric not null default 1,
  quantity_g       numeric,
  calories         numeric,               -- snapshot at log time
  protein_g        numeric,
  carbs_g          numeric,
  fat_g            numeric,
  synced_to_fitbit boolean not null default false,
  fitbit_log_id    text
);
create index food_logs_user_time_idx on public.food_logs(user_id, logged_at desc);

-- ========== WATER (append-only) ==========
create table public.water_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  amount_ml        integer not null,      -- canonical unit = ml
  logged_at        timestamptz not null default now(),
  source           text default 'manual', -- 'manual'|'quick-add'
  note             text,
  synced_to_fitbit boolean not null default false,
  fitbit_log_id    text
);
create index water_logs_user_time_idx on public.water_logs(user_id, logged_at desc);

-- ========== SUPPLEMENTS (definition + append-only log) ==========
create table public.supplements (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  name           text not null,
  dose           numeric,
  dose_unit      text,                    -- 'mg'|'g'|'IU'|'ml'|'capsule'
  schedule_times text[] not null default '{}',  -- ['08:00','20:00']
  frequency      jsonb,                   -- 'daily' | {daysOfWeek:[1,3,5]}
  active         boolean not null default true,
  notes          text,
  created_at     timestamptz not null default now()
);

create table public.supplement_logs (
  id            uuid primary key default gen_random_uuid(),
  supplement_id uuid not null references public.supplements(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  scheduled_for date not null,
  taken_at      timestamptz,             -- null = pending/skipped
  status        text not null default 'pending',  -- 'taken'|'skipped'|'pending'
  dose_taken    numeric
);
create index supplement_logs_lookup_idx on public.supplement_logs(supplement_id, scheduled_for);

-- ========== HEALTH SYNC CACHE ==========
create table public.health_metrics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null,             -- 'steps'|'heart_rate'|'sleep'|'weight'|'active_calories'
  value       numeric,
  unit        text,
  recorded_at timestamptz not null,
  source      text not null,             -- 'health_connect'|'fitbit'|'samsung(via HC)'
  external_id text,
  created_at  timestamptz not null default now(),
  unique (user_id, type, recorded_at, source)   -- idempotent upsert on re-sync
);

-- Fitbit OAuth tokens — write/read ONLY via Edge Function (service role); never exposed to client.
create table public.oauth_tokens (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  provider      text not null default 'fitbit',
  access_token  text not null,
  refresh_token text not null,
  expires_at    timestamptz not null,
  scope         text
);

-- ========== RLS (apply to every user table; example shown) ==========
alter table public.workout_plans enable row level security;
create policy own_rows on public.workout_plans
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- repeat identical policy for: routines, routine_exercises(via routine),
-- workout_logs, set_logs(via workout_log), food_logs, water_logs,
-- supplements, supplement_logs, health_metrics, profiles.
-- exercises / muscle_groups / equipment: enable RLS, policy `using (true)` for SELECT only.
-- oauth_tokens: NO client policy — service-role access only.
```

### How the dataset maps in & how gaps are filled

- **Import** (Phase 0 script, Node): read the ~15 MB `exercises.json`, iterate 1,324 objects, `INSERT` into `exercises`. Build `muscle_groups`/`equipment` lookup rows on the fly and backfill `primary_muscle_id`/`equipment_id`. (Alternative: load the whole array as one JSONB and `jsonb_array_elements` + `INSERT … SELECT` — the repo's `setup.html` even auto-generates DDL.)
- **Normalize the 29 messy muscle values** (`traps`↔`trapezius`, `lats`↔`latissimus dorsi`) via the `muscle_groups.canonical_name` mapping so filter facets are clean.
- **Media** → upload `images/` + `videos/` to Storage bucket `exercise-media` (filenames preserved), then either (a) store the Storage **public URL** in `image`/`gif_url`, or (b) keep the **relative path** and build the URL client-side. **Gate this behind the Gym Visual license decision (§10).**
- **Gap handling:** the dataset has **no functional gaps** for the five required fields — 0 records miss muscle group, equipment, instructions, thumbnail, or animation. The only "missing animation" case is a **future user-created custom exercise**: set `media_status='placeholder'` and render a muscle-group icon instead of a GIF. Media is capped at **180×180** (no hero-res assets exist) — display at native size or CSS-upscale.

---

## 5. Health-sync design

**Two independent channels. Keep them separate — Fitbit data does NOT arrive through Health Connect.**

### Channel A — Android Health Connect (on-device hub) via `@capgo/capacitor-health`
- **Reads (primary use):** `steps`, `heartRate`, `weight`, `sleep`, `activeCalories`, and `workouts` (**read-only**).
- **This is also how Samsung data arrives** — Samsung Health writes steps/exercise/HR/sleep into Health Connect; the app reads it through the same plugin. No Samsung SDK.
- **Writes:** limited to what the plugin + HC support and we actually need — e.g. **weight**, **steps**. (Body-weight write-back is genuinely useful.)
- **Permissions:** request read scopes at first launch; call `requestHistoryAccess` for `READ_HEALTH_DATA_HISTORY` so data older than ~30 days is visible. Surface a **published privacy-policy URL** (host free on Vercel) in the permission dialog. Min Android 8; pre-Android-14 prompts a Play-Store HC install.
- **Cache** each read into `health_metrics` (idempotent upsert on the unique key) so the PC dashboard sees the same data.

### Channel B — Fitbit Web API via OAuth 2.0 Authorization-Code + PKCE
- **App type: Personal** (James's own account only — correct for single-user; grants intraday free).
- **Flow:** launch auth in a **Chrome Custom Tab** (never a WebView — prohibited), custom-scheme redirect back into the Capacitor app. **Token exchange uses the client secret → must run in a Supabase Edge Function**, which stores tokens in `oauth_tokens` (service-role only). Refresh on expiry there too.
- **Scopes:** `activity`, `heartrate`, `sleep`, `weight`, `nutrition`.
- **Reads:** activity, HR, sleep, weight → cached to `health_metrics` (`source='fitbit'`).
- **Writes:** **completed workout → `POST …/activities.json`** (summary entry: name + duration + calories), plus **food** and **water** to Fitbit's nutrition/hydration endpoints.
- **Budget:** stay under **150 req/hr** — batch daily reads, write on user action only.

### Recommended v1 path
Health Connect = **inbound** hub (steps/HR/sleep/weight incl. Samsung). Fitbit = **outbound** target for anything the app produces (workouts, food, water) **and** a second inbound source. When James finishes a workout, the app writes a `workout_log`/`set_logs`, then optionally **pushes a summary to Fitbit** (not to Health Connect).

### Explicitly deferred (do not attempt in v1)
- **Writing a true `ExerciseSessionRecord` to Health Connect** — unsupported by every maintained plugin; would need a plugin fork + native code. *Outbound workouts go to Fitbit instead.*
- **Hydration/Nutrition to Health Connect** — unavailable via these plugins; *water/food go to Fitbit.*
- **Google Fit** — dead; write no code against it, ever.
- **Cloud "Google Health API"** — a separate server-side product; out of scope.

---

## 6. Nutrition / water / supplement design

**Barcode flow (phone):**
1. `@capacitor-mlkit/barcode-scanning` opens the camera, continuous UPC/EAN scan.
2. On a hit → **Open Food Facts** `GET /api/v3/product/{barcode}.json` with header `User-Agent: JamesFitness/1.0 (jrwalker502@gmail.com)`. **No key.** Primary scan source.
3. **Miss / thin data** → fall back to **USDA** search (name) or manual entry.
4. Upsert into `foods` (dedupe on `barcode`), then insert a `food_logs` row. **Cache aggressively** to respect OFF's 15 req/min and USDA's 1,000 req/hr.

**Name search (richer nutrients):** USDA `GET /fdc/v1/foods/search?query=…` via an **Edge Function proxy** that injects the `api_key` server-side (never ship the key in the app bundle). Detail: `/food/{fdcId}`.

**PC browser:** no camera plugin → **manual barcode entry** or name search (same OFF/USDA calls). Phone does the scanning.

**Water:** append-only `water_logs`; quick-add buttons `+250 / +500 ml` each insert a row. Store **ml canonical**, convert to oz/cups at display. Daily total = `SUM(amount_ml) WHERE date(logged_at)=today`; progress % vs `profiles.daily_water_goal_ml`. Optionally push the daily total to Fitbit hydration.

**Supplements:** `supplements` (definition: dose, unit, `schedule_times[]`, frequency, active) + append-only `supplement_logs` (adherence). **Today's checklist** = for each active supplement expand today's `schedule_times`, LEFT JOIN `supplement_logs` on `(supplement_id, scheduled_for=today)` → show taken / pending / skipped. Keeping definition separate from log preserves accurate history when the schedule later changes.

---

## 7. Exercise UI spec

### Exercise card (grid item)
```
┌───────────────────────────────┐
│ [ 180×180 thumbnail JPG ]  ▶  │  ← tap = play animation
│                               │
│  Barbell Bench Press          │  name
│  🎯 Pectorals                 │  target
│  💪 Chest · +Triceps, Delts   │  primary + secondary chips
│  🏋 Barbell                    │  equipment badge
└───────────────────────────────┘
```
- **Thumbnail is static JPG; the app supplies the click behavior** (dataset gives both still + GIF). Tap → **lightbox modal** that loops the **180×180 GIF**, shows **numbered `instruction_steps.en`** (language switcher optional — 9 langs available), muscle/equipment metadata, and the required **`© Gym visual`** attribution line.
- **Facet filters:** body_part (10), muscle group (normalized canonical), equipment (dumbbell / kettlebell / band / barbell / body weight / cable / machine…), plus name search (trigram index). Equipment counts from the dataset drive sensible default chips (body weight 325, dumbbell 294, band 54, kettlebell 41…).

### Workout-builder UX
1. **Browse/filter** exercises → tap **"Add to routine."**
2. For each added exercise set **sets · reps** and per-modality load: **weight / dumbbell / kettlebell / band level** (maps 1:1 to `routine_exercises` columns), plus rest timer.
3. **Reorder** via drag (`position`); group routines under a **plan**.
4. **Run a session:** for each `routine_exercise`, log actual **reps/weight/completed** per set → creates one `workout_log` + N `set_logs`; live **rest timer**; running **total volume**.
5. On finish → optional **"Send to Fitbit"** (summary activity write).
6. **Offline-first:** writes go to a local store (IndexedDB via Dexie or the Supabase client's cache) and sync to Postgres when online — the gym often has poor signal.

---

## 8. Reusable assets (from James's past sessions)

| Asset | Location | How to reuse here |
|---|---|---|
| **Tailwind v4 + React 19 patterns** | `booking-agent/`, `plumber-booking-agent/` | Port the **Tailwind v4 config, design tokens, and component patterns** into the new Vite SPA. **Do not** carry the Next.js SSR shell — Capacitor wants a static SPA. This preserves James's house look without `npm create` from zero. |
| **Vercel one-command deploy** | Quiet Build session + `reference_vercel-deploy-protection.md` | Deploy the **PWA/PC-browser build** with `vercel deploy --yes --prod` from an **unlinked** folder → **public** `*.vercel.app`. Never `vercel project add` (makes private → 404/401). Free Hobby. Also hosts the **privacy-policy page** Health Connect requires. |
| **`.env` house pattern** | `photo-to-cutlist/.env`, `hoa-doc-review/.env` | Per-project root `.env` via dotenv → holds `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `FITBIT_CLIENT_ID/SECRET`, `USDA_API_KEY`. **Secrets (Fitbit secret, USDA key) live in Supabase Edge Function env**, not the client bundle. |
| **`ANTHROPIC_API_KEY`** | `photo-to-cutlist/.env`, `hoa-doc-review/.env`, etc. (not a global var — copy from one) | **Optional, not required for v1.** Available if James later wants AI extras (e.g. "explain this exercise," natural-language meal logging). Verified live with `claude-opus-4-8`. |
| **`vercel.json` references** | `freight-auditor/vercel.json`, `beautiful-websites-kit/design-systems/vercel.json` | Copy for build/routing config of the SPA. |

**Greenfield reality (flag, don't gloss):** Capacitor, Supabase, Vite, PWA, and barcode scanning have **zero prior session history** for James. His DB experience is `@upstash/redis` only — **no relational/Postgres history**. Budget learning time for: Android Studio + JDK setup, the Capacitor build loop, Supabase RLS, and OAuth-PKCE. This is the plan's main execution risk.

---

## 9. Phased build roadmap

Each phase is a shippable slice with acceptance checks. **Zero spend; delete nothing.**

### Phase 0 — Scaffold + dataset import + exercise browser *(small, immediately buildable)*
**Tasks**
- Create a **free Supabase project**; enable `pg_trgm`.
- Scaffold **Vite + React 19 + Tailwind v4** SPA; port tokens/components from `booking-agent`.
- Run DDL for `exercises`, `muscle_groups`, `equipment`, `exercise_muscles`.
- Write **Node import script**: parse `exercises.json` → insert 1,324 rows + build lookups + normalize muscle values.
- **Media:** for Phase 0, reference GIF/JPG by relative path from the cloned repo (or jsDelivr) to unblock — defer Storage upload until the §10 license call.
- Build the **exercise browser**: card grid, facet filters (body_part / muscle / equipment), name search, **tap-thumbnail → GIF lightbox** with instruction steps + attribution.

**Acceptance** ✅ 1,324 rows queryable in Supabase · filter by "dumbbell" returns 294 · search "bench" works · tapping a card plays its animation with steps + `© Gym visual` · runs in **Chrome on the PC**.

### Phase 1 — Capacitor Android shell + Auth
**Tasks** Install Android Studio + JDK; add Capacitor; produce an **installable APK**. Supabase **Auth** (single user), `profiles` table, RLS on all user tables. Deploy the web build to **Vercel** (PC PWA) + publish the **privacy-policy page**.
**Acceptance** ✅ APK installs on James's Android · logs in · same exercise browser works on phone · PC PWA is installable from Chrome.

### Phase 2 — Workout plans, routines & logging *(the core)*
**Tasks** DDL for `workout_plans`, `routines`, `routine_exercises`, `workout_logs`, `set_logs`. Builder UI (add exercise → sets/reps/weight/dumbbell/kettlebell/band → drag order). In-workout set logging + rest timer + volume. Offline-first local store → Supabase sync.
**Acceptance** ✅ Build a Push/Pull/Legs plan · run a session logging real sets · history persists · edit offline → syncs when back online.

### Phase 3 — Nutrition, water & supplements
**Tasks** Add `@capacitor-mlkit/barcode-scanning`. Scan → **OFF** lookup → cache to `foods` → `food_logs`. USDA fallback via **Edge Function proxy** (key server-side). `water_logs` quick-add + daily goal ring. `supplements` + `supplement_logs` today-checklist.
**Acceptance** ✅ Scan a real barcode → food auto-fills + logs · name search returns USDA macros · `+250 ml` updates the ring · supplement checklist shows taken/pending with adherence history.

### Phase 4 — Health Connect read (inbound sync)
**Tasks** Add `@capgo/capacitor-health`; request read scopes + `requestHistoryAccess`; read steps/HR/sleep/weight; cache to `health_metrics`; dashboard tiles. Document the Samsung-Health→HC consent steps for James.
**Acceptance** ✅ Phone shows today's steps/HR/weight from Health Connect · **Samsung Health data appears** after granting HC permission · >30-day history visible.

### Phase 5 — Fitbit connect + write-back (outbound sync)
**Tasks** Register **Personal Fitbit app**; OAuth-PKCE via **Custom Tab**; **Edge Function** token exchange/refresh → `oauth_tokens`. Read activity/HR/sleep/weight. Write **summary workout**, **food**, **water** to Fitbit. Respect 150 req/hr.
**Acceptance** ✅ "Connect Fitbit" completes · a finished workout appears in the Fitbit app as an activity log · water/food push · Fitbit metrics show alongside Health Connect ones.

*(Later / optional: AI meal-parsing via `ANTHROPIC_API_KEY`; forking a plugin to write true HC ExerciseSessions.)*

---

## 10. Open risks / decisions for James

1. **✅ Gym Visual media license — DECIDED 2026-07-13: option (a) hotlink** (media streamed from jsDelivr CDN, nothing re-hosted; switch to (b) local cache only if the repo nulls media again). Original analysis kept below for reference.** The GIFs/JPGs are **Gym Visual's property, not MIT**, and the repo **nulled all media once (2026-06-30)** over ownership disputes before restoring it. **Decide the media strategy:**
   - **(a)** Personal-use only, **hotlink via jsDelivr** (no re-hosting) — lowest legal footprint but **fragile** (breaks if the repo nulls media again).
   - **(b)** **Cache the ~120–130 MB** (estimate from one 92,828-byte GIF sample; actual will vary) into Supabase Storage for personal use only — robust, but is technically redistribution.
   - **(c)** Contact Gym Visual for a redistribution license.
   The **metadata/instructions are freely MIT regardless** — only the images are in question. *My recommendation: (b) for a personal single-user app, with (c) if this ever becomes shared or sold.*
2. **Fitbit dev-app registration (manual).** James must create a **Personal** app at `dev.fitbit.com`, capture **Client ID + Secret**, and set the **custom-scheme redirect URI**. Blocks Phase 5.
3. **Free USDA key (2-min, manual).** Sign up at `fdc.nal.usda.gov/api-key-signup` → key emailed instantly. Optional (OFF alone covers barcodes; USDA only adds richer name-search nutrients). Until then, USDA fallback is disabled — not a blocker.
4. **Privacy-policy page (required by Health Connect).** Need a public URL in the permission dialog — host free on Vercel. Blocks Phase 4 permission grant.
5. **Android build toolchain (greenfield).** Windows PC needs **Android Studio + JDK** (free) to build/sign the APK. Real learning-curve time — the plan's top execution risk (James has no prior Capacitor work).
6. **Samsung sync is best-effort.** Requires James to grant Samsung Health→Health Connect write permission **+** the data-processing consent, and has **documented intermittent 2026 failures** (steps/exercise stop after Samsung app updates) — outside our control. Treat Samsung data as a bonus, not a guarantee.
7. **No true workout-session write to Health Connect in v1.** Accepted: outbound workouts go to **Fitbit** as summary logs. If James later wants rich sessions in Health Connect, it means forking a plugin + native code (scoped as future work).
8. **Supabase free-tier ceilings — verify current numbers.** Media (~130 MB) and the tiny relational DB fit comfortably, but **free projects pause after a period of inactivity** and storage/egress have caps. *These figures were not in the verified research — confirm live at `supabase.com/pricing` before committing.* For a daily-use personal app the pause is unlikely to bite, but it's the one "zero-spend" assumption to sanity-check.

---

*Honesty note: this plan invents no capability the verification did not confirm. The three hard limits — no HC workout-session write, no HC hydration/nutrition, and the contested media license — are surfaced, not hidden, and each has a concrete v1 workaround (Fitbit for outbound, OFF/USDA for nutrition, metadata-is-MIT for the browser).*

---

# Music Control (Add-On) — Design Section

> Scope: skip / play-pause during workouts from inside the Capacitor + Supabase fitness app. Targets **Amazon Music** and **Spotify**. Platforms: **Android app + PC web**. Constraint: **zero spend, free tools only**. This is a **personal** app (single user = James), which materially lowers several distribution risks noted below.

---

## 1. Verdict per service (honest, with what did *not* hold up)

| Service | Direct control API? | Verdict |
|---|---|---|
| **Spotify** | **Yes** — Spotify **Web API** (plain HTTPS) does `play` / `pause` / `next` / `previous` against the active Spotify Connect device. Works identically in the web build **and** the Capacitor Android WebView, **no native code**. | **Achievable**, but **requires Spotify Premium** and an **already-active playback device**. |
| **Amazon Music** | **No.** There is **no public third-party API** to remote-control the user's installed Amazon Music app. The Amazon Music Web API is **closed beta, approval-gated, and built for hosting your *own* embedded player** — not for controlling the installed app. Amazon staff stated verbatim: *"we do not have a player API to remote control playback on other devices."* | **Not achievable via Amazon.** Only reachable through the **Android OS media framework** (below). **No control at all on PC web.** |
| **Android system media** (both apps) | **Yes** — `MediaSessionManager.getActiveSessions()` → `MediaController.TransportControls` drives `play` / `pause` / `skipToNext` / `skipToPrevious` on **whatever app owns the system media controls**. Both Spotify and Amazon Music publish standard MediaSessions, so **one mechanism controls both**. | **Achievable on Android only**, and requires the user to manually grant **Notification Access**. Needs a **small custom Capacitor plugin** (none exists that does this). |

**Flags — things that did NOT fully hold up under verification (do not treat as facts):**

- **Spotify App Remote SDK "works for free users" is an *inference*, not documented.** The Spotify Android App Remote docs only confirm that *on-demand single-track-URI playback requires Premium*; they are **silent** on whether basic pause/skip works for free accounts. Do **not** design assuming free Spotify accounts can be skip-controlled. Net rule: **treat Spotify Premium as required.**
- **Play Store notification-listener policy is RELAYED, not verified from the live policy page.** Google scrutinizes notification-listener access; a public listing may draw review questions. **For personal/sideloaded use this is largely moot**, but confirm before any public distribution.
- **The `capacitor-spotify` npm package's exact stale version could not be re-fetched** (npm returned 403). GitHub confirms it is ~4 years old / effectively discontinued regardless — **do not use it.**
- **The Amazon Music fallback depends on Amazon Music continuing to expose a standard Android MediaSession.** True today (that's why it shows in the OS media notification), but it's an OS-behavior dependency, not an Amazon contract.

---

## 2. Recommended v1 approach

Because **Amazon Music has no direct control API**, there is only **one mechanism that covers both services**: **Android system-wide media control.** Lead with that. Treat Spotify's own Web API as an **optional richer layer** that also happens to cover the **PC web build** (where the Android path does not exist).

### Primary: Android system-wide media control (covers Amazon Music **and** Spotify)

A thin custom Capacitor plugin wraps `MediaSessionManager` (via a `NotificationListenerService`) and exposes prev / play-pause / next to the WebView.

**Can do:**
- Prev / play-pause / next on **whichever media app is currently active** (Amazon Music, Spotify, or anything else exposing a standard session).
- Read now-playing **title / artist** and **playing/paused** state for the widget.
- Works **without any per-service login, OAuth, or (for basic transport) Premium**.

**Cannot do:**
- **Android only** — no iOS, and **not on the PC web build** (browsers have no API to control other apps).
- Controls **only the active/top-priority session**. If two media apps are alive, the plugin must pick by package name.
- **Skip may be silently ignored** when the source doesn't advertise the action (Spotify free tier, podcasts, radio, some Amazon content). Check `getPlaybackState().getActions()` and disable buttons accordingly.
- No track browsing, search, or queue — it's a **remote for the current player**, not a music browser.

### Optional richer layer: Spotify Web API (Spotify only; also works on PC web)

Plain HTTPS calls with Authorization Code + PKCE. One code path serves **both** the web build and the Android WebView.

**Can do:**
- Prev / play-pause / next against the **active Spotify Connect device** from **both PC web and Android**.
- Read richer playback state / device info via `GET /v1/me/player`.
- Give the **PC web build** real control (the Android native path is unavailable there).

**Cannot do:**
- **Nothing for Amazon Music.**
- **Requires Spotify Premium** (all playback-control endpoints return `403` for free users — verified verbatim in the docs).
- Requires an **active device** or commands fail with `404 NO_ACTIVE_DEVICE`.

### Explicitly skip in v1

- **Spotify Web Playback SDK** — desktop-browser feature, **unreliable/unsupported in mobile web and WebViews**; not needed for control.
- **Spotify Android App Remote SDK** — only worthwhile if you must drive an installed Spotify app offline/for free users; adds a second native surface for no gain here.
- **The stale `capacitor-spotify` plugin.**

### Decision shortcut for James

- If control is only needed **on the phone during a workout** → ship **just the native Android plugin**. It covers **both** Amazon Music and Spotify, needs **no OAuth and no Premium** for basic skip, and is the simplest path. **This is the recommended minimum v1.**
- Add the **Spotify Web API layer only if** he also wants control from the **PC web build** (and has **Spotify Premium**). It never helps Amazon Music.

---

## 3. Permissions & setup (what James must do)

### Android native media control (required for the primary path)
- **Enable Notification Access** for the app: **Settings → Notification access (Special app access)** → toggle this app on. This is a **manual Settings toggle** — there is **no runtime permission dialog**; the app can only deep-link him there (`Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`).
- **Android 13+ "Restricted setting":** if the app is **sideloaded / not installed from Play**, the toggle is greyed out until he taps the app in Settings → App info → ⋮ → **"Allow restricted settings."** One-time. Budget clear in-app onboarding for this.
- The app must ship a `NotificationListenerService` declared in the manifest with `BIND_NOTIFICATION_LISTENER_SERVICE` + the service `intent-filter`. (The listener needs no logic — it only has to exist and be enabled.)
- No Premium required for basic transport via this path.

### Spotify Web API layer (only if adding the optional layer)
- **Free Spotify developer account** at `developer.spotify.com/dashboard`. Create an app → get **Client ID** (Client Secret exists but is **not used** in PKCE). No paid tier.
- **Register redirect URIs (exact match required):**
  - Web build: an **HTTPS** redirect back to the site.
  - Android app: an **HTTPS App Link** (preferred post-Feb-2025) or a custom-scheme deep link (`myapp://callback`). **Register both.**
  - **`localhost` is not allowed**; loopback must be explicit `127.0.0.1` / `[::1]` with a port.
- Post-April-2025 apps must meet Spotify's stricter redirect rules; a non-exact/misconfigured URI breaks OAuth.
- **Spotify Premium is required** on the account being controlled — free accounts get `403`.
- Development Mode caps at **25 manually-added test users** until a quota review. **For a personal app this is a non-issue** (add James's own account).

---

## 4. Data / UI touchpoints

**Now-playing widget on the active-workout screen** — a compact remote for the phone's *current* player. **Not a music browser.**

**Layout:** one row — `⏮  ⏯  ⏭` with a small now-playing label (title · artist) above or beside it.

```
┌─────────────────────────────────────┐
│  ♪  Eye of the Tiger — Survivor      │   ← title · artist (from active session metadata)
│                                      │
│        ⏮        ⏯        ⏭          │   ← prev / play-pause / next
└─────────────────────────────────────┘
   (controls the app currently playing on your phone)
```

**Data sources / binding:**
- **Metadata:** `MediaMetadata` from the active `MediaController` → `TITLE`, `ARTIST` (and album art if available). On PC web (Spotify layer) → `GET /v1/me/player` `item.name` / `artists`.
- **Play/pause icon:** driven by `PlaybackState` (`STATE_PLAYING` vs paused).
- **Button enablement:** read `PlaybackState.getActions()` — **disable `⏮`/`⏭` when the source doesn't advertise `ACTION_SKIP_TO_PREVIOUS`/`NEXT`** (Spotify free, radio, podcasts). Don't render dead buttons as active.
- **State sync:** register a `MediaController.Callback` + `OnActiveSessionsChangedListener` (native) / poll or webhook `GET /v1/me/player` (Spotify) so the widget stays correct when playback changes from outside the app (hardware keys, the music app itself, another device).

**Empty/blocked states:**
- No active session → *"No music playing"* + (Android) a **"Grant Notification Access"** CTA if not yet enabled.
- Spotify layer, no active device → *"Open Spotify and start playback first"* (the `NO_ACTIVE_DEVICE` case).

**Supabase:** no music data needs storing for v1. At most, persist a user preference flag (`music_control_enabled`, and which layer they opted into) on the existing profile row. No new tables required.

---

## 5. Tasks + acceptance checks

### Phase M1 — Native Android media control (primary; covers both services)
- [ ] Add `NotificationListenerService` subclass (empty) + manifest declaration (`BIND_NOTIFICATION_LISTENER_SERVICE` + service `intent-filter`).
- [ ] Write custom Capacitor plugin (`~150–300 lines` Kotlin/Java, no external deps) exposing:
  - `isNotificationAccessEnabled(): { enabled: boolean }`
  - `openNotificationAccessSettings()` → deep-link `ACTION_NOTIFICATION_LISTENER_SETTINGS`
  - `getNowPlaying(): { package, title, artist, isPlaying, canPrev, canNext }`
  - `play()` / `pause()` / `playPause()` / `next()` / `previous()`
  - event `nowPlayingChanged` (from `OnActiveSessionsChangedListener` + `MediaController.Callback`)
- [ ] Plugin resolves the target controller: `getActiveSessions(ComponentName(context, MyListener::class))`, take index 0 (or match by package).
- [ ] Build the now-playing widget on the active-workout screen bound to plugin state.
- [ ] Onboarding flow for Notification Access (incl. Android 13+ restricted-setting guidance).

**Acceptance checks (M1):**
- With **Amazon Music** playing, the widget's ⏭ / ⏯ / ⏮ visibly control it.
- With **Spotify** playing, the same buttons control it — **no code change** between the two.
- With Notification Access **not** granted, the widget shows the grant CTA and the deep-link opens the correct Settings page.
- Buttons for unadvertised actions render **disabled** (verified with a podcast/radio source that hides skip).
- Widget play/pause icon flips correctly when playback is changed from **outside** the app (hardware key / the music app itself).

### Phase M2 — Spotify Web API layer (optional; enables PC web + richer Spotify)
- [ ] Spotify dashboard app + Client ID; register HTTPS (web) and App Link/custom-scheme (Android) redirects, exact match.
- [ ] Implement Authorization Code + PKCE (in-app browser/Custom Tab on Android, standard redirect on web); scopes `user-modify-playback-state` + `user-read-playback-state`.
- [ ] Shared HTTPS control module: `PUT /v1/me/player/pause`, `/play`, `POST /v1/me/player/next`, `/previous`, `GET /v1/me/player`.
- [ ] Handle `403` (not Premium) and `404 NO_ACTIVE_DEVICE` with clear UI messages.
- [ ] On PC web, the widget uses this layer; on Android, prefer the native layer and fall back to this for Spotify metadata if desired.

**Acceptance checks (M2):**
- From the **PC web build**, ⏭ / ⏯ / ⏮ control an active Spotify Connect device (Premium account).
- OAuth completes on **both** web and Android with the registered redirects (no `localhost`, exact match).
- Free-Spotify or no-active-device states surface the correct, non-crashing messages.

### Deferred (explicitly out of v1)
- Spotify Web Playback SDK / in-browser audio playback.
- Spotify Android App Remote SDK.
- **Any Amazon Music control on PC web** (impossible with free tools) and **any iOS control** (no OS API).
- Full music browser / search / queue / playlist selection / device targeting.
- Play Store publication + notification-listener policy declaration (only if he later distributes publicly).

---

## 6. Open risks / decisions for James

1. **Do you have Spotify Premium?** The entire Spotify Web API layer (and thus **all** Spotify control on **PC web**) is dead without it — free accounts get `403`. If no Premium, drop M2 and rely on the Android native path for Spotify too (basic skip only, when advertised).
2. **Do you actually need control on the PC web build?** If workouts are phone-only, **ship just M1** — it covers both Amazon Music and Spotify, needs no OAuth/Premium, and is ~1–2 days of native work. This is the simplest, most robust v1.
3. **Amazon Music has zero reach on PC web.** Accept that PC-web music control = **Spotify-only** (and Premium-only). There is no free workaround.
4. **Android 13+ restricted-setting friction on your own phone.** If you sideload the app, you'll do a one-time "Allow restricted settings" + enable Notification Access manually. Fine for personal use; a real barrier if ever distributed.
5. **Skip is best-effort, not guaranteed.** Sources can hide `skipToNext`/`Previous` (Spotify free, radio, podcasts, some Amazon content); those buttons will be disabled and the calls no-op. Design the widget to reflect that, not to promise it.
6. **OS-behavior dependency.** The Amazon Music fallback works because Amazon Music exposes a standard MediaSession today; that's verified now but not a contractual guarantee. Same mechanism Android Auto uses, so it's stable, but worth noting.
7. **iOS is off the table** for other-app control — this feature is **Android + (optionally) Spotify-on-web** only.