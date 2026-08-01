import type { Exercise } from "../types";

// Media (thumbnails + animation GIFs) are hotlinked from the public dataset repo
// via jsDelivr's GitHub CDN — nothing is re-hosted, so no media-license question
// is triggered. Verified live: images/*.jpg and videos/*.gif both return HTTP 200.
const CDN = "https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset/";

/** Build a full CDN URL from a relative dataset path like "videos/0001-abc.gif". */
export const mediaUrl = (relativePath: string): string => CDN + relativePath;

let cache: Exercise[] | null = null;

/** Load and cache the bundled exercise dataset (served from /public). */
export async function loadExercises(): Promise<Exercise[]> {
  if (cache) return cache;
  const res = await fetch(`${import.meta.env.BASE_URL}exercises.json`);
  if (!res.ok) {
    throw new Error(`Failed to load exercises.json (HTTP ${res.status})`);
  }
  cache = (await res.json()) as Exercise[];
  return cache;
}

/** Title-case a free-text label, e.g. "body weight" -> "Body Weight". */
export const titleCase = (s: string): string =>
  s.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Count occurrences of a field value across exercises, returned as a sorted
 * array of { value, count } — used to build filter dropdowns with live counts.
 */
export function facetCounts(
  exercises: Exercise[],
  field: keyof Exercise,
): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const ex of exercises) {
    const v = ex[field];
    if (typeof v === "string" && v) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}
