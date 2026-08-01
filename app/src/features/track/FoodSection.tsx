import { useMemo, useState } from "react";
import type { Meal } from "../../store/types";
import { useStore } from "../../store/StoreContext";
import { isOnDate, todayKey } from "../../lib/nutrition";
import AddFoodSheet from "./AddFoodSheet";

const MEALS: { id: Meal; label: string; icon: string }[] = [
  { id: "breakfast", label: "Breakfast", icon: "🌅" },
  { id: "lunch", label: "Lunch", icon: "🥪" },
  { id: "dinner", label: "Dinner", icon: "🍽" },
  { id: "snack", label: "Snacks", icon: "🍎" },
];

export default function FoodSection() {
  const store = useStore();
  const [addingTo, setAddingTo] = useState<Meal | null>(null);

  const today = todayKey();
  const todayLogs = useMemo(
    () => store.foodLogs.filter((l) => isOnDate(l.loggedAt, today)),
    [store.foodLogs, today],
  );

  const totals = todayLogs.reduce(
    (acc, l) => ({
      kcal: acc.kcal + l.kcal,
      protein: acc.protein + l.protein,
      carbs: acc.carbs + l.carbs,
      fat: acc.fat + l.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-400">🍽 Food</h3>
        <div className="flex gap-3 text-xs text-zinc-500">
          <span>
            <b className="text-white">{Math.round(totals.kcal)}</b> kcal
          </span>
          <span>
            P <b className="text-zinc-300">{Math.round(totals.protein)}g</b>
          </span>
          <span>
            C <b className="text-zinc-300">{Math.round(totals.carbs)}g</b>
          </span>
          <span>
            F <b className="text-zinc-300">{Math.round(totals.fat)}g</b>
          </span>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        {MEALS.map((meal) => {
          const entries = todayLogs.filter((l) => l.meal === meal.id);
          const mealKcal = Math.round(entries.reduce((n, l) => n + l.kcal, 0));
          return (
            <div key={meal.id} className="rounded-xl bg-zinc-800/40 p-3 ring-1 ring-white/5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-200">
                  {meal.icon} {meal.label}
                  {mealKcal > 0 && (
                    <span className="ml-2 text-xs font-normal text-zinc-500">{mealKcal} kcal</span>
                  )}
                </h4>
                <button
                  type="button"
                  onClick={() => setAddingTo(meal.id)}
                  className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  + Add
                </button>
              </div>
              {entries.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {entries.map((l) => (
                    <li
                      key={l.id}
                      className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm hover:bg-zinc-800/60"
                    >
                      <span className="min-w-0 truncate text-zinc-300">
                        {l.name}
                        <span className="ml-1.5 text-xs text-zinc-600">{l.grams} g</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="text-xs text-zinc-500">{Math.round(l.kcal)} kcal</span>
                        <button
                          type="button"
                          aria-label={`Remove ${l.name}`}
                          onClick={() => store.deleteFoodLog(l.id)}
                          className="text-zinc-700 transition hover:text-red-300"
                        >
                          ✕
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {addingTo && <AddFoodSheet meal={addingTo} onClose={() => setAddingTo(null)} />}
    </section>
  );
}
