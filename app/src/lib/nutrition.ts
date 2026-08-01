import type { FoodItem } from "../store/types";
import { uid } from "./format";

// Open Food Facts — free, no key (verified 2026-07-14):
//  - barcode: /api/v3/product/{code}.json — CORS-enabled, called DIRECT from the browser.
//  - name search: /cgi/search.pl — OFF's edge 503s generic-browser User-Agents
//    (browser UA → 503, app UA → 200; browsers can't override UA), so search
//    goes through the dev-server proxy at /api/off/* which adds a proper UA.
//    Rate-limited ~10 req/min → debounce + graceful busy handling.
const OFF = "https://world.openfoodfacts.org";
const OFF_PROXY = "/api/off";

// On the Android app the WebView's User-Agent is overridden to our app UA
// (capacitor.config.ts), so OFF search works DIRECT — the proxy only exists
// for the browser/PC build. Detect native without importing Capacitor
// eagerly: the runtime injects window.Capacitor.
declare global {
  interface Window {
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}
const isNative = (): boolean =>
  typeof window !== "undefined" &&
  window.Capacitor?.isNativePlatform?.() === true;

/** Raw OFF nutriments we care about (per 100 g). */
interface OffNutriments {
  "energy-kcal_100g"?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  fat_100g?: number;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  nutriments?: OffNutriments;
  serving_size?: string;
  serving_quantity?: number | string;
}

export class OffBusyError extends Error {
  constructor() {
    super("Open Food Facts is busy — wait a few seconds and try again.");
    this.name = "OffBusyError";
  }
}

function toFoodItem(p: OffProduct): FoodItem | null {
  const name = p.product_name?.trim();
  if (!name) return null;
  const n = p.nutriments ?? {};
  const servingG =
    typeof p.serving_quantity === "string"
      ? Number(p.serving_quantity) || undefined
      : p.serving_quantity ?? undefined;
  return {
    id: uid(),
    source: "off",
    barcode: p.code || undefined,
    name,
    brand: p.brands?.split(",")[0]?.trim() || undefined,
    kcal100: num(n["energy-kcal_100g"]),
    protein100: num(n.proteins_100g),
    carbs100: num(n.carbohydrates_100g),
    fat100: num(n.fat_100g),
    servingG,
    servingDesc: p.serving_size || undefined,
  };
}

function num(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : undefined;
}

/** Search foods by name. Throws OffBusyError on rate-limit (503/429). */
export async function searchFoods(query: string): Promise<FoodItem[]> {
  const base = isNative() ? OFF : OFF_PROXY;
  const url =
    `${base}/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=15` +
    `&fields=code,product_name,brands,nutriments,serving_size,serving_quantity`;
  const res = await fetch(url);
  if (res.status === 503 || res.status === 429) throw new OffBusyError();
  if (!res.ok) throw new Error(`Food search failed (HTTP ${res.status})`);
  const json = (await res.json()) as { products?: OffProduct[] };
  return (json.products ?? [])
    .map(toFoodItem)
    .filter((f): f is FoodItem => f !== null && f.kcal100 != null);
}

/** Look up a single product by barcode digits. Returns null when not found. */
export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const clean = code.replace(/\D/g, "");
  if (!clean) return null;
  const res = await fetch(`${OFF}/api/v3/product/${clean}.json`);
  if (res.status === 404) return null;
  if (res.status === 503 || res.status === 429) throw new OffBusyError();
  if (!res.ok) throw new Error(`Barcode lookup failed (HTTP ${res.status})`);
  const json = (await res.json()) as { status?: string; product?: OffProduct };
  if (!json.product || json.status === "failure") return null;
  return toFoodItem(json.product);
}

/** Macros for a given weight of a food (per-100g basis), rounded for logging. */
export function macrosFor(food: FoodItem, grams: number) {
  const f = (per100: number | undefined) =>
    per100 != null ? Math.round(((per100 * grams) / 100) * 10) / 10 : 0;
  return {
    kcal: Math.round(((food.kcal100 ?? 0) * grams) / 100),
    protein: f(food.protein100),
    carbs: f(food.carbs100),
    fat: f(food.fat100),
  };
}

/** Local calendar-date key, e.g. '2026-07-14'. */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** True when an epoch-ms timestamp falls on the given local date key. */
export function isOnDate(epochMs: number, dateKey: string): boolean {
  return todayKey(new Date(epochMs)) === dateKey;
}
