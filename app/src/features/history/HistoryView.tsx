import { useState } from "react";
import { useStore } from "../../store/StoreContext";
import { formatDate, formatDuration } from "../../lib/format";

export default function HistoryView() {
  const store = useStore();
  const [open, setOpen] = useState<string | null>(null);

  if (store.logs.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-5">
        <h2 className="mb-4 text-xl font-bold text-white">History</h2>
        <div className="rounded-2xl border border-dashed border-white/15 py-16 text-center text-zinc-500">
          No workouts logged yet.
          <br />
          Finish a session and it'll show up here.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h2 className="mb-4 text-xl font-bold text-white">History</h2>
      <ul className="space-y-3">
        {store.logs.map((log) => {
          const done = log.exercises.reduce(
            (n, e) => n + e.sets.filter((s) => s.completed).length,
            0,
          );
          const isOpen = open === log.id;
          return (
            <li key={log.id} className="overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : log.id)}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold text-zinc-100">{log.routineName}</h3>
                  <p className="text-xs text-zinc-500">{formatDate(log.performedAt)}</p>
                </div>
                <div className="flex shrink-0 gap-4 text-right text-xs">
                  <Stat label="Time" value={formatDuration(log.durationSeconds)} />
                  <Stat label="Volume" value={`${log.totalVolumeKg.toLocaleString()}kg`} />
                  <Stat label="Sets" value={String(done)} />
                </div>
                <span className={`shrink-0 text-zinc-500 transition ${isOpen ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-white/10 px-4 pb-4 pt-3">
                  <ul className="space-y-2">
                    {log.exercises.map((e, i) => {
                      const completed = e.sets.filter((s) => s.completed);
                      return (
                        <li key={i} className="text-sm">
                          <span className="font-medium capitalize text-zinc-200">{e.name}</span>
                          <span className="ml-2 text-zinc-500">
                            {completed.length > 0
                              ? completed
                                  .map((s) => {
                                    const load =
                                      e.loadType === "bodyweight"
                                        ? "BW"
                                        : e.loadType === "band"
                                          ? s.bandLevel ?? "band"
                                          : s.loadKg != null
                                            ? `${s.loadKg}kg`
                                            : "";
                                    return `${s.reps ?? 0}${load ? `×${load}` : ""}`;
                                  })
                                  .join(", ")
                              : "no sets completed"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Delete this workout log?")) store.deleteLog(log.id);
                    }}
                    className="mt-3 text-xs font-medium text-zinc-500 hover:text-red-300"
                  >
                    Delete log
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-semibold text-white">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-zinc-600">{label}</div>
    </div>
  );
}
