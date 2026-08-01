import type { Exercise } from "../types";
import { mediaUrl, titleCase } from "../lib/data";

interface Props {
  exercise: Exercise;
  onOpen: (exercise: Exercise) => void;
}

/** A single exercise tile. The thumbnail is clickable → opens the animation. */
export default function ExerciseCard({ exercise, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={() => onOpen(exercise)}
      className="group flex flex-col overflow-hidden rounded-2xl bg-zinc-900 text-left ring-1 ring-white/10 transition duration-200 hover:-translate-y-1 hover:ring-emerald-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
    >
      {/* Thumbnail with play affordance */}
      <div className="relative aspect-square overflow-hidden bg-zinc-800">
        <img
          src={mediaUrl(exercise.image)}
          alt={exercise.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition group-hover:opacity-100" />
        <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 shadow-lg transition group-hover:opacity-100">
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>

      {/* Meta */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 text-sm font-semibold capitalize leading-snug text-zinc-100">
          {exercise.name}
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
            {titleCase(exercise.target)}
          </span>
          <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-400">
            {titleCase(exercise.equipment)}
          </span>
        </div>
      </div>
    </button>
  );
}
