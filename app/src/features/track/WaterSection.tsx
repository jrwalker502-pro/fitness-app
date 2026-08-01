import { useMemo, useState } from "react";
import { useStore } from "../../store/StoreContext";
import { isOnDate, todayKey } from "../../lib/nutrition";

const QUICK_ADDS = [250, 500, 750];

export default function WaterSection() {
  const store = useStore();
  const [customMl, setCustomMl] = useState("");
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState("");

  const today = todayKey();
  const todayLogs = useMemo(
    () => store.waterLogs.filter((w) => isOnDate(w.loggedAt, today)),
    [store.waterLogs, today],
  );
  const totalMl = todayLogs.reduce((n, w) => n + w.amountMl, 0);
  const pct = Math.min(100, Math.round((totalMl / store.waterGoalMl) * 100));

  // ring geometry
  const R = 42;
  const C = 2 * Math.PI * R;

  const addCustom = () => {
    const n = Number(customMl);
    if (Number.isFinite(n) && n > 0) {
      store.addWater(n);
      setCustomMl("");
    }
  };

  const saveGoal = () => {
    const n = Number(goalDraft);
    if (Number.isFinite(n) && n > 0) store.setWaterGoal(n);
    setEditingGoal(false);
  };

  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-400">
          💧 Water
        </h3>
        {editingGoal ? (
          <span className="flex items-center gap-1.5">
            <input
              type="number"
              inputMode="numeric"
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveGoal()}
              className="w-20 rounded-lg border border-white/10 bg-zinc-800 px-2 py-1 text-xs text-white outline-none focus:border-emerald-400/50"
              autoFocus
            />
            <button
              type="button"
              onClick={saveGoal}
              className="rounded-md bg-emerald-500 px-2 py-1 text-xs font-bold text-black"
            >
              Set
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setGoalDraft(String(store.waterGoalMl));
              setEditingGoal(true);
            }}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Goal: {store.waterGoalMl.toLocaleString()} ml ✎
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-5">
        {/* Progress ring */}
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C - (C * pct) / 100}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold text-white">{pct}%</span>
            <span className="text-[10px] text-zinc-500">
              {totalMl.toLocaleString()} ml
            </span>
          </div>
        </div>

        {/* Quick adds */}
        <div className="flex-1">
          <div className="flex flex-wrap gap-2">
            {QUICK_ADDS.map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => store.addWater(ml)}
                className="rounded-xl bg-sky-500/15 px-3.5 py-2 text-sm font-semibold text-sky-300 ring-1 ring-sky-400/20 transition hover:bg-sky-500/25"
              >
                +{ml} ml
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              type="number"
              inputMode="numeric"
              value={customMl}
              onChange={(e) => setCustomMl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCustom()}
              placeholder="Custom ml"
              className="w-28 rounded-xl border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-600 outline-none focus:border-sky-400/50"
            />
            <button
              type="button"
              onClick={addCustom}
              className="rounded-xl bg-zinc-800 px-3 py-2 text-sm font-semibold text-zinc-300 ring-1 ring-white/10 hover:text-white"
            >
              Add
            </button>
            {todayLogs.length > 0 && (
              <button
                type="button"
                onClick={() => store.deleteWater(todayLogs[0].id)}
                title="Remove the most recent entry"
                className="rounded-xl px-2 py-2 text-xs text-zinc-500 hover:text-red-300"
              >
                Undo last
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
