I have everything I need — verified directly from the project files. Key confirmed facts: package/namespace/applicationId all `com.jrwalker.fitness`; `MainActivity` is **Java** (`public class MainActivity extends BridgeActivity {}`); manifest has only `INTERNET`; minSdk 26 / compile+target 36; AGP 8.13.0; and critically **the Android module has no Kotlin toolchain configured** (only `apply plugin: 'com.android.application'`). The spec below accounts for all of that.

---

# MediaRemote — Capacitor 8 Android Plugin (Build-Ready Spec)

Custom app-local Capacitor plugin that lets the fitness app's active-workout screen control whatever music app is currently playing (Amazon Music, Spotify, etc.): play / pause / playPause / next / previous, plus reading now-playing title/artist and playing state, by driving the system's top `MediaController` via a user-enabled `NotificationListenerService`.

- **App:** `com.jrwalker.fitness` (sideloaded APK, single user)
- **minSdk:** 26 · **compileSdk/targetSdk:** 36 · **AGP:** 8.13.0
- **Android project root:** `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app\android`

> **⚠ FLAG — read first (verified against the project).** This Android module is **Java-only right now**: `MainActivity` is Java and `android/app/build.gradle` applies only `com.android.application` (no Kotlin plugin). Dropping `.kt` files in as-is **will not compile.** You have two paths:
> - **Path A (Kotlin, as requested):** do **Step 0** below to add the Kotlin Gradle plugin, then add the two `.kt` files. Java `MainActivity` can still reference the Kotlin plugin class (Java↔Kotlin interop is fine).
> - **Path B (lowest-risk):** re-write the two classes in **Java** (trivial 1:1 translation of the Kotlin below) and skip Step 0 entirely. Recommended if you want zero Gradle changes on a project that's currently pure Java.
>
> The rest of this spec is written for **Path A (Kotlin)** because that's what was requested, with the Kotlin-enablement isolated in Step 0.

---

## Step 0 — Enable Kotlin in the Android module (Path A only)

