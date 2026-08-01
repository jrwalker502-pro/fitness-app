import { useState } from "react";
import type { Exercise } from "../../types";
import type { LoadType, RoutineExercise } from "../../store/types";
import { useStore } from "../../store/StoreContext";
import { mediaUrl } from "../../lib/data";
import {
  BAND_LEVELS,
  LOAD_TYPE_LABELS,
  inferLoadType,
  uid,
} from "../../lib/format";
import ExercisePicker from "./ExercisePicker";

const LOAD_TYPES: LoadType[] = [
  "weight",
  "dumbbell",
  "kettlebell",
  "band",
  "bodyweight",
];

interface Props {
  routineId: string;
  onBack: () => void;
  onStart: (routineId: string) => void;
}

export default function RoutineEditor({ routineId, onBack, onStart }: Props) {
  const store = useStore();
  const routine = store.routines.find((r) => r.id === routineId);
  const [picking, setPicking] = useState(false);

  if (!routine) {
    return (
      <div className="p-6 text-center text-zinc-500">
        Routine not found.{" "}
        <button onClick={onBack} className="text-emerald-400">
          Go back
        </button>
      </div>
    );
  }

  const handleAdd = (ex: Exercise) => {
    const re: RoutineExercise = {
      id: uid(),
      exerciseId: ex.id,
      name: ex.name,
      image: ex.image,
      gifUrl: ex.gif_url,
      equipment: ex.equipment,
      target: ex.target,
      sets: 3,
      reps: 10,
      loadType: inferLoadType(ex.equipment),
      restSeconds: 60,
    };
    store.addExerciseToRoutine(routineId, re);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-4">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 text-sm font-medium text-zinc-400 hover:text-white"
        >
          ← Back
        </button>
        <input
          value={routine.name}
          onChange={(e) => store.renameRoutine(routine.id, e.target.value)}
          className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 text-lg font-bold text-white outline-none focus:bg-zinc-900"
        />
      </div>

      {/* Exercises */}
      {routine.exercises.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 py-12 text-center text-zinc-500">
          No exercises yet.
          <br />
          Tap <span className="font-semibold text-emerald-400">Add exercise</span> to build this routine.
        </div>
      ) : (
        <ul className="space-y-3">
          {routine.exercises.map((ex, i) => (
            <li
              key={ex.id}
              className="rounded-2xl bg-zinc-900 p-3 ring-1 ring-white/10"
            >
              <div className="flex gap-3">
                <img
                  src={mediaUrl(ex.image)}
                  alt={ex.name}
                  loading="lazy"
                  className="h-14 w-14 shrink-0 rounded-lg bg-zinc-800 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold capitalize text-zinc-100">
                    {ex.name}
                  </h3>
                  <p className="text-xs capitalize text-zinc-500">
                    {ex.target} · {ex.equipment}
                  </p>
                </div>
                {/* Reorder + remove */}
                <div className="flex shrink-0 items-center gap-1">
                  <IconBtn
                    label="Move up"
                    disabled={i === 0}
                    onClick={() => store.moveRoutineExercise(routine.id, ex.id, -1)}
                  >
                    ↑
                  </IconBtn>
                  <IconBtn
                    label="Move down"
                    disabled={i === routine.exercises.length - 1}
                    onClick={() => store.moveRoutineExercise(routine.id, ex.id, 1)}
                  >
                    ↓
                  </IconBtn>
                  <IconBtn
                    label="Remove"
                    onClick={() => store.removeRoutineExercise(routine.id, ex.id)}
                  >
                    ✕
                  </IconBtn>
                </div>
              </div>

              {/* Prescription controls */}
              <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-white/5 pt-3">
                <Num
                  label="Sets"
                  value={ex.sets}
                  min={1}
                  onChange={(v) =>
                    // Sets/reps must stay real numbers: clearing the field would
                    // otherwise store undefined → an exercise with 0 loggable sets.
                    store.updateRoutineExercise(routine.id, ex.id, {
                      sets: clampCount(v, ex.sets),
                    })
                  }
                />
                <Num
                  label="Reps"
                  value={ex.reps}
                  min={1}
                  onChange={(v) =>
                    store.updateRoutineExercise(routine.id, ex.id, {
                      reps: clampCount(v, ex.reps),
                    })
                  }
                />

                {/* Load type */}
                <Field label="Load">
                  <select
                    value={ex.loadType}
                    onChange={(e) =>
                      store.updateRoutineExercise(routine.id, ex.id, {
                        loadType: e.target.value as LoadType,
                      })
                    }
                    className="rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
                  >
                    {LOAD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {LOAD_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </Field>

                {/* Load value — depends on load type */}
                {ex.loadType === "band" ? (
                  <Field label="Level">
                    <select
                      value={ex.bandLevel ?? ""}
                      onChange={(e) =>
                        store.updateRoutineExercise(routine.id, ex.id, {
                          bandLevel: e.target.value || undefined,
                        })
                      }
                      className="rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
                    >
                      <option value="">—</option>
                      {BAND_LEVELS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : ex.loadType === "bodyweight" ? null : (
                  <Num
                    label="kg"
                    value={ex.loadKg}
                    min={0}
                    step={0.5}
                    placeholder="0"
                    onChange={(v) =>
                      store.updateRoutineExercise(routine.id, ex.id, { loadKg: v })
                    }
                  />
                )}

                <Num
                  label="Rest (s)"
                  value={ex.restSeconds}
                  min={0}
                  step={5}
                  placeholder="60"
                  onChange={(v) =>
                    store.updateRoutineExercise(routine.id, ex.id, {
                      restSeconds: v,
                    })
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Actions */}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="rounded-xl bg-zinc-800 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-zinc-700"
        >
          + Add exercise
        </button>
        <button
          type="button"
          disabled={routine.exercises.length === 0}
          onClick={() => onStart(routine.id)}
          className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ▶ Start workout
        </button>
      </div>

      {picking && (
        <ExercisePicker onAdd={handleAdd} onClose={() => setPicking(false)} />
      )}
    </div>
  );
}

/** Keep a count field a usable whole number ≥1 (empty/NaN keeps the previous value). */
function clampCount(v: number | undefined, prev: number): number {
  if (!Number.isFinite(v)) return prev;
  return Math.max(1, Math.min(999, Math.round(v as number)));
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      {children}
    </label>
  );
}

function Num({
  label,
  value,
  onChange,
  min,
  step,
  placeholder,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  step?: number;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ""}
        min={min}
        step={step ?? 1}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return onChange(undefined);
          const n = Number(raw);
          if (!Number.isNaN(n)) onChange(n);
        }}
        className="w-16 rounded-lg border border-white/10 bg-zinc-800 px-2 py-1.5 text-sm text-white outline-none focus:border-emerald-400/50"
      />
    </Field>
  );
}

function IconBtn({
  children,
  onClick,
  disabled,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-800 text-sm text-zinc-300 transition hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}
