import { useState } from "react";
import { useStore } from "../../store/StoreContext";
import { formatDate } from "../../lib/format";
import RoutineEditor from "./RoutineEditor";
import SessionView from "./SessionView";

type Mode =
  | { view: "list" }
  | { view: "edit"; routineId: string }
  | { view: "session"; routineId: string };

export default function WorkoutsView() {
  const store = useStore();
  const [mode, setMode] = useState<Mode>({ view: "list" });

  if (mode.view === "edit") {
    return (
      <RoutineEditor
        routineId={mode.routineId}
        onBack={() => setMode({ view: "list" })}
        onStart={(id) => setMode({ view: "session", routineId: id })}
      />
    );
  }

  if (mode.view === "session") {
    return (
      <SessionView
        routineId={mode.routineId}
        onFinish={() => setMode({ view: "list" })}
        onExit={() => setMode({ view: "list" })}
      />
    );
  }

  // list view
  const createAndEdit = () => {
    const r = store.createRoutine("New routine");
    setMode({ view: "edit", routineId: r.id });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Workouts</h2>
        <button
          type="button"
          onClick={createAndEdit}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-emerald-400"
        >
          + New routine
        </button>
      </div>

      {store.routines.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 py-16 text-center text-zinc-500">
          No routines yet.
          <br />
          Create one, then add exercises from the library.
          <div className="mt-4">
            <button
              type="button"
              onClick={createAndEdit}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-black hover:bg-emerald-400"
            >
              + New routine
            </button>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          {store.routines.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-3 rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10"
            >
              <button
                type="button"
                onClick={() => setMode({ view: "edit", routineId: r.id })}
                className="min-w-0 flex-1 text-left"
              >
                <h3 className="truncate font-semibold text-zinc-100">{r.name}</h3>
                <p className="text-xs text-zinc-500">
                  {r.exercises.length} exercise{r.exercises.length === 1 ? "" : "s"} ·{" "}
                  {formatDate(r.createdAt)}
                </p>
              </button>
              <button
                type="button"
                disabled={r.exercises.length === 0}
                onClick={() => setMode({ view: "session", routineId: r.id })}
                className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ▶ Start
              </button>
              <button
                type="button"
                aria-label="Delete routine"
                onClick={() => {
                  if (window.confirm(`Delete "${r.name}"?`)) store.deleteRoutine(r.id);
                }}
                className="shrink-0 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-sm text-zinc-400 transition hover:bg-red-500/20 hover:text-red-300"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
