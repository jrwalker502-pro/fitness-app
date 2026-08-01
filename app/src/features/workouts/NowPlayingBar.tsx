import { useCallback, useEffect, useRef, useState } from "react";
import {
  MediaRemote,
  isMediaRemoteNative,
  type NowPlaying,
} from "../../lib/mediaRemote";

/**
 * Compact music remote for the active-workout screen. Android only — controls
 * whatever app is currently playing (Amazon Music, Spotify, …). Renders nothing
 * on web/PC. Requires one-time Notification Access.
 */
export default function NowPlayingBar() {
  const native = isMediaRemoteNative();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [np, setNp] = useState<NowPlaying | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      setNp(await MediaRemote.getNowPlaying());
    } catch {
      /* ignore transient errors */
    }
  }, []);

  // Poll now-playing while enabled (playback can change from outside the app).
  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    (async () => {
      try {
        const { enabled: e } = await MediaRemote.isNotificationAccessEnabled();
        if (cancelled) return;
        setEnabled(e);
        if (e) {
          await refresh();
          timer.current = window.setInterval(refresh, 2500);
        }
      } catch {
        if (!cancelled) setEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
      window.clearInterval(timer.current);
    };
  }, [native, refresh]);

  // Re-check permission when returning from the settings screen.
  useEffect(() => {
    if (!native) return;
    const onVis = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { enabled: e } = await MediaRemote.isNotificationAccessEnabled();
        setEnabled(e);
        if (e) await refresh();
      } catch {
        /* ignore */
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [native, refresh]);

  if (!native) return null;

  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
      // give the player a beat to update, then refresh
      window.setTimeout(refresh, 250);
    } catch {
      /* ignore */
    }
  };

  // Permission not yet granted → one-tap enable.
  if (enabled === false) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-800/70 px-3 py-2">
        <span className="text-xs text-zinc-400">🎵 Control your music here</span>
        <button
          type="button"
          onClick={() => void MediaRemote.openNotificationAccessSettings()}
          className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-black hover:bg-emerald-400"
        >
          Enable
        </button>
      </div>
    );
  }

  if (enabled === null) return null; // still checking

  const nothing = !np?.hasSession;

  return (
    <div className="flex items-center gap-2 rounded-xl bg-zinc-800/70 px-3 py-2">
      <div className="min-w-0 flex-1">
        {nothing ? (
          <span className="text-xs text-zinc-500">No music playing</span>
        ) : (
          <>
            <div className="truncate text-xs font-semibold text-zinc-100">
              {np?.title || "Now playing"}
            </div>
            {np?.artist && (
              <div className="truncate text-[11px] text-zinc-500">{np.artist}</div>
            )}
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Ctrl label="Previous" disabled={nothing || !np?.canPrev} onClick={() => act(() => MediaRemote.previous())}>
          ⏮
        </Ctrl>
        <Ctrl label={np?.playing ? "Pause" : "Play"} onClick={() => act(() => MediaRemote.playPause())} big>
          {np?.playing ? "⏸" : "▶"}
        </Ctrl>
        <Ctrl label="Next" disabled={nothing || !np?.canNext} onClick={() => act(() => MediaRemote.next())}>
          ⏭
        </Ctrl>
      </div>
    </div>
  );
}

function Ctrl({
  children,
  onClick,
  disabled,
  label,
  big,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
  big?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center rounded-lg text-zinc-200 transition disabled:opacity-25 ${
        big ? "h-9 w-9 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30" : "h-8 w-8 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
