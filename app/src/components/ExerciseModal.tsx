import { useEffect } from "react";
import type { Exercise } from "../types";
import { mediaUrl, titleCase } from "../lib/data";

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
}

/** Lightbox that loops the exercise animation with instructions + metadata. */
export default function ExerciseModal({ exercise, onClose }: Props) {
  // Close on Escape + lock background scroll while open.
  useEffect(() => {
    if (!exercise) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [exercise, onClose]);

  if (!exercise) return null;

  const steps = exercise.instruction_steps?.en ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-2xl overflow-hidden rounded-3xl bg-zinc-900 shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-zinc-300 transition hover:bg-black/70 hover:text-white"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
            <path d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.6 13.4 4.29 19.7 2.88 18.3 9.17 12 2.88 5.71 4.29 4.3 10.6 10.6l6.29-6.3z" />
          </svg>
        </button>

        <div className="grid gap-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* Animation */}
          <div className="flex items-center justify-center bg-zinc-950 p-4">
            <img
              src={mediaUrl(exercise.gif_url)}
              alt={`${exercise.name} animation`}
              className="w-full max-w-[280px] rounded-xl"
            />
          </div>

          {/* Details */}
          <div className="max-h-[70vh] overflow-y-auto p-5">
            <h2 className="text-xl font-bold capitalize text-white">
              {exercise.name}
            </h2>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="emerald" label={`🎯 ${titleCase(exercise.target)}`} />
              <Badge tone="zinc" label={`🏋 ${titleCase(exercise.equipment)}`} />
              <Badge tone="zinc" label={`📍 ${titleCase(exercise.body_part)}`} />
            </div>

            {exercise.secondary_muscles?.length > 0 && (
              <p className="mt-3 text-sm text-zinc-400">
                <span className="text-zinc-500">Also works:</span>{" "}
                {exercise.secondary_muscles.map(titleCase).join(", ")}
              </p>
            )}

            {steps.length > 0 && (
              <ol className="mt-4 space-y-2.5">
                {steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-300">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            )}

            <p className="mt-5 border-t border-white/10 pt-3 text-[11px] text-zinc-600">
              {exercise.attribution}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({ tone, label }: { tone: "emerald" | "zinc"; label: string }) {
  const cls =
    tone === "emerald"
      ? "bg-emerald-500/15 text-emerald-300"
      : "bg-zinc-800 text-zinc-300";
  return (
    <span className={`rounded-lg px-2 py-1 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}
