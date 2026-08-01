import type { LoadType } from "../store/types";

/** Infer a sensible default load type from the dataset's equipment string. */
export function inferLoadType(equipment: string): LoadType {
  const e = equipment.toLowerCase();
  if (e.includes("dumbbell")) return "dumbbell";
  if (e.includes("kettlebell")) return "kettlebell";
  if (e.includes("band")) return "band";
  if (e.includes("body weight") || e.includes("bodyweight")) return "bodyweight";
  return "weight";
}

export const LOAD_TYPE_LABELS: Record<LoadType, string> = {
  weight: "Weight",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  band: "Band",
  bodyweight: "Bodyweight",
};

export const BAND_LEVELS = ["Light", "Medium", "Heavy", "X-Heavy"];

/** Short readable date, e.g. "Mon, Jul 13". */
export function formatDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "1h 05m" / "12m 30s" / "45s" from a seconds count. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
}

/** "mm:ss" for a live timer. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Compact load summary for a routine exercise, e.g. "3×10 · 20kg dumbbell". */
export function loadSummary(opts: {
  sets: number;
  reps: number;
  loadType: LoadType;
  loadKg?: number;
  bandLevel?: string;
}): string {
  const base = `${opts.sets}×${opts.reps}`;
  if (opts.loadType === "bodyweight") return `${base} · bodyweight`;
  if (opts.loadType === "band")
    return `${base}${opts.bandLevel ? ` · ${opts.bandLevel} band` : " · band"}`;
  if (opts.loadKg != null)
    return `${base} · ${opts.loadKg}kg ${LOAD_TYPE_LABELS[opts.loadType].toLowerCase()}`;
  return base;
}

/** Create a unique id (crypto.randomUUID is available on localhost/secure origins). */
export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}