> **⚠ FLAG — Kotlin version is UNVERIFIED for this exact project.** `1.9.25` is a conservative version known to work with AGP 8.x. Before committing, confirm the version your Capacitor 8 template/other plugins expect (check `android/build.gradle` after a fresh `npx cap add android`, or any bundled Capacitor plugin's gradle). If you hit a "Kotlin/AGP compatibility" build error, bump to the version the error names.

**Edit `...\android\build.gradle`** — add the Kotlin classpath + a version ext to `buildscript`:

```groovy
buildscript {
    ext.kotlin_version = '1.9.25'   // ⚠ verify vs your Capacitor 8 template
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:8.13.0'
        classpath 'com.google.gms:google-services:4.4.4'
        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:$kotlin_version"   // ADD
    }
}
```

**Edit `...\android\app\build.gradle`** — apply the Kotlin Android plugin at the top (right after the application plugin line):

```groovy
apply plugin: 'com.android.application'
apply plugin: 'kotlin-android'          // ADD
```

The `kotlin-android` plugin pulls in `kotlin-stdlib` automatically; no explicit stdlib dependency is required for modern Kotlin. (If a build complains about a missing stdlib, add `implementation "org.jetbrains.kotlin:kotlin-stdlib:$kotlin_version"` to `dependencies`.)

---

## 1) Files to create

### 1a. `MediaRemoteListener.kt` — empty NotificationListenerService

**Create:** `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app\android\app\src\main\java\com\jrwalker\fitness\MediaRemoteListener.kt`

The subclass can be empty — `onNotificationPosted` / `onNotificationRemoved` are **not** abstract (they have empty default implementations), so a bare subclass compiles and is fully bindable/enable-able. Its only job is to exist and be user-enabled so its `ComponentName` authorizes `getActiveSessions()`.

```kotlin
package com.jrwalker.fitness

import android.service.notification.NotificationListenerService

/**
 * Empty listener. Its sole purpose is to be a declared, user-enable-able
 * NotificationListenerService whose ComponentName authorizes
 * MediaSessionManager.getActiveSessions(...). No callbacks are overridden.
 */
class MediaRemoteListener : NotificationListenerService()
```

### 1b. `MediaRemotePlugin.kt` — the Capacitor plugin

**Create:** `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app\android\app\src\main\java\com\jrwalker\fitness\MediaRemotePlugin.kt`

**Methods:** `isNotificationAccessEnabled`, `openNotificationAccessSettings`, `getNowPlaying`, `play`, `pause`, `playPause`, `next`, `previous`.

Design notes baked in:
- **Main-thread requirement:** Capacitor dispatches `@PluginMethod` calls on a **background thread pool** (no Looper). All `MediaSessionManager` / `MediaController` work is posted to the **main Looper** via a `Handler`, which is the safe, Looper-backed thread the framework expects. `call.resolve(...)` is thread-safe and is called from inside that main-thread block.
- **No active session / access not granted → resolve gracefully** with `hasSession: false` (never reject for these expected cases). `getActiveSessions()` throws `SecurityException` if the listener isn't enabled; that's caught and mapped to `hasSession:false` + an `error` flag.
- **Skip-forbidden sources:** `getNowPlaying` returns `canSkipNext` / `canSkipPrev` computed from the `PlaybackState` action bitmask so the UI can disable those buttons.

```kotlin
package com.jrwalker.fitness

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "MediaRemote")
class MediaRemotePlugin : Plugin() {

    // Post all media-session work to a Looper-backed (main) thread. Capacitor calls
    // @PluginMethod on a background thread with no Looper, which the framework dislikes.
    private val mainHandler = Handler(Looper.getMainLooper())

    // ComponentName of OUR NotificationListenerService — the "credential" getActiveSessions requires.
    private val listenerComponent: ComponentName
        get() = ComponentName(context, MediaRemoteListener::class.java)

    private val sessionManager: MediaSessionManager
        get() = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager

    // ── Access status ────────────────────────────────────────────────
    @PluginMethod
    fun isNotificationAccessEnabled(call: PluginCall) {
        val ret = JSObject()
        ret.put("enabled", isListenerEnabled())
        call.resolve(ret)
    }

    // Component-accurate check (do NOT use the package-only AndroidX helper here).
    private fun isListenerEnabled(): Boolean {
        val flat = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners"     // colon-separated list of flattened ComponentNames
        ) ?: return false
        if (flat.isEmpty()) return false
        val target = listenerComponent
        return flat.split(":").any { entry ->
            ComponentName.unflattenFromString(entry) == target
        }
    }

    // ── Deep-link to the enable screen ───────────────────────────────
    @PluginMethod
    fun openNotificationAccessSettings(call: PluginCall) {
        try {
            // Android 11+ (API 30): jump straight to THIS component's toggle.
            if (Build.VERSION.SDK_INT >= 30) {
                val detail = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).apply {
                    putExtra(
                        Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                        listenerComponent.flattenToString()
                    )
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    context.startActivity(detail)
                    call.resolve()
                    return
                } catch (_: Exception) {
                    // Some OEM builds don't resolve the detail intent — fall through to the list.
                }
            }
            // All versions (API 22+): the general notification-access list.
            val list = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(list)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Unable to open notification access settings: ${e.message}", e)
        }
    }

    // ── Now playing (poll from the workout screen) ───────────────────
    @PluginMethod
    fun getNowPlaying(call: PluginCall) {
        runOnMain(call) {
            val controller = topController()
            val ret = JSObject()
            if (controller == null) {
                ret.put("hasSession", false)
                call.resolve(ret)
                return@runOnMain
            }
            val md: MediaMetadata? = controller.metadata          // may be null
            val ps: PlaybackState? = controller.playbackState     // may be null
            val actions: Long = ps?.actions ?: 0L                 // getActions() is a Long bitmask

            ret.put("hasSession", true)
            ret.put("packageName", controller.packageName)        // e.g. com.amazon.mp3
            ret.put("title", md?.getString(MediaMetadata.METADATA_KEY_TITLE))
            ret.put("artist", md?.getString(MediaMetadata.METADATA_KEY_ARTIST))
            ret.put("album", md?.getString(MediaMetadata.METADATA_KEY_ALBUM))
            ret.put("isPlaying", ps?.state == PlaybackState.STATE_PLAYING)
            ret.put("canSkipNext", (actions and PlaybackState.ACTION_SKIP_TO_NEXT) != 0L)
            ret.put("canSkipPrev", (actions and PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0L)
            call.resolve(ret)
        }
    }

    // ── Transport controls ───────────────────────────────────────────
    @PluginMethod
    fun play(call: PluginCall) = withController(call) { it.transportControls.play() }

    @PluginMethod
    fun pause(call: PluginCall) = withController(call) { it.transportControls.pause() }

    @PluginMethod
    fun next(call: PluginCall) = withController(call) { it.transportControls.skipToNext() }

    @PluginMethod
    fun previous(call: PluginCall) = withController(call) { it.transportControls.skipToPrevious() }

    @PluginMethod
    fun playPause(call: PluginCall) = withController(call) { controller ->
        val playing = controller.playbackState?.state == PlaybackState.STATE_PLAYING
        if (playing) controller.transportControls.pause() else controller.transportControls.play()
    }

    // ── Internals ────────────────────────────────────────────────────

    /** Top-priority active session (index 0). Throws SecurityException if listener not enabled. */
    private fun topController(): MediaController? =
        sessionManager.getActiveSessions(listenerComponent).firstOrNull()

    /** Resolve the top controller on the main thread, run [action], reply { hasSession }. */
    private fun withController(call: PluginCall, action: (MediaController) -> Unit) {
        runOnMain(call) {
            val controller = topController()
            val ret = JSObject()
            if (controller == null) {
                ret.put("hasSession", false)
                call.resolve(ret)
                return@runOnMain
            }
            action(controller)
            ret.put("hasSession", true)
            call.resolve(ret)
        }
    }

    /** Post work to the main Looper; map expected failures to graceful resolves. */
    private fun runOnMain(call: PluginCall, block: () -> Unit) {
        mainHandler.post {
            try {
                block()
            } catch (e: SecurityException) {
                // Listener disabled / access revoked → not an error the UI should crash on.
                val ret = JSObject()
                ret.put("hasSession", false)
                ret.put("error", "notification-access-not-granted")
                call.resolve(ret)
            } catch (e: Exception) {
                call.reject("MediaRemote error: ${e.message}", e)
            }
        }
    }
}
```

**Return shapes (for the JS side):**
- `isNotificationAccessEnabled()` → `{ enabled: boolean }`
- `openNotificationAccessSettings()` → `{}` (resolves after launching Settings)
- `getNowPlaying()` → `{ hasSession: boolean, packageName?, title?, artist?, album?, isPlaying?, canSkipNext?, canSkipPrev?, error? }`
- `play/pause/playPause/next/previous()` → `{ hasSession: boolean, error? }`

> **Note on null metadata:** when `title`/`artist`/`album` is null, Capacitor's `JSObject.put(String, String)` (backed by `org.json`) **omits the key** rather than emitting JSON `null`, so JS receives `undefined` for missing fields. Handle with optional chaining / fallbacks on the JS side.

### 1c. (Recommended) TypeScript wrapper

**Create** in your web source (e.g. `src/plugins/media-remote.ts`). The registered string **must exactly equal** the annotation `name` `"MediaRemote"`, or calls silently hit a web no-op proxy and native code never runs.

```ts
import { registerPlugin } from '@capacitor/core';

export interface NowPlaying {
  hasSession: boolean;
  packageName?: string;
  title?: string;
  artist?: string;
  album?: string;
  isPlaying?: boolean;
  canSkipNext?: boolean;
  canSkipPrev?: boolean;
  error?: string;
}

export interface MediaRemotePlugin {
  isNotificationAccessEnabled(): Promise<{ enabled: boolean }>;
  openNotificationAccessSettings(): Promise<void>;
  getNowPlaying(): Promise<NowPlaying>;
  play(): Promise<{ hasSession: boolean; error?: string }>;
  pause(): Promise<{ hasSession: boolean; error?: string }>;
  playPause(): Promise<{ hasSession: boolean; error?: string }>;
  next(): Promise<{ hasSession: boolean; error?: string }>;
  previous(): Promise<{ hasSession: boolean; error?: string }>;
}

// String MUST match @CapacitorPlugin(name = "MediaRemote")
export const MediaRemote = registerPlugin<MediaRemotePlugin>('MediaRemote');
export default MediaRemote;
```

---

## 2) MainActivity registration

The registration line **must run before `super.onCreate(...)`** — the Capacitor bridge is created inside `super.onCreate`, so registering after it means the plugin is never picked up. The current file is Java and empty-bodied; add an `onCreate` override.

**Edit:** `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app\android\app\src\main\java\com\jrwalker\fitness\MainActivity.java`

Replace the entire file with:

```java
package com.jrwalker.fitness;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MediaRemotePlugin.class);   // MUST be before super.onCreate
        super.onCreate(savedInstanceState);
    }
}
```

> Java referencing the Kotlin `MediaRemotePlugin.class` works via normal Java↔Kotlin interop — no change to the Java language of `MainActivity` is needed.

---

## 3) AndroidManifest.xml additions

**Edit:** `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app\android\app\src\main\AndroidManifest.xml`

**Permissions:** none to add. Notification-listener access is **not** a runtime/`uses-permission` grant — the user enables it via Settings. `MEDIA_CONTENT_CONTROL` is signature|privileged and **not** available to a sideloaded app, so it is deliberately not used. The `BIND_NOTIFICATION_LISTENER_SERVICE` permission is declared **on the `<service>`** (it's what the system holds to bind you), not requested at runtime.

**Add the `<service>` inside `<application>`** — place it right after the existing `<provider>` block (before `</application>`):

```xml
        <!-- MediaRemote: enable-able notification listener; authorizes getActiveSessions() -->
        <service
            android:name=".MediaRemoteListener"
            android:label="@string/app_name"
            android:exported="false"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>
```

Notes:
- `android:permission` must be **exactly** `android.permission.BIND_NOTIFICATION_LISTENER_SERVICE` so only the system can bind.
- The action string equals `NotificationListenerService.SERVICE_INTERFACE`.
- `android:exported="false"` is correct — the system binds via the permission + action, not via export.
- `@string/app_name` already exists in this project, so no new string resource is required.

---

## 4) Exact user setup steps (Android 13/14, sideloaded APK)

Because the APK is installed by a non-session installer (browser / file manager / `adb install`), Android 13+ **greys out** the notification-access toggle until "restricted settings" is unblocked. Full flow the user follows once:

1. **In the app** (a "Connect music control" button on the workout/settings screen), tap the control that calls `openNotificationAccessSettings()`. It lands on the notification-access page, but the **toggle for "Fitness" is greyed out** ("Restricted setting" / "For your security, this setting is currently unavailable").
2. Open **Settings → Apps → See all apps → Fitness** (`com.jrwalker.fitness`).
3. On the **App info** screen, tap the **⋮ three-dot overflow menu (top-right)**.
4. Tap **"Allow restricted settings."**
   - ⚠ This menu item only appears **after** the user has already **attempted the greyed-out toggle at least once** (step 1). If the ⋮ menu looks empty, go back and tap the toggle once, then reopen it.
5. Return to **Settings → Notification access** (or re-tap the in-app button). The **Fitness** toggle is now tappable — enable it.
6. Confirm the system dialog (**"Allow Fitness to have full access?" → Allow**).
7. Back in the app, `isNotificationAccessEnabled()` now returns `{ enabled: true }`; media controls become live once a music app has an active session.

> **⚠ FLAG — RELAYED, verify on-device.** The exact menu label **"Allow restricted settings"** and the **"must attempt the toggle once first"** behavior are relayed from corroborating write-ups of Android 13+ behavior, not read from AOSP source. Wording can differ slightly by OEM/skin (Samsung One UI, Pixel stock, etc.) — verify the precise label on the actual phone. This whole restricted-settings step does **not** apply to Play Store / app-store installs.

---

## 5) Gotchas

- **Threading / main-thread (load-bearing).** Capacitor runs `@PluginMethod` on a background thread with **no Looper**. `MediaController.registerCallback` / `MediaSessionManager.addOnActiveSessionsChangedListener` (and, defensively, all session reads) expect a Looper thread. The spec posts every media operation to `Handler(Looper.getMainLooper())`. Don't call these off the main thread without a Looper-backed Handler. Also: `getActiveSessions()` is a binder round-trip — this design fetches on demand per call, which is fine for button taps + light polling; **don't** poll it in a tight loop.

- **Skip-forbidden sources.** Some sources (live radio, single-track ads) advertise **no** skip actions; `skipToNext()`/`skipToPrevious()` are then **silently ignored**. Always drive next/prev button enablement from `getNowPlaying().canSkipNext` / `canSkipPrev` (derived from `PlaybackState.getActions()` AND `ACTION_SKIP_TO_NEXT`/`ACTION_SKIP_TO_PREVIOUS`), not from optimism.

- **Sideload restricted setting (Android 13+).** Covered in section 4 — the greyed-out toggle + "Allow restricted settings" via the ⋮ menu. This is the #1 thing that makes people think the plugin is broken when it isn't.

- **No active session vs. access not granted.** `getActiveSessions()` returns an **empty list** when nothing is playing → spec resolves `hasSession:false`. It throws **`SecurityException`** if the listener isn't enabled → spec catches it and resolves `hasSession:false` + `error:"notification-access-not-granted"`. The UI should gate on `isNotificationAccessEnabled()` first and treat `hasSession:false` as "nothing to control," never as a crash.

- **Nullability.** `getMetadata()` and `getPlaybackState()` can each be `null` (e.g., a session that just started) — the code null-guards both. Missing title/artist keys arrive as `undefined` in JS (see the JSObject note above).

- **Listener not bound the instant the toggle flips.** The OS binds/unbinds `MediaRemoteListener`, not you; there can be a short delay after the user enables access. Gate reads on `isNotificationAccessEnabled()` and keep the `SecurityException` handling in place rather than assuming immediate availability.

- **Name match.** `registerPlugin<...>('MediaRemote')` in TS must equal `@CapacitorPlugin(name = "MediaRemote")` in Kotlin, or calls fall back to a web no-op proxy.

- **Registration order.** `registerPlugin(MediaRemotePlugin.class)` must precede `super.onCreate(...)` in `MainActivity`.

- **Kotlin toolchain (this project).** As flagged in Step 0, the module is currently Java-only; `.kt` files won't compile until the Kotlin Gradle plugin is added — or implement in Java (Path B) to avoid Gradle changes. The Kotlin version in Step 0 (`1.9.25`) is **unverified for this template** — confirm/adjust.

- **Build step.** After adding native files, run `npx cap sync android` (from `C:\Users\JRWAL\Claude Code Terminal\fitness-app\app`) and rebuild in Android Studio / Gradle. `cap sync` isn't strictly required just to compile native changes, but it keeps web assets + config current.

---

### Verification status
- **VERIFIED (read from project files):** package/namespace/applicationId `com.jrwalker.fitness`; `MainActivity.java` content; manifest contents (only `INTERNET`, `<application>`/`<provider>` present); minSdk 26 / compile+target 36; AGP 8.13.0; **no Kotlin plugin configured**.
- **VERIFIED (from provided findings):** the Capacitor 8 custom-code flow, `MediaSessionManager`/`MediaController`/`PlaybackState`/`MediaMetadata` APIs, the notification-listener manifest shape, the Settings action/extra constants and the `enabled_notification_listeners` Secure key.
- **⚠ RELAYED / verify on-device:** the exact "Allow restricted settings" wording and the "attempt toggle once first" behavior (OEM-dependent).
- **⚠ UNVERIFIED for this project:** the specific Kotlin Gradle plugin version compatible with your Capacitor 8 template — confirm before building (or use the Java path).