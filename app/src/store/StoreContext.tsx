import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  FoodItem,
  FoodLog,
  HealthDay,
  Plan,
  Routine,
  RoutineExercise,
  StoreData,
  Supplement,
  SupplementLog,
  WaterLog,
  WorkoutLog,
} from "./types";
import { uid } from "../lib/format";
import { useCloudSync, type SyncStatus } from "./sync";

const STORAGE_KEY = "fitness-app:v1";

const EMPTY: StoreData = {
  plans: [],
  routines: [],
  logs: [],
  waterLogs: [],
  waterGoalMl: 2500,
  supplements: [],
  supplementLogs: [],
  foods: [],
  foodLogs: [],
  healthDays: [],
};

function load(): StoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      plans: parsed.plans ?? [],
      routines: parsed.routines ?? [],
      logs: parsed.logs ?? [],
      waterLogs: parsed.waterLogs ?? [],
      waterGoalMl: parsed.waterGoalMl ?? 2500,
      supplements: parsed.supplements ?? [],
      supplementLogs: parsed.supplementLogs ?? [],
      foods: parsed.foods ?? [],
      foodLogs: parsed.foodLogs ?? [],
      healthDays: parsed.healthDays ?? [],
    };
  } catch {
    return EMPTY;
  }
}

interface StoreApi extends StoreData {
  // Routines
  createRoutine: (name: string, planId?: string) => Routine;
  renameRoutine: (id: string, name: string) => void;
  deleteRoutine: (id: string) => void;
  addExerciseToRoutine: (routineId: string, ex: RoutineExercise) => void;
  updateRoutineExercise: (
    routineId: string,
    exId: string,
    patch: Partial<RoutineExercise>,
  ) => void;
  removeRoutineExercise: (routineId: string, exId: string) => void;
  moveRoutineExercise: (
    routineId: string,
    exId: string,
    dir: -1 | 1,
  ) => void;
  // Plans
  createPlan: (name: string) => Plan;
  deletePlan: (id: string) => void;
  // Logs
  addLog: (log: WorkoutLog) => void;
  deleteLog: (id: string) => void;
  // Water
  addWater: (amountMl: number) => void;
  deleteWater: (id: string) => void;
  setWaterGoal: (ml: number) => void;
  // Supplements
  addSupplement: (s: Omit<Supplement, "id" | "createdAt">) => void;
  updateSupplement: (id: string, patch: Partial<Supplement>) => void;
  deleteSupplement: (id: string) => void;
  setSupplementStatus: (
    supplementId: string,
    date: string,
    time: string,
    status: "taken" | "skipped" | "pending",
  ) => void;
  // Food
  saveFood: (food: FoodItem) => FoodItem;
  addFoodLog: (log: FoodLog) => void;
  deleteFoodLog: (id: string) => void;
  // Health (Phase 4)
  upsertHealthDay: (day: HealthDay) => void;
  // Cloud
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
}

