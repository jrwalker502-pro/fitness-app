import { useEffect, useMemo, useState } from "react";
import type { Exercise } from "../../types";
import { loadExercises, facetCounts, titleCase } from "../../lib/data";
import ExerciseCard from "../../components/ExerciseCard";
import ExerciseModal from "../../components/ExerciseModal";

const PAGE = 48;

interface Props {
  /** When provided, the browser is in "pick" mode: tapping a card calls this
   *  instead of opening the animation lightbox (used by the routine editor). */
  onPick?: (exercise: Exercise) => void;
}

export default function ExerciseBrowser({ onPick }: Props) {
  const [all, setAll] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [bodyPart, setBodyPart] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [target, setTarget] = useState("all");
  const [visible, setVisible] = useState(PAGE);
  const [selected, setSelected] = useState<Exercise | null>(null);

  useEffect(() => {
    loadExercises()
      .then(setAll)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const bodyParts = useMemo(() => facetCounts(all, "body_part"), [all]);
  const equipmentList = useMemo(() => facetCounts(all, "equipment"), [all]);
  const targets = useMemo(() => facetCounts(all, "target"), [all]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((ex) => {
      if (bodyPart !== "all" && ex.body_part !== bodyPart) return false;
      if (equipment !== "all" && ex.equipment !== equipment) return false;
      if (target !== "all" && ex.target !== target) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, query, bodyPart, equipment, target]);

  useEffect(() => setVisible(PAGE), [query, bodyPart, equipment, target]);

  const hasFilters =
    query || bodyPart !== "all" || equipment !== "all" || target !== "all";
  const clearAll = () => {
    setQuery("");
    setBodyPart("all");
    setEquipment("all");
    setTarget("all");
  };

  const onCard = onPick ?? setSelected;

  return (
    <div>
      {/* Filter bar */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-white/10 bg-zinc-950/85 px-4 py-3 backdrop-blur-md">
        {onPick && (
          <p className="mb-2 text-center text-xs font-medium text-emerald-400">
            Tap an exercise to add it to your routine
          </p>
        )}
        <div className="relative">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-zinc-500"
          >
            <path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises…"
            className="w-full rounded-xl border border-white/10 bg-zinc-900 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-400/50 focus:ring-1 focus:ring-emerald-400/50"
          />
        </div>

        <div className="no-scrollbar -mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 pb-1">
          <Chip active={bodyPart === "all"} onClick={() => setBodyPart("all")} label="All" />
          {bodyParts.map((f) => (
            <Chip
              key={f.value}
              active={bodyPart === f.value}
              onClick={() => setBodyPart(f.value)}
              label={titleCase(f.value)}
            />
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Select value={equipment} onChange={setEquipment} allLabel="All equipment" options={equipmentList} />
          <Select value={target} onChange={setTarget} allLabel="All muscles" options={targets} />
          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="py-5">
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            Couldn't load exercises: {error}
          </div>
        )}
        {!error && loading && (
          <div className="py-16 text-center text-zinc-500">Loading exercises…</div>
        )}
        {!error && !loading && (
          <>
            <p className="mb-4 text-sm text-zinc-500">
              {filtered.length.toLocaleString()}{" "}
              {filtered.length === 1 ? "exercise" : "exercises"}
              {hasFilters ? " found" : ""}
            </p>
            {filtered.length === 0 ? (
              <div className="py-16 text-center text-zinc-500">
                No exercises match those filters.
                <br />
                <button onClick={clearAll} className="mt-2 text-emerald-400 hover:text-emerald-300">
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {filtered.slice(0, visible).map((ex) => (
                    <ExerciseCard key={ex.id} exercise={ex} onOpen={onCard} />
                  ))}
                </div>
                {visible < filtered.length && (
                  <div className="mt-8 text-center">
                    <button
                      type="button"
                      onClick={() => setVisible((v) => v + PAGE)}
                      className="rounded-xl bg-zinc-800 px-6 py-2.5 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-zinc-700"
                    >
                      Load more ({filtered.length - visible} left)
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Animation lightbox — browse mode only */}
      {!onPick && (
        <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
        active
          ? "bg-emerald-500 text-black"
          : "bg-zinc-900 text-zinc-400 ring-1 ring-white/10 hover:text-white"
      }`}
    >
      {label}
    </button>
  );
}

function Select({
  value,
  onChange,
  allLabel,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  allLabel: string;
  options: { value: string; count: number }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400/50"
    >
      <option value="all">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {titleCase(o.value)} ({o.count})
        </option>
      ))}
    </select>
  );
}
