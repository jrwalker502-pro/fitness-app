import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../features/auth/AuthContext";
import type { StoreData } from "./types";

// ===== slice ⇄ table mapping (payload-jsonb pattern, see supabase/schema.sql) =====
const TABLES = [
  ["plans", "plans"],
  ["routines", "routines"],
  ["logs", "workout_logs"],
  ["waterLogs", "water_logs"],
  ["supplements", "supplements"],
  ["supplementLogs", "supplement_logs"],
  ["foods", "foods"],
  ["foodLogs", "food_logs"],
  ["healthDays", "health_days"],
] as const;

type ArraySlice = (typeof TABLES)[number][0];

interface Row {
  id: string;
  payload: unknown;
}

/** Flatten the store into per-table id→payload maps (incl. the settings row). */
function toTableMaps(data: StoreData): Record<string, Map<string, unknown>> {
  const maps: Record<string, Map<string, unknown>> = {};
  for (const [slice, table] of TABLES) {
    const m = new Map<string, unknown>();
    for (const item of data[slice as ArraySlice] as { id: string }[]) {
      m.set(item.id, item);
    }
    maps[table] = m;
  }
  maps["settings"] = new Map([["settings", { waterGoalMl: data.waterGoalMl }]]);
  return maps;
}

/** Rebuild a StoreData from fetched remote table maps. */
function fromTableMaps(remote: Record<string, Map<string, unknown>>): StoreData {
  const next: StoreData = {
    plans: [...(remote["plans"]?.values() ?? [])] as StoreData["plans"],
    routines: [...(remote["routines"]?.values() ?? [])] as StoreData["routines"],
    logs: [...(remote["workout_logs"]?.values() ?? [])] as StoreData["logs"],
    waterLogs: [...(remote["water_logs"]?.values() ?? [])] as StoreData["waterLogs"],
    supplements: [...(remote["supplements"]?.values() ?? [])] as StoreData["supplements"],
    supplementLogs: [...(remote["supplement_logs"]?.values() ?? [])] as StoreData["supplementLogs"],
    foods: [...(remote["foods"]?.values() ?? [])] as StoreData["foods"],
    foodLogs: [...(remote["food_logs"]?.values() ?? [])] as StoreData["foodLogs"],
    healthDays: [...(remote["health_days"]?.values() ?? [])] as StoreData["healthDays"],
    waterGoalMl:
      (remote["settings"]?.get("settings") as { waterGoalMl?: number } | undefined)
        ?.waterGoalMl ?? 2500,
  };
  // newest-first ordering the UI expects
  next.logs.sort((a, b) => b.performedAt - a.performedAt);
  next.waterLogs.sort((a, b) => b.loggedAt - a.loggedAt);
  next.foodLogs.sort((a, b) => b.loggedAt - a.loggedAt);
  return next;
}

const ALL_TABLES = [...TABLES.map(([, t]) => t), "settings"];

export type SyncStatus = "off" | "syncing" | "synced" | "error";

export interface CloudSync {
  status: SyncStatus;
  /** Push pending local changes, then pull the latest from the cloud. */
  syncNow: () => Promise<void>;
}

/**
 * Cloud sync hook — call from inside StoreProvider.
 * - First login with an empty cloud → local data migrates UP.
 * - App start with cloud data → cloud wins.
 * - Local changes push automatically ~1.2 s after each change.
 * - Coming back to the app (tab/window becomes visible) auto-pulls.
 * - syncNow() = manual push-then-pull.
 */
