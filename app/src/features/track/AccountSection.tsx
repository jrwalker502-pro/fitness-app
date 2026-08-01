import { useAuth } from "../auth/AuthContext";
import { useStore } from "../../store/StoreContext";

const STATUS_LABEL: Record<string, { dot: string; text: string }> = {
  off: { dot: "bg-zinc-600", text: "Local only" },
  syncing: { dot: "bg-amber-400 animate-pulse", text: "Syncing…" },
  synced: { dot: "bg-emerald-400", text: "Synced" },
  error: { dot: "bg-red-400", text: "Sync error — will retry" },
};

/** Small account/sync footer on the Track tab (hidden in pure local mode). */
export default function AccountSection() {
  const { cloudConfigured, session, skipped, setSkipped, signOut } = useAuth();
  const { syncStatus, syncNow } = useStore();

  if (!cloudConfigured) return null;

  const s = STATUS_LABEL[syncStatus] ?? STATUS_LABEL.off;

  return (
    <section className="flex items-center justify-between rounded-2xl bg-zinc-900/60 px-4 py-3 ring-1 ring-white/5">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <span className={`h-2 w-2 rounded-full ${s.dot}`} />
        {session ? (
          <span>
            {s.text} · <span className="text-zinc-400">{session.user.email}</span>
          </span>
        ) : (
          <span>Local only — data stays on this device</span>
        )}
      </div>
      {session ? (
        <span className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={syncStatus === "syncing"}
            className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {syncStatus === "syncing" ? "Syncing…" : "⟳ Sync now"}
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Sign out
          </button>
        </span>
      ) : skipped ? (
        <button
          type="button"
          onClick={() => setSkipped(false)}
          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
        >
          Sign in to sync
        </button>
      ) : null}
    </section>
  );
}
