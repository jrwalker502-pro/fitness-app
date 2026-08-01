# Getting Your Fitbit Data Into Your App — Honest Recommendation

*For: James. Scope: FREE personal fitness app (Capacitor Android + PC web), single user (you).*
*Based entirely on the verified findings gathered this session. Uncertain items are flagged as **[CONFIRM]** or **[INFERRED]**.*

---

## 1. What changed

Fitbit's old developer path is closing. The **legacy Fitbit Web API is deprecated and turns down in September 2026** (integrators report the exact day as **Sept 30, 2026**, but Fitbit's own page commits only to "September 2026" — treat the precise date as reported, not officially pinned). On top of that, **new-app registration is already closed** — `dev.fitbit.com/apps/new` was shut off around early May 2026, so as a July-2026 starter you **cannot get legacy Fitbit credentials at all**. The official replacement is the **Google Health API**, registered through the standard Google Cloud Console OAuth 2.0 flow — not the old `dev.fitbit.com` portal.

**Bottom line:** the legacy Fitbit Web API is a dead end for you. Don't spend a minute on it.

---

## 2. The real options now

| | **(A) Google Health API (cloud)** | **(B) Fitbit → Health Connect (on-device read)** | **(C) Do nothing on Fitbit for now** |
|---|---|---|---|
| **Read?** | ✅ Yes — steps, resting HR, sleep, body weight all confirmed readable | ✅ Yes — steps, HR, sleep, weight (weight only if you actually log it, e.g. Aria scale/manual entry) | ❌ No Fitbit data |
| **Write back to Fitbit?** | ⚠️ Partial — Exercise/workout, hydration, nutrition, sleep, weight are writable; **steps + resting HR are READ-ONLY** (can't push those back). Some write types were still rolling out Q2–Q3 2026 **[CONFIRM at build]** | ❌ No — Fitbit only *writes* to Health Connect, never reads from it. Write-back is impossible on this route | ❌ No |
| **Cost / free?** | ✅ $0 for personal single-user use (stay under 100 users, "Testing" mode). CASA security-assessment fee ($500–$4,500) is triggered **only** if you publish it publicly for outside users — not for you-as-test-user | ✅ Fully free, zero registration | ✅ Free |
| **Setup effort for a non-coder** | 🔴 Heavy — create GCP project, configure OAuth consent screen, create OAuth Client **ID + Secret**. The client secret implies you run a **small backend** (native on-device/PKCE flow is *not documented* for Health scopes) | 🟢 Lowest — **zero** cloud/registration on your side. User toggles one switch on the phone; app adds the `@capgo/capacitor-health` plugin | 🟢 None |
| **Verification / approval hurdles** | ⚠️ In "Testing" mode: free + unverified, add your own Gmail as test user — **but refresh tokens die every 7 days = weekly re-login.** Escaping that (going "Production") needs CASA verification because most Health scopes are *restricted* | 🟢 None — no OAuth consent, no app verification, no CASA | 🟢 None |
| **Durable past Sept 2026?** | ✅ Yes — this is *the* official forward path | 🟡 Not tied to the Web API shutdown (it's on-device via Health Connect, a separate current mechanism), so it should survive — but **[CONFIRM]**: durability past Sept 2026 isn't explicitly stated in the sources | ✅ N/A |
| **Works on PC too?** | 🟡 **[INFERRED]** Yes in principle — it's a cloud REST API, so platform-agnostic — but only if you build the backend | ❌ No — Health Connect is **Android-only** (no Windows/PC or iOS equivalent) | ✅ N/A |

---

## 3. Recommendation

**Do (B) — read your steps / HR / sleep / weight via Health Connect now. Defer write-back.**

This is the honest best fit for "simplicity + integrity + $0 + non-coder":

- **It's the only option that's genuinely $0 *and* low-effort.** No GCP project, no OAuth consent screen, no client secret, no backend, no verification, no CASA fee, no weekly re-login headache. On your side it's basically "add one Capacitor plugin"; on the user side it's "flip one toggle." Option A gets you the same *reads* but drags in a backend and a 7-day re-auth annoyance that's genuinely painful for a non-coder to build and live with.
- **It gets all four metrics you asked for** (steps, HR, sleep, weight) directly on-device.

**On write-back to Fitbit — be honest with yourself and defer/drop it for now:**

- Via **Health Connect (B): impossible.** Fitbit doesn't read from Health Connect, full stop.
- Via **Google Health API (A): technically possible** for *workouts/exercise*, but (1) it forces the heavy backend + OAuth setup you're trying to avoid, (2) **steps and resting HR can't be written back anyway**, and (3) some write endpoints were still rolling out in 2026 and need verifying live.
- So the clean win is exactly as you framed it: **read your steps/HR/sleep/weight via Health Connect now, revisit write-back later** — and only reach for the Google Health API cloud path *if and when* logging completed workouts back to Fitbit becomes a must-have.

**One honest caveat about your PC side:** Option B is Android-only, so it gets Fitbit data into your *phone* app but **not** directly into the PC web view. If PC parity matters, the cleanest bridge is to read on Android via Health Connect and **sync that data up through the cloud store your app already uses (Supabase), then read it back on PC** — that keeps you on the free/simple path and avoids the Google Health API entirely. *(This bridge is my architectural suggestion leveraging your existing sync — it's not part of the Fitbit findings, so treat it as a design idea, not a verified fact.)* The only route that natively serves Fitbit data to PC is the Google Health API, and that's the heavy path.

---

## 4. Exactly what James does next (Option B)

**On your Android phone (one-time, ~2 minutes):**
1. Open the **Fitbit / Google Health app** → tap the **settings cog** (top-right) → tap **Health Connect** → toggle **ON** "Sync with Health Connect" → tap **TURN ON**. *(Note: Fitbit has been folded into the "Google Health" app, so the menu may say "Google Health" — same toggle.)*
2. When it asks which data types Fitbit may **write** to Health Connect, make sure **Steps, Heart rate, Sleep, and Weight** are all checked.
3. If Health Connect isn't installed: it's **built into Android 14+**; on Android 9–13 install it as a **separate Play Store app**.

**In your app (the build step):**
4. Add the **`@capgo/capacitor-health`** Capacitor plugin, declare the Health Connect **read** permissions in the Android manifest, and call the plugin's permission-request flow so the user grants your app **READ** access to those types on the Health Connect permissions screen.
5. After that, the plugin queries **steps / HR / sleep / weight directly on-device** — no cloud call, no API key.

**Reality check on timing:** data isn't live. The tracker syncs to the phone roughly every ~15 min, then appears downstream a few minutes later — expect a typical **~15–25 minute lag**, not real-time.

---

## 5. Open risks / what I still need to confirm

- **[CONFIRM] Weight data only flows if you actually log it** (Aria scale or manual entry). Steps/HR/sleep flow automatically; weight won't appear if you never record it in Fitbit.
- **[CONFIRM] Health Connect route durability past Sept 2026** isn't explicitly stated in the sources. It *shouldn't* be affected by the legacy Web API turndown (different mechanism), but it's an inference, not a confirmed guarantee.
- **[CONFIRM] `@capgo/capacitor-health` version + exact read scopes** — findings say it supports steps, heartRate, sleep (with stages: asleep/awake/rem/deep/light), and weight reads; verify the current plugin version still exposes all four before you rely on it.
- **[CONFIRM — if you ever go Option A] Google Health API write data types** — the API only reached general availability ~May 2026 and write endpoints were still rolling out through Q2–Q3 2026; verify the specific write scope (e.g. `googlehealth.activity_and_fitness.writeonly`) is live before building any "log workout back to Fitbit" feature.
- **[INFERRED] "Google Health API works on PC"** — it's a cloud REST API so it's platform-agnostic in principle, but the docs only document a confidential *Web-application* client with a secret, implying a backend. A pure on-device / native-mobile PKCE flow for Health scopes is **not documented** — so don't assume you can skip the backend.
- **[CONFIRM] Exact turndown day** — Sept 30, 2026 is reported by third-party integrators; Fitbit's own page commits only to "September 2026."
- **General freshness caveat:** the whole Google Health API is brand new (GA ~May 2026) and its docs/behavior were described as "actively evolving." Re-check `developers.google.com/health` before committing to anything on that path.

*Sources behind these findings include `developers.google.com/health` (setup, about, migration, data-types, app-verification), `support.google.com/fitbit` + `support.google.com/googlehealth` (Health Connect toggle + writeable types), `dev.fitbit.com/build/reference/web-api/`, the Fitbit/Google community deprecation threads, and `github.com/Cap-go/capacitor-health`.*