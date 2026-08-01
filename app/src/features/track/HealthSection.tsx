import { useCallback, useEffect, useState } from "react";
import { useStore } from "../../store/StoreContext";
import { todayKey } from "../../lib/nutrition";
import {
  checkHealthAuth,
  healthAvailable,
  isHealthNative,
  openHealthSettings,
  readTodayHealth,
  requestHealthAuth,
} from "../../lib/health";

type Phase = "unknown" | "unavailable" | "need-auth" | "ready";

function sleepLabel(min?: number): string {
  if (!min) return "—";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function agoLabel(ts?: number): string {
  if (!ts) return "";
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  return `${h}h ago`;
}

export default function HealthSection() {
  const { healthDays, upsertHealthDay } = useStore();
  const today = healthDays.find((h) => h.id === todayKey());

  const native = isHealthNative();
  const [phase, setPhase] = useState<Phase>("unknown");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pull = useCallback(async () => {
    setBusy(true);
    setErr(null);
    try {
      upsertHealthDay(await readTodayHealth());
    } catch {
      setErr("Couldn't read your health data. Pull down in the Fitbit app to sync, then retry.");
    } finally {
      setBusy(false);
    }
  }, [upsertHealthDay]);

  // On Android: check availability + permission, auto-pull if already granted.
  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    (async () => {
      const avail = await healthAvailable();
      if (cancelled) return;
      if (!avail) return setPhase("unavailable");
      const ok = await checkHealthAuth();
      if (cancelled) return;
      if (ok) {
        setPhase("ready");
        void pull();
      } else {
        setPhase("need-auth");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [native, pull]);

  const connect = async () => {
    setBusy(true);
    setErr(null);
    try {
      const granted = await requestHealthAuth();
      if (granted) {
        setPhase("ready");
        await pull();
      } else {
        setErr("Permission wasn't granted. You can enable it later in Health Connect.");
      }
    } catch {
      setErr("Couldn't open Health Connect.");
    } finally {
      setBusy(false);
    }
  };

  // ----- Non-ready native states -----
  if (native && phase === "unavailable") {
    return (
      <Shell>
        <p className="text-sm text-zinc-400">
          Health Connect isn't set up on this phone yet. It's how your Fitbit data
          reaches the app.
        </p>
        <button
          type="button"
          onClick={() => void openHealthSettings()}
          className="mt-3 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-black hover:bg-emerald-400"
        >
          Open Health Connect
        </button>
      </Shell>
    );
  }

  if (native && phase === "need-auth") {
    return (
      <Shell>
        <p className="text-sm text-zinc-400">
          Connect your Fitbit data (steps, heart rate, sleep, weight) — read from
          Health Connect, nothing leaves your phone without you.
        </p>
        <button
          type="button"
          onClick={connect}
          disabled={busy}
          className="mt-3 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
        >
          {busy ? "Connecting…" : "Connect Fitbit data"}
        </button>
        {err && <p className="mt-2 text-xs text-amber-300">{err}</p>}
      </Shell>
    );
  }

  // ----- Web with nothing synced yet -----
  if (!native && !today) {
    return (
      <Shell>
        <p className="text-sm text-zinc-500">
          Open the app on your Android phone and connect your Fitbit data — your
          steps, heart rate, sleep, and weight will show up here too.
        </p>
      </Shell>
    );
  }

  // ----- Tiles (ready on native, or synced values on web) -----
  return (
    <Shell
      right={
        native && phase === "ready" ? (
          <button
            type="button"
            onClick={() => void pull()}
            disabled={busy}
            className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-zinc-300 ring-1 ring-white/10 hover:text-white disabled:opacity-50"
          >
            {busy ? "…" : "⟳"}
          </button>
        ) : null
      }
      subtitle={
        today?.updatedAt
          ? `Updated ${agoLabel(today.updatedAt)}${native ? "" : " · from your phone"}`
          : undefined
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile icon="👟" label="Steps" value={today?.steps?.toLocaleString() ?? "—"} />
        <Tile icon="❤️" label="Resting HR" value={today?.restingHr ? `${today.restingHr}` : "—"} unit={today?.restingHr ? "bpm" : ""} />
        <Tile icon="🌙" label="Sleep" value={sleepLabel(today?.sleepMinutes)} />
        <Tile icon="⚖️" label="Weight" value={today?.weightKg ? `${today.weightKg}` : "—"} unit={today?.weightKg ? "kg" : ""} />
      </div>
      {err && <p className="mt-2 text-xs text-amber-300">{err}</p>}
    </Shell>
  );
}

function Shell({
  children,
  right,
  subtitle,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
  subtitle?: string;
}) {
  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-400">
          🏃 Fitbit Stats
        </h3>
        {right}
      </div>
      {subtitle && <p className="mt-0.5 text-[11px] text-zinc-600">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Tile({
  icon,
  label,
  value,
  unit,
}: {
  icon: string;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="rounded-xl bg-zinc-800/50 p-3 text-center ring-1 ring-white/5">
      <div className="text-lg">{icon}</div>
      <div className="mt-1 text-lg font-bold text-white">
        {value}
        {unit && <span className="ml-0.5 text-xs font-normal text-zinc-500">{unit}</span>}
      </div>
      <div className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</div>
    </div>
  );
}
