import { useEffect, useMemo, useRef, useState } from "react";
import type { SetLog, WorkoutLog } from "../../store/types";
import { useStore } from "../../store/StoreContext";
import { mediaUrl } from "../../lib/data";
import { BAND_LEVELS, formatClock, formatDuration, uid } from "../../lib/format";
import NowPlayingBar from "./NowPlayingBar";

interface SessionExercise {
  exerciseId: string;
  name: string;
  image: string;
  loadType: string;
  restSeconds: number;
  sets: SetLog[];
}

interface Props {
  routineId: string;
  onFinish: () => void;
  onExit: () => void;
}

export default function SessionView({ routineId, onFinish, onExit }: Props) {
  const store = useStore();
  const routine = store.routines.find((r) => r.id === routineId);

  const startRef = useRef<number>(Date.now());
  const [now, setNow] = useState<number>(Date.now());
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);

  // Build initial session state from the routine's prescription (once).
  const [session, setSession] = useState<SessionExercise[]>(() =>
    (routine?.exercises ?? []).map((ex) => ({
      exerciseId: ex.exerciseId,
      name: ex.name,
      image: ex.image,
      loadType: ex.loadType,
      restSeconds: ex.restSeconds ?? 60,
      sets: Array.from({ length: ex.sets }, (_, i) => ({
        setNumber: i + 1,
        reps: ex.reps,
        loadKg: ex.loadKg,
        bandLevel: ex.bandLevel,
        completed: false,
      })),
    })),
  );

  // One master 1s tick drives the elapsed clock and the rest countdown.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsedSec = Math.floor((now - startRef.current) / 1000);
  const restLeft = restEndsAt ? Math.max(0, Math.round((restEndsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (restEndsAt && now >= restEndsAt) setRestEndsAt(null);
  }, [now, restEndsAt]);

  const volume = useMemo(() => {
    let v = 0;
    for (const ex of session) {
      for (const s of ex.sets) {
        // Number.isFinite (not != null) — an emptied/garbled field yields NaN,
        // and NaN would poison the whole volume total.
        if (s.completed && Number.isFinite(s.reps) && Number.isFinite(s.loadKg)) {
          v += (s.reps as number) * (s.loadKg as number);
        }
      }
    }
    return v;
  }, [session]);

  const completedSets = useMemo(
    () => session.reduce((n, ex) => n + ex.sets.filter((s) => s.completed).length, 0),
    [session],
  );
  const totalSets = useMemo(
    () => session.reduce((n, ex) => n + ex.sets.length, 0),
    [session],
  );

  if (!routine) {
    return (
      <div className="p-6 text-center text-zinc-500">
        Routine not found.{" "}
        <button onClick={onExit} className="text-emerald-400">
          Exit
        </button>
      </div>
    );
  }

  const patchSet = (exIdx: number, setIdx: number, patch: Partial<SetLog>) => {
    setSession((prev) =>
      prev.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)),
            }
          : ex,
      ),
    );
  };

  const toggleSet = (exIdx: number, setIdx: number) => {
    const ex = session[exIdx];
    const wasCompleted = ex.sets[setIdx].completed;
    patchSet(exIdx, setIdx, { completed: !wasCompleted });
    // Start the rest timer when completing a set (not when un-checking).
    if (!wasCompleted && ex.restSeconds > 0) {
      setRestEndsAt(Date.now() + ex.restSeconds * 1000);
    }
  };

  const finish = () => {
    const log: WorkoutLog = {
      id: uid(),
      routineId: routine.id,
      routineName: routine.name,
      performedAt: startRef.current,
      durationSeconds: elapsedSec,
      totalVolumeKg: Math.round(volume),
      exercises: session.map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        loadType: ex.loadType as WorkoutLog["exercises"][number]["loadType"],
        sets: ex.sets,
      })),
    };
    store.addLog(log);
    onFinish();
  };

  const exit = () => {
    if (completedSets === 0 || window.confirm("Discard this workout? Nothing will be saved.")) {
      onExit();
    }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-zinc-950 pb-28">
      {/* Sticky header */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-zinc-950/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <button type="button" onClick={exit} className="text-sm font-medium text-zinc-400 hover:text-white">
            ✕ Exit
          </button>
          <div className="text-center">
            <p className="truncate text-sm font-semibold text-white">{routine.name}</p>
            <p className="text-xs text-zinc-500">
              {completedSets}/{totalSets} sets · {formatDuration(elapsedSec)}
            </p>
          </div>
          <div className="font-mono text-lg font-bold tabular-nums text-emerald-400">
            {formatClock(elapsedSec)}
          </div>
        </div>
        {/* Music remote (Android only; renders nothing on web) */}
        <div className="mx-auto mt-2 max-w-3xl">
          <NowPlayingBar />
        </div>
      </div>

      {/* Rest timer banner */}
      {restLeft > 0 && (
        <div className="sticky top-[61px] z-10 border-b border-emerald-500/20 bg-emerald-500/10 px-4 py-2 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between">
            <span className="text-sm font-medium text-emerald-300">
              Rest: <span className="font-mono tabular-nums">{formatClock(restLeft)}</span>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRestEndsAt((t) => (t ? t + 15000 : Date.now() + 15000))}
                className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestEndsAt(null)}
                className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercises */}
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-4">
        {session.map((ex, exIdx) => (
          <div key={ex.exerciseId + exIdx} className="rounded-2xl bg-zinc-900 ring-1 ring-white/10">
            <div className="flex items-center gap-3 border-b border-white/5 p-3">
              <img
                src={mediaUrl(ex.image)}
                alt={ex.name}
                loading="lazy"
                className="h-12 w-12 rounded-lg bg-zinc-800 object-cover"
              />
              <h3 className="text-sm font-semibold capitalize text-zinc-100">{ex.name}</h3>
            </div>
            <div className="divide-y divide-white/5">
              {/* header row */}
              <div className="grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-600">
                <span>Set</span>
                <span>Reps</span>
                <span>{ex.loadType === "band" ? "Band" : ex.loadType === "bodyweight" ? "" : "kg"}</span>
                <span className="pr-1 text-right">Done</span>
              </div>
              {ex.sets.map((s, setIdx) => (
                <div
                  key={setIdx}
                  className={`grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2 px-3 py-2 ${
                    s.completed ? "bg-emerald-500/5" : ""
                  }`}
                >
                  <span className="text-sm font-semibold text-zinc-400">{s.setNumber}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={s.reps ?? ""}
                    min={0}
                    onChange={(e) =>
                      patchSet(exIdx, setIdx, {
                        reps: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
                  />
                  {ex.loadType === "bodyweight" ? (
                    <span className="text-sm text-zinc-600">—</span>
                  ) : ex.loadType === "band" ? (
                    <select
                      value={s.bandLevel ?? ""}
                      onChange={(e) =>
                        patchSet(exIdx, setIdx, { bandLevel: e.target.value || undefined })
                      }
                      className="w-full rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
                    >
                      <option value="">—</option>
                      {BAND_LEVELS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      inputMode="decimal"
                      value={s.loadKg ?? ""}
                      min={0}
                      step={0.5}
                      onChange={(e) =>
                        patchSet(exIdx, setIdx, {
                          loadKg: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
                    />
                  )}
                  <button
                    type="button"
                    aria-label={s.completed ? "Mark set incomplete" : "Mark set complete"}
                    onClick={() => toggleSet(exIdx, setIdx)}
                    className={`flex h-8 w-8 items-center justify-center justify-self-end rounded-lg text-sm font-bold transition ${
                      s.completed
                        ? "bg-emerald-500 text-black"
                        : "bg-zinc-800 text-zinc-500 ring-1 ring-white/10 hover:text-white"
                    }`}
                  >
                    ✓
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Finish bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-zinc-950/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="text-sm text-zinc-400">
            Volume:{" "}
            <span className="font-semibold text-white">{Math.round(volume).toLocaleString()} kg</span>
          </div>
          <button
            type="button"
            onClick={finish}
            className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400"
          >
            Finish workout
          </button>
        </div>
      </div>
    </div>
  );
}
