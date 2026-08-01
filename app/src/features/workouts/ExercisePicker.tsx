import { useState } from "react";
import type { Exercise } from "../../types";
import ExerciseBrowser from "../library/ExerciseBrowser";

interface Props {
  onAdd: (exercise: Exercise) => void;
  onClose: () => void;
}

/** Full-screen overlay for adding exercises to a routine. Stays open so you can
 *  add several in a row; shows a brief confirmation on each add. */
export default function ExercisePicker({ onAdd, onClose }: Props) {
  const [addedCount, setAddedCount] = useState(0);
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const handlePick = (ex: Exercise) => {
    onAdd(ex);
    setAddedCount((c) => c + 1);
    setJustAdded(ex.name);
    window.setTimeout(() => setJustAdded((n) => (n === ex.name ? null : n)), 1400);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-zinc-950">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-medium text-zinc-400 hover:text-white"
        >
          ← Back
        </button>
        <h2 className="text-sm font-semibold text-white">Add exercises</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-black hover:bg-emerald-400"
        >
          Done{addedCount > 0 ? ` (${addedCount})` : ""}
        </button>
      </div>

      {/* Browser in pick mode */}
      <div className="flex-1 overflow-y-auto px-4">
        <ExerciseBrowser onPick={handlePick} />
      </div>

      {/* Toast */}
      {justAdded && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-black shadow-lg">
          ✓ Added {justAdded}
        </div>
      )}
    </div>
  );
}
