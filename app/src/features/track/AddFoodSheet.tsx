import { useEffect, useRef, useState } from "react";
import type { FoodItem, Meal } from "../../store/types";
import { useStore } from "../../store/StoreContext";
import {
  OffBusyError,
  lookupBarcode,
  macrosFor,
  searchFoods,
} from "../../lib/nutrition";
import { uid } from "../../lib/format";

type SourceTab = "search" | "barcode" | "custom" | "recent";

interface Props {
  meal: Meal;
  onClose: () => void;
}

export default function AddFoodSheet({ meal, onClose }: Props) {
  const store = useStore();
  const [tab, setTab] = useState<SourceTab>(store.foods.length ? "recent" : "search");

  // shared "portion + log" state
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState("100");

  // search state
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const debounceRef = useRef<number | undefined>(undefined);
  const searchTokenRef = useRef<string>("");

  // barcode state
  const [barcode, setBarcode] = useState("");
  const [looking, setLooking] = useState(false);

  // custom state
  const [cName, setCName] = useState("");
  const [cKcal, setCKcal] = useState("");
  const [cProtein, setCProtein] = useState("");
  const [cCarbs, setCCarbs] = useState("");
  const [cFat, setCFat] = useState("");

  // Debounced OFF search (rate limit ~10/min → 700 ms + min 3 chars)
  useEffect(() => {
    window.clearTimeout(debounceRef.current);
    if (tab !== "search" || query.trim().length < 3) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    setNotice(null);
    const q = query.trim();
    searchTokenRef.current = q; // only the newest query may write results
    debounceRef.current = window.setTimeout(async () => {
      try {
        const found = await searchFoods(q);
        if (searchTokenRef.current !== q) return; // stale response — user typed on
        setResults(found);
        if (found.length === 0) setNotice("No matches — try the Custom tab.");
      } catch (e) {
        if (searchTokenRef.current !== q) return;
        setResults([]);
        setNotice(
          e instanceof OffBusyError
            ? "Food database is busy — wait a few seconds and type again."
            : "Search failed — check your connection or use Custom.",
        );
      } finally {
        if (searchTokenRef.current === q) setSearching(false);
      }
    }, 700);
    return () => window.clearTimeout(debounceRef.current);
  }, [query, tab]);

  const pick = (food: FoodItem) => {
    setPicked(food);
    setGrams(String(food.servingG ?? 100));
  };

  const runBarcode = async () => {
    if (!barcode.trim()) return;
    setLooking(true);
    setNotice(null);
    try {
      const found = await lookupBarcode(barcode);
      if (found) pick(found);
      else setNotice("Barcode not found in Open Food Facts — try Custom.");
    } catch (e) {
      setNotice(
        e instanceof OffBusyError
          ? "Food database is busy — try again in a few seconds."
          : "Lookup failed — check your connection.",
      );
    } finally {
      setLooking(false);
    }
  };

  const pickCustom = () => {
    const kcal = Number(cKcal);
    if (!cName.trim() || !Number.isFinite(kcal)) return;
    pick({
      id: uid(),
      source: "custom",
      name: cName.trim(),
      kcal100: kcal,
      protein100: Number(cProtein) || 0,
      carbs100: Number(cCarbs) || 0,
      fat100: Number(cFat) || 0,
    });
  };

  const logIt = () => {
    if (!picked) return;
    const g = Number(grams);
    if (!Number.isFinite(g) || g <= 0) return;
    const m = macrosFor(picked, g);
    store.saveFood(picked);
    store.addFoodLog({
      id: uid(),
      foodId: picked.id,
      name: picked.name,
      brand: picked.brand,
      meal,
      grams: g,
      ...m,
      loggedAt: Date.now(),
    });
    onClose();
  };

  const previewMacros = picked ? macrosFor(picked, Number(grams) || 0) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-zinc-900 shadow-2xl ring-1 ring-white/10 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h3 className="text-sm font-bold capitalize text-white">Add food · {meal}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-zinc-500 hover:text-white"
          >
            ✕
          </button>
        </div>

        {picked ? (
          /* ===== Portion step ===== */
          <div className="p-4">
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="mb-3 text-xs text-zinc-500 hover:text-zinc-300"
            >
              ← Choose different food
            </button>
            <h4 className="font-semibold text-white">
              {picked.name}
              {picked.brand && <span className="ml-2 text-sm font-normal text-zinc-500">{picked.brand}</span>}
            </h4>
            {picked.servingDesc && (
              <p className="mt-0.5 text-xs text-zinc-500">Serving: {picked.servingDesc}</p>
            )}
            <div className="mt-4 flex items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                  Amount (g)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value)}
                  min={1}
                  className="w-28 rounded-xl border border-white/10 bg-zinc-800 px-3 py-2 text-lg font-semibold text-white outline-none focus:border-emerald-400/50"
                  autoFocus
                />
              </label>
              {picked.servingG && (
                <button
                  type="button"
                  onClick={() => setGrams(String(picked.servingG))}
                  className="rounded-lg bg-zinc-800 px-3 py-2 text-xs text-zinc-300 ring-1 ring-white/10"
                >
                  1 serving ({picked.servingG} g)
                </button>
              )}
            </div>
            {previewMacros && (
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                <MacroTile label="kcal" value={previewMacros.kcal} accent />
                <MacroTile label="Protein" value={previewMacros.protein} suffix="g" />
                <MacroTile label="Carbs" value={previewMacros.carbs} suffix="g" />
                <MacroTile label="Fat" value={previewMacros.fat} suffix="g" />
              </div>
            )}
            <button
              type="button"
              onClick={logIt}
              className="mt-5 w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-black transition hover:bg-emerald-400"
            >
              Log to {meal}
            </button>
          </div>
        ) : (
          /* ===== Source step ===== */
          <>
            <div className="flex gap-1 px-4 pt-3">
              {(
                [
                  ["recent", "Recent"],
                  ["search", "Search"],
                  ["barcode", "Barcode"],
                  ["custom", "Custom"],
                ] as [SourceTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setNotice(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    tab === id
                      ? "bg-emerald-500 text-black"
                      : "bg-zinc-800 text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-48 flex-1 overflow-y-auto p-4">
              {notice && (
                <p className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                  {notice}
                </p>
              )}

              {tab === "recent" && (
                <ul className="space-y-1.5">
                  {store.foods.length === 0 && (
                    <p className="text-sm text-zinc-600">
                      Foods you log will appear here for quick re-adding.
                    </p>
                  )}
                  {store.foods.map((f) => (
                    <FoodRow key={f.id} food={f} onPick={pick} />
                  ))}
                </ul>
              )}

              {tab === "search" && (
                <>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search foods (e.g. greek yogurt)…"
                    className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
                    autoFocus
                  />
                  <p className="mt-1.5 text-[11px] text-zinc-600">
                    Open Food Facts — free community database. Type at least 3 letters.
                  </p>
                  {searching && <p className="mt-3 text-sm text-zinc-500">Searching…</p>}
                  <ul className="mt-3 space-y-1.5">
                    {results.map((f) => (
                      <FoodRow key={f.id} food={f} onPick={pick} />
                    ))}
                  </ul>
                </>
              )}

              {tab === "barcode" && (
                <>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && runBarcode()}
                      placeholder="Type barcode digits…"
                      className="flex-1 rounded-xl border border-white/10 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={runBarcode}
                      disabled={looking || !barcode.trim()}
                      className="rounded-xl bg-emerald-500 px-4 text-sm font-bold text-black disabled:opacity-40"
                    >
                      {looking ? "…" : "Look up"}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-600">
                    Camera scanning arrives with the phone app — on PC, type the digits under the barcode.
                  </p>
                </>
              )}

              {tab === "custom" && (
                <div className="space-y-2">
                  <input
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Food name"
                    className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
                    autoFocus
                  />
                  <div className="grid grid-cols-4 gap-2">
                    <LabeledNum label="kcal/100g" value={cKcal} onChange={setCKcal} />
                    <LabeledNum label="Protein" value={cProtein} onChange={setCProtein} />
                    <LabeledNum label="Carbs" value={cCarbs} onChange={setCCarbs} />
                    <LabeledNum label="Fat" value={cFat} onChange={setCFat} />
                  </div>
                  <p className="text-[11px] text-zinc-600">
                    Values per 100 g — you'll pick the portion next.
                  </p>
                  <button
                    type="button"
                    onClick={pickCustom}
                    disabled={!cName.trim() || cKcal === ""}
                    className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black disabled:opacity-40"
                  >
                    Next: portion
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function FoodRow({ food, onPick }: { food: FoodItem; onPick: (f: FoodItem) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(food)}
        className="flex w-full items-center justify-between gap-3 rounded-xl bg-zinc-800/60 px-3 py-2.5 text-left ring-1 ring-white/5 transition hover:ring-emerald-400/40"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-zinc-100">{food.name}</span>
          <span className="text-[11px] text-zinc-500">
            {food.brand ? `${food.brand} · ` : ""}
            {food.kcal100 != null ? `${Math.round(food.kcal100)} kcal/100g` : "no kcal data"}
          </span>
        </span>
        <span className="shrink-0 text-emerald-400">＋</span>
      </button>
    </li>
  );
}

function MacroTile({
  label,
  value,
  suffix,
  accent,
}: {
  label: string;
  value: number;
  suffix?: string;
  accent?: boolean;
}) {
  return (
    <div className={`rounded-xl p-2 ${accent ? "bg-emerald-500/15" : "bg-zinc-800/60"}`}>
      <div className={`text-base font-bold ${accent ? "text-emerald-300" : "text-white"}`}>
        {value}
        {suffix && <span className="text-xs font-normal">{suffix}</span>}
      </div>
      <div className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</div>
    </div>
  );
}

function LabeledNum({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min={0}
        className="w-full rounded-lg border border-white/10 bg-zinc-800 px-2 py-2 text-sm text-white outline-none focus:border-emerald-400/50"
      />
    </label>
  );
}
