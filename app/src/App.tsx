import { useState } from "react";
import ExerciseBrowser from "./features/library/ExerciseBrowser";
import WorkoutsView from "./features/workouts/WorkoutsView";
import TrackView from "./features/track/TrackView";
import HistoryView from "./features/history/HistoryView";

type Tab = "library" | "workouts" | "track" | "history";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "library", label: "Library", icon: "🏋" },
  { id: "workouts", label: "Workouts", icon: "📋" },
  { id: "track", label: "Track", icon: "🍎" },
  { id: "history", label: "History", icon: "📊" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("library");

  return (
    <div className="min-h-full pb-16">
      {tab === "library" && (
        <div className="mx-auto max-w-6xl px-4">
          <ExerciseBrowser />
        </div>
      )}
      {tab === "workouts" && <WorkoutsView />}
      {tab === "track" && <TrackView />}
      {tab === "history" && <HistoryView />}

      {/* Bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                tab === t.id ? "text-emerald-400" : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <span className="text-lg leading-none">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
