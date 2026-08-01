package com.jrwalker.fitness;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.List;

/**
 * System media remote — controls whatever app is currently playing (Amazon Music,
 * Spotify, podcasts, …) via Android's MediaSessionManager. Requires the user to
 * enable Notification Access once (that's the "credential" getActiveSessions needs).
 * Verified against dev docs — see fitness-app/docs/media-remote-spec.md.
 */
@CapacitorPlugin(name = "MediaRemote")
public class MediaRemotePlugin extends Plugin {

    // MediaSession work must run on a Looper-backed thread; @PluginMethod runs on a
    // background thread with no Looper, so post to the main thread.
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private ComponentName listenerComponent() {
        return new ComponentName(getContext(), MediaRemoteListener.class);
    }

    private MediaSessionManager sessionManager() {
        return (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
    }

    // ── Access status ────────────────────────────────────────────────
    @PluginMethod
    public void isNotificationAccessEnabled(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", isListenerEnabled());
        call.resolve(ret);
    }

    private boolean isListenerEnabled() {
        String flat = Settings.Secure.getString(
                getContext().getContentResolver(), "enabled_notification_listeners");
        if (flat == null || flat.isEmpty()) return false;
        ComponentName target = listenerComponent();
        for (String entry : flat.split(":")) {
            ComponentName cn = ComponentName.unflattenFromString(entry);
            if (cn != null && cn.equals(target)) return true;
        }
        return false;
    }

    // ── Deep-link to the enable screen ───────────────────────────────
    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        try {
            // Android 11+ : jump straight to THIS component's toggle when supported.
            if (Build.VERSION.SDK_INT >= 30) {
                try {
                    Intent detail = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                    detail.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                            listenerComponent().flattenToString());
                    detail.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(detail);
                    call.resolve();
                    return;
                } catch (Exception ignored) {
                    // Some OEM builds don't resolve the detail intent — fall through to the list.
                }
            }
            Intent list = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            list.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(list);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open notification access settings: " + e.getMessage(), e);
        }
    }

    // ── Now playing (polled from the workout screen) ─────────────────
    @PluginMethod
    public void getNowPlaying(PluginCall call) {
        mainHandler.post(() -> {
            try {
                MediaController c = topController();
                JSObject ret = new JSObject();
                if (c == null) {
                    ret.put("hasSession", false);
                    call.resolve(ret);
                    return;
                }
                MediaMetadata md = c.getMetadata();       // may be null
                PlaybackState ps = c.getPlaybackState();  // may be null
                long actions = ps != null ? ps.getActions() : 0L;
                ret.put("hasSession", true);
                ret.put("packageName", c.getPackageName());
                if (md != null) {
                    ret.put("title", md.getString(MediaMetadata.METADATA_KEY_TITLE));
                    ret.put("artist", md.getString(MediaMetadata.METADATA_KEY_ARTIST));
                }
                ret.put("playing", ps != null && ps.getState() == PlaybackState.STATE_PLAYING);
                ret.put("canNext", (actions & PlaybackState.ACTION_SKIP_TO_NEXT) != 0L);
                ret.put("canPrev", (actions & PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0L);
                call.resolve(ret);
            } catch (SecurityException e) {
                JSObject ret = new JSObject();
                ret.put("hasSession", false);
                ret.put("error", "notification-access-not-granted");
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("MediaRemote error: " + e.getMessage(), e);
            }
        });
    }

    // ── Transport controls ───────────────────────────────────────────
    @PluginMethod
    public void play(PluginCall call) {
        withController(call, tc -> tc.play());
    }

    @PluginMethod
    public void pause(PluginCall call) {
        withController(call, tc -> tc.pause());
    }

    @PluginMethod
    public void next(PluginCall call) {
        withController(call, tc -> tc.skipToNext());
    }

    @PluginMethod
    public void previous(PluginCall call) {
        withController(call, tc -> tc.skipToPrevious());
    }

    @PluginMethod
    public void playPause(PluginCall call) {
        withControllerC(call, c -> {
            PlaybackState ps = c.getPlaybackState();
            boolean playing = ps != null && ps.getState() == PlaybackState.STATE_PLAYING;
            if (playing) c.getTransportControls().pause();
            else c.getTransportControls().play();
        });
    }

    // ── Internals ────────────────────────────────────────────────────

    /** Top-priority active session (index 0). Throws SecurityException if the listener isn't enabled. */
    private MediaController topController() {
        List<MediaController> list = sessionManager().getActiveSessions(listenerComponent());
        return list.isEmpty() ? null : list.get(0);
    }

    private interface TcAction {
        void run(MediaController.TransportControls tc);
    }

    private interface CAction {
        void run(MediaController c);
    }

    private void withController(PluginCall call, TcAction action) {
        withControllerC(call, c -> action.run(c.getTransportControls()));
    }

    private void withControllerC(PluginCall call, CAction action) {
        mainHandler.post(() -> {
            try {
                MediaController c = topController();
                JSObject ret = new JSObject();
                if (c == null) {
                    ret.put("hasSession", false);
                    call.resolve(ret);
                    return;
                }
                action.run(c);
                ret.put("hasSession", true);
                call.resolve(ret);
            } catch (SecurityException e) {
                JSObject ret = new JSObject();
                ret.put("hasSession", false);
                ret.put("error", "notification-access-not-granted");
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("MediaRemote error: " + e.getMessage(), e);
            }
        });
    }
}