export function useCloudSync(
  data: StoreData,
  replaceAll: (d: StoreData) => void,
): CloudSync {
  const { session } = useAuth();
  const [status, setStatus] = useState<SyncStatus>("off");
  const initializedFor = useRef<string | null>(null);
  const lastSynced = useRef<Record<string, Map<string, unknown>> | null>(null);
  const pushTimer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  const lastAutoPull = useRef(0);
  const dataRef = useRef(data);
  dataRef.current = data;

  /** Diff local vs lastSynced and upsert/delete the difference. */
  const runPush = useCallback(async (userId: string) => {
    const prev = lastSynced.current;
    if (!supabase || !prev) return;
    const next = toTableMaps(dataRef.current);
    for (const [table, nextMap] of Object.entries(next)) {
      const prevMap = prev[table] ?? new Map();
      const upserts: { user_id: string; id: string; payload: unknown; updated_at: string }[] = [];
      const deletes: string[] = [];
      for (const [id, payload] of nextMap) {
        const old = prevMap.get(id);
        if (old === undefined || JSON.stringify(old) !== JSON.stringify(payload)) {
          upserts.push({
            user_id: userId,
            id,
            payload,
            updated_at: new Date().toISOString(),
          });
        }
      }
      for (const id of prevMap.keys()) {
        if (!nextMap.has(id)) deletes.push(id);
      }
      if (upserts.length) {
        const { error } = await supabase.from(table).upsert(upserts);
        if (error) throw error;
      }
      if (deletes.length) {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq("user_id", userId)
          .in("id", deletes);
        if (error) throw error;
      }
    }
    lastSynced.current = next;
  }, []);

  /** Fetch every table from the cloud. */
  const fetchRemote = useCallback(async () => {
    const remote: Record<string, Map<string, unknown>> = {};
    let count = 0;
    for (const table of ALL_TABLES) {
      const { data: rows, error } = await supabase!.from(table).select("id,payload");
      if (error) throw error;
      remote[table] = new Map((rows as Row[]).map((r) => [r.id, r.payload]));
      count += rows.length;
    }
    return { remote, count };
  }, []);

  /** Manual / focus sync: push pending changes, then pull and adopt the cloud. */
  const syncNow = useCallback(async () => {
    const userId = session?.user.id;
    if (!supabase || !userId || !lastSynced.current || inFlight.current) return;
    inFlight.current = true;
    setStatus("syncing");
    try {
      await runPush(userId);
      const { remote } = await fetchRemote();
      const next = fromTableMaps(remote);
      replaceAll(next);
      lastSynced.current = toTableMaps(next);
      setStatus("synced");
    } catch (e) {
      console.error("[sync] syncNow failed:", e);
      setStatus("error");
    } finally {
      inFlight.current = false;
    }
  }, [session, runPush, fetchRemote, replaceAll]);

  // ---- initial sync when a user signs in ----
  useEffect(() => {
    const userId = session?.user.id;
    if (!supabase || !userId) {
      initializedFor.current = null;
      lastSynced.current = null;
      setStatus("off");
      return;
    }
    if (initializedFor.current === userId) return; // StrictMode / re-render guard
    initializedFor.current = userId;

    (async () => {
      setStatus("syncing");
      try {
        const { remote, count } = await fetchRemote();
        const local = dataRef.current;
        const localCount = TABLES.reduce(
          (n, [slice]) => n + (local[slice as ArraySlice] as unknown[]).length,
          0,
        );

        if (count === 0 && localCount > 0) {
          // first login: migrate local data up
          lastSynced.current = Object.fromEntries(
            ALL_TABLES.map((t) => [t, new Map<string, unknown>()]),
          );
          await runPush(userId);
        } else {
          // MERGE (never a blind overwrite): adopt the cloud, but first rescue any
          // records that exist only on this device — e.g. logged offline or before
          // signing in. Without this, signing in would silently discard them.
          // Conflicts (same id both sides) → cloud wins; ids only local → pushed up.
          const localMaps = toTableMaps(dataRef.current);
          const merged: Record<string, Map<string, unknown>> = {};
          for (const table of ALL_TABLES) {
            const m = new Map(remote[table] ?? new Map<string, unknown>());
            const rescued: {
              user_id: string;
              id: string;
              payload: unknown;
              updated_at: string;
            }[] = [];
            for (const [id, payload] of localMaps[table] ?? new Map()) {
              if (!m.has(id)) {
                m.set(id, payload);
                rescued.push({
                  user_id: userId,
                  id,
                  payload,
                  updated_at: new Date().toISOString(),
                });
              }
            }
            if (rescued.length) {
              const { error } = await supabase!.from(table).upsert(rescued);
              if (error) throw error;
              console.info(`[sync] rescued ${rescued.length} local-only row(s) → ${table}`);
            }
            merged[table] = m;
          }
          const next = fromTableMaps(merged);
          replaceAll(next);
          lastSynced.current = toTableMaps(next);
        }
        setStatus("synced");
      } catch (e) {
        console.error("[sync] initial sync failed:", e);
        initializedFor.current = null; // allow retry
        setStatus("error");
      }
    })();
  }, [session, replaceAll, fetchRemote, runPush]);

  // ---- debounced push on local changes ----
  useEffect(() => {
    const userId = session?.user.id;
    if (!supabase || !userId || !lastSynced.current) return;

    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(async () => {
      if (inFlight.current) return; // a sync is already running
      inFlight.current = true; // claim it: a slow push must not overlap the next one
      setStatus("syncing");
      try {
        await runPush(userId);
        setStatus("synced");
      } catch (e) {
        console.error("[sync] push failed (will retry on next change):", e);
        setStatus("error");
      } finally {
        inFlight.current = false;
      }
    }, 1200);

    return () => window.clearTimeout(pushTimer.current);
  }, [data, session, runPush]);

  // ---- auto-pull when the app becomes visible again (throttled to 30 s) ----
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastAutoPull.current < 30_000) return;
      lastAutoPull.current = now;
      void syncNow();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [syncNow]);

  return { status, syncNow };
}
