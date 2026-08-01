import { useMemo, useState } from "react";
import { useStore } from "../../store/StoreContext";
import { todayKey } from "../../lib/nutrition";

const DOSE_UNITS = ["mg", "g", "mcg", "IU", "ml", "capsule", "scoop", "tablet"];

export default function SupplementsSection() {
  const store = useStore();
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  // add-form state
  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [doseUnit, setDoseUnit] = useState("mg");
  const [times, setTimes] = useState<string[]>(["08:00"]);

  const today = todayKey();
  const active = store.supplements.filter((s) => s.active);

  // Today's checklist = every (active supplement × schedule slot)
  const checklist = useMemo(() => {
    const items: {
      supplementId: string;
      name: string;
      doseLabel: string;
      time: string;
      status: "pending" | "taken" | "skipped";
    }[] = [];
    for (const s of active) {
      for (const t of s.times.length ? s.times : ["—"]) {
        const log = store.supplementLogs.find(
          (l) => l.supplementId === s.id && l.date === today && l.time === t,
        );
        items.push({
          supplementId: s.id,
          name: s.name,
          doseLabel: s.dose ? `${s.dose} ${s.doseUnit ?? ""}`.trim() : "",
          time: t,
          status: log?.status ?? "pending",
        });
      }
    }
    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [active, store.supplementLogs, today]);

  const takenCount = checklist.filter((c) => c.status === "taken").length;

  const resetForm = () => {
    setName("");
    setDose("");
    setDoseUnit("mg");
    setTimes(["08:00"]);
    setAdding(false);
  };

  const submit = () => {
    if (!name.trim()) return;
    store.addSupplement({
      name: name.trim(),
      dose: dose === "" ? undefined : Number(dose) || undefined,
      doseUnit,
      times: times.filter(Boolean),
      active: true,
    });
    resetForm();
  };

  const cycle = (item: (typeof checklist)[number]) => {
    // tap cycles pending → taken → skipped → pending
    const next =
      item.status === "pending" ? "taken" : item.status === "taken" ? "skipped" : "pending";
    store.setSupplementStatus(item.supplementId, today, item.time, next);
  };

  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-400">
          💊 Supplements
          {checklist.length > 0 && (
            <span className="ml-2 font-normal normal-case text-zinc-500">
              {takenCount}/{checklist.length} taken
            </span>
          )}
        </h3>
        <div className="flex gap-3">
          {store.supplements.length > 0 && (
            <button
              type="button"
              onClick={() => setManaging((m) => !m)}
              className="text-xs text-zinc-500 hover:text-zinc-300"
            >
              {managing ? "Done" : "Manage"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdding((a) => !a)}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            {adding ? "Cancel" : "+ Add"}
          </button>
        </div>
      </div>

      {/* Add form */}
      {adding && (
        <div className="mt-3 rounded-xl bg-zinc-800/60 p-3 ring-1 ring-white/5">
          <div className="flex flex-wrap gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Creatine)"
              className="min-w-40 flex-1 rounded-lg border border-white/10 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
              autoFocus
            />
            <input
              type="number"
              inputMode="decimal"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              placeholder="Dose"
              className="w-20 rounded-lg border border-white/10 bg-zinc-800 px-2 py-2 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
            />
            <select
              value={doseUnit}
              onChange={(e) => setDoseUnit(e.target.value)}
              className="rounded-lg border border-white/10 bg-zinc-800 px-2 py-2 text-sm text-white outline-none"
            >
              {DOSE_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500">Times:</span>
            {times.map((t, i) => (
              <span key={i} className="flex items-center gap-1">
                <input
                  type="time"
                  value={t}
                  onChange={(e) =>
                    setTimes((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  className="rounded-lg border border-white/10 bg-zinc-800 px-2 py-1 text-sm text-white outline-none"
                />
                {times.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setTimes((arr) => arr.filter((_, j) => j !== i))}
                    className="text-zinc-600 hover:text-red-300"
                  >
                    ✕
                  </button>
                )}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setTimes((arr) => [...arr, "20:00"])}
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              + time
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!name.trim()}
              className="ml-auto rounded-lg bg-emerald-500 px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Manage list */}
      {managing && (
        <ul className="mt-3 space-y-1.5">
          {store.supplements.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between rounded-lg bg-zinc-800/50 px-3 py-2 text-sm"
            >
              <span className={s.active ? "text-zinc-200" : "text-zinc-600 line-through"}>
                {s.name}
                {s.dose ? ` — ${s.dose} ${s.doseUnit ?? ""}` : ""}
                <span className="ml-2 text-xs text-zinc-500">{s.times.join(", ")}</span>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => store.updateSupplement(s.id, { active: !s.active })}
                  className="text-xs text-zinc-500 hover:text-zinc-300"
                >
                  {s.active ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${s.name}" and its history?`))
                      store.deleteSupplement(s.id);
                  }}
                  className="text-xs text-zinc-500 hover:text-red-300"
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Today checklist */}
      {checklist.length === 0 && !adding ? (
        <p className="mt-3 text-sm text-zinc-600">
          No supplements yet — add creatine, vitamins, protein, whatever you take.
        </p>
      ) : (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {checklist.map((item) => (
            <li key={item.supplementId + item.time}>
              <button
                type="button"
                onClick={() => cycle(item)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left ring-1 transition ${
                  item.status === "taken"
                    ? "bg-emerald-500/10 ring-emerald-400/30"
                    : item.status === "skipped"
                      ? "bg-zinc-800/40 ring-white/5 opacity-60"
                      : "bg-zinc-800/60 ring-white/10 hover:ring-white/20"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    item.status === "taken"
                      ? "bg-emerald-500 text-black"
                      : item.status === "skipped"
                        ? "bg-zinc-700 text-zinc-400"
                        : "bg-zinc-700/60 text-zinc-500"
                  }`}
                >
                  {item.status === "taken" ? "✓" : item.status === "skipped" ? "–" : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-sm font-medium ${
                      item.status === "skipped" ? "text-zinc-500 line-through" : "text-zinc-100"
                    }`}
                  >
                    {item.name}
                    {item.doseLabel && (
                      <span className="ml-1.5 text-xs font-normal text-zinc-500">
                        {item.doseLabel}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-zinc-500">{item.time}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {checklist.length > 0 && (
        <p className="mt-2 text-[11px] text-zinc-600">
          Tap to cycle: pending → taken → skipped
        </p>
      )}
    </section>
  );
}