const Ctx = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>(load);

  // Persist on every change.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota / private-mode errors
    }
  }, [data]);

  // Cloud sync (no-op when Supabase isn't configured / signed out).
  // Fresh object on replace so React always re-renders + re-runs effects.
  const replaceAll = useCallback((d: StoreData) => setData({ ...d }), []);
  const { status: syncStatus, syncNow } = useCloudSync(data, replaceAll);

  const createRoutine = useCallback((name: string, planId?: string) => {
    const routine: Routine = {
      id: uid(),
      name: name.trim() || "Untitled routine",
      planId,
      exercises: [],
      createdAt: Date.now(),
    };
    setData((d) => ({ ...d, routines: [...d.routines, routine] }));
    return routine;
  }, []);

  const renameRoutine = useCallback((id: string, name: string) => {
    setData((d) => ({
      ...d,
      routines: d.routines.map((r) =>
        r.id === id ? { ...r, name: name.trim() || r.name } : r,
      ),
    }));
  }, []);

  const deleteRoutine = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      routines: d.routines.filter((r) => r.id !== id),
    }));
  }, []);

  const addExerciseToRoutine = useCallback(
    (routineId: string, ex: RoutineExercise) => {
      setData((d) => ({
        ...d,
        routines: d.routines.map((r) =>
          r.id === routineId
            ? { ...r, exercises: [...r.exercises, ex] }
            : r,
        ),
      }));
    },
    [],
  );

  const updateRoutineExercise = useCallback(
    (routineId: string, exId: string, patch: Partial<RoutineExercise>) => {
      setData((d) => ({
        ...d,
        routines: d.routines.map((r) =>
          r.id === routineId
            ? {
                ...r,
                exercises: r.exercises.map((e) =>
                  e.id === exId ? { ...e, ...patch } : e,
                ),
              }
            : r,
        ),
      }));
    },
    [],
  );

  const removeRoutineExercise = useCallback(
    (routineId: string, exId: string) => {
      setData((d) => ({
        ...d,
        routines: d.routines.map((r) =>
          r.id === routineId
            ? { ...r, exercises: r.exercises.filter((e) => e.id !== exId) }
            : r,
        ),
      }));
    },
    [],
  );

  const moveRoutineExercise = useCallback(
    (routineId: string, exId: string, dir: -1 | 1) => {
      setData((d) => ({
        ...d,
        routines: d.routines.map((r) => {
          if (r.id !== routineId) return r;
          const idx = r.exercises.findIndex((e) => e.id === exId);
          const next = idx + dir;
          if (idx < 0 || next < 0 || next >= r.exercises.length) return r;
          const exercises = [...r.exercises];
          [exercises[idx], exercises[next]] = [exercises[next], exercises[idx]];
          return { ...r, exercises };
        }),
      }));
    },
    [],
  );

  const createPlan = useCallback((name: string) => {
    const plan: Plan = {
      id: uid(),
      name: name.trim() || "Untitled plan",
      createdAt: Date.now(),
    };
    setData((d) => ({ ...d, plans: [...d.plans, plan] }));
    return plan;
  }, []);

  const deletePlan = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      plans: d.plans.filter((p) => p.id !== id),
      // orphaned routines just lose their plan grouping
      routines: d.routines.map((r) =>
        r.planId === id ? { ...r, planId: undefined } : r,
      ),
    }));
  }, []);

  const addLog = useCallback((log: WorkoutLog) => {
    setData((d) => ({ ...d, logs: [log, ...d.logs] }));
  }, []);

  const deleteLog = useCallback((id: string) => {
    setData((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== id) }));
  }, []);

  // ===== Water =====
  const addWater = useCallback((amountMl: number) => {
    if (!Number.isFinite(amountMl) || amountMl <= 0) return;
    const entry: WaterLog = { id: uid(), amountMl: Math.round(amountMl), loggedAt: Date.now() };
    setData((d) => ({ ...d, waterLogs: [entry, ...d.waterLogs] }));
  }, []);

  const deleteWater = useCallback((id: string) => {
    setData((d) => ({ ...d, waterLogs: d.waterLogs.filter((w) => w.id !== id) }));
  }, []);

  const setWaterGoal = useCallback((ml: number) => {
    if (!Number.isFinite(ml) || ml <= 0) return;
    setData((d) => ({ ...d, waterGoalMl: Math.round(ml) }));
  }, []);

  // ===== Supplements =====
  const addSupplement = useCallback(
    (s: Omit<Supplement, "id" | "createdAt">) => {
      const supp: Supplement = { ...s, id: uid(), createdAt: Date.now() };
      setData((d) => ({ ...d, supplements: [...d.supplements, supp] }));
    },
    [],
  );

  const updateSupplement = useCallback(
    (id: string, patch: Partial<Supplement>) => {
      setData((d) => ({
        ...d,
        supplements: d.supplements.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    [],
  );

  const deleteSupplement = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      supplements: d.supplements.filter((s) => s.id !== id),
      supplementLogs: d.supplementLogs.filter((l) => l.supplementId !== id),
    }));
  }, []);

  const setSupplementStatus = useCallback(
    (
      supplementId: string,
      date: string,
      time: string,
      status: "taken" | "skipped" | "pending",
    ) => {
      setData((d) => {
        // one log row per (supplement, date, time); 'pending' = remove the row
        const rest = d.supplementLogs.filter(
          (l) => !(l.supplementId === supplementId && l.date === date && l.time === time),
        );
        if (status === "pending") return { ...d, supplementLogs: rest };
        const entry: SupplementLog = {
          id: uid(),
          supplementId,
          date,
          time,
          status,
          at: Date.now(),
        };
        return { ...d, supplementLogs: [...rest, entry] };
      });
    },
    [],
  );

  // ===== Food =====
  // NOTE: returns the passed food; callers that need the canonical cached row
  // should prefer the deduped match. Kept simple because FoodLog denormalizes
  // name/brand/macros, so a stale foodId is never read back.
  const saveFood = useCallback((food: FoodItem): FoodItem => {
    setData((d) => {
      // dedupe: same barcode, or same source id/name+brand
      const existing = d.foods.find(
        (f) =>
          (food.barcode && f.barcode === food.barcode) ||
          (f.name === food.name && f.brand === food.brand && f.source === food.source),
      );
      if (existing) return d;
      return { ...d, foods: [food, ...d.foods].slice(0, 200) }; // cap the cache
    });
    return food;
  }, []);

  const addFoodLog = useCallback((log: FoodLog) => {
    setData((d) => ({ ...d, foodLogs: [log, ...d.foodLogs] }));
  }, []);

  const deleteFoodLog = useCallback((id: string) => {
    setData((d) => ({ ...d, foodLogs: d.foodLogs.filter((l) => l.id !== id) }));
  }, []);

  // ===== Health (Phase 4) =====
  const upsertHealthDay = useCallback((day: HealthDay) => {
    setData((d) => {
      // Only write if something actually changed, to avoid a sync loop.
      const existing = d.healthDays.find((h) => h.id === day.id);
      const merged = { ...existing, ...day };
      const { updatedAt: _a, ...ea } = existing ?? ({} as HealthDay);
      const { updatedAt: _b, ...eb } = merged;
      if (existing && JSON.stringify(ea) === JSON.stringify(eb)) return d;
      return {
        ...d,
        healthDays: [merged, ...d.healthDays.filter((h) => h.id !== day.id)],
      };
    });
  }, []);

  const api = useMemo<StoreApi>(
    () => ({
      ...data,
      createRoutine,
      renameRoutine,
      deleteRoutine,
      addExerciseToRoutine,
      updateRoutineExercise,
      removeRoutineExercise,
      moveRoutineExercise,
      createPlan,
      deletePlan,
      addLog,
      deleteLog,
      addWater,
      deleteWater,
      setWaterGoal,
      addSupplement,
      updateSupplement,
      deleteSupplement,
      setSupplementStatus,
      saveFood,
      addFoodLog,
      deleteFoodLog,
      upsertHealthDay,
      syncStatus,
      syncNow,
    }),
    [
      data,
      syncStatus,
      syncNow,
      upsertHealthDay,
      createRoutine,
      renameRoutine,
      deleteRoutine,
      addExerciseToRoutine,
      updateRoutineExercise,
      removeRoutineExercise,
      moveRoutineExercise,
      createPlan,
      deletePlan,
      addLog,
      deleteLog,
      addWater,
      deleteWater,
      setWaterGoal,
      addSupplement,
      updateSupplement,
      deleteSupplement,
      setSupplementStatus,
      saveFood,
      addFoodLog,
      deleteFoodLog,
    ],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): StoreApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
