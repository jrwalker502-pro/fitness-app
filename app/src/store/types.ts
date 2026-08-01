// Local domain model for workout plans, routines, and logged sessions.
// Persisted to localStorage in Phase 2; maps onto the Supabase schema (PLAN.md §4)
// when cloud sync lands in Phase 1.

export type LoadType =
  | "weight" // generic / barbell / machine / cable
  | "dumbbell"
  | "kettlebell"
  | "band" // resistance band (uses bandLevel, not kg)
  | "bodyweight";

export interface RoutineExercise {
  id: string;
  exerciseId: string; // id from the exercise dataset
  // Denormalized display fields so routines render without loading the full dataset:
  name: string;
  image: string; // relative CDN path
  gifUrl: string; // relative CDN path
  equipment: string;
  target: string;
  // Prescription:
  sets: number;
  reps: number;
  loadType: LoadType;
  loadKg?: number; // for weight / dumbbell / kettlebell
  bandLevel?: string; // for band: 'light' | 'medium' | 'heavy'
  restSeconds?: number;
  notes?: string;
}

export interface Routine {
  id: string;
  planId?: string;
  name: string;
  notes?: string;
  exercises: RoutineExercise[];
  createdAt: number;
}

export interface Plan {
  id: string;
  name: string;
  createdAt: number;
}

export interface SetLog {
  setNumber: number;
  reps?: number;
  loadKg?: number;
  bandLevel?: string;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  loadType: LoadType;
  sets: SetLog[];
}

export interface WorkoutLog {
  id: string;
  routineId?: string;
  routineName: string;
  performedAt: number; // epoch ms
  durationSeconds: number;
  exercises: LoggedExercise[];
  totalVolumeKg: number;
  notes?: string;
}

// ===== Phase 3: water / supplements / food =====

export interface WaterLog {
  id: string;
  amountMl: number;
  loggedAt: number; // epoch ms
}

export interface Supplement {
  id: string;
  name: string;
  dose?: number;
  doseUnit?: string; // 'mg' | 'g' | 'IU' | 'ml' | 'capsule' | ...
  times: string[]; // schedule slots, e.g. ['08:00','20:00']
  active: boolean;
  createdAt: number;
}

export interface SupplementLog {
  id: string;
  supplementId: string;
  date: string; // local 'YYYY-MM-DD'
  time: string; // which schedule slot
  status: "taken" | "skipped";
  at: number; // epoch ms when marked
}

/** A saved/cached food definition (from OFF search, barcode, or custom entry). */
export interface FoodItem {
  id: string;
  source: "off" | "custom";
  barcode?: string;
  name: string;
  brand?: string;
  // Macros are stored per 100 g:
  kcal100?: number;
  protein100?: number;
  carbs100?: number;
  fat100?: number;
  servingG?: number; // grams in one serving, when known
  servingDesc?: string; // e.g. '2 tbsp (32 g)'
}

export type Meal = "breakfast" | "lunch" | "dinner" | "snack";

/** One diary entry — macros are snapshotted at log time. */
export interface FoodLog {
  id: string;
  foodId?: string;
  name: string;
  brand?: string;
  meal: Meal;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  loggedAt: number; // epoch ms
}

/** One day's tracker metrics, read from Health Connect (Fitbit source) on Android. */
export interface HealthDay {
  id: string; // local 'YYYY-MM-DD'
  steps?: number;
  restingHr?: number; // bpm
  sleepMinutes?: number;
  weightKg?: number;
  source: string; // 'health_connect'
  updatedAt: number;
}

export interface StoreData {
  plans: Plan[];
  routines: Routine[];
  logs: WorkoutLog[];
  // Phase 3 (all optional-with-defaults for backward compat with v1 saves):
  waterLogs: WaterLog[];
  waterGoalMl: number;
  supplements: Supplement[];
  supplementLogs: SupplementLog[];
  foods: FoodItem[]; // saved/cached foods for quick re-add
  foodLogs: FoodLog[];
  // Phase 4 — health metrics synced from the phone's Health Connect:
  healthDays: HealthDay[];
}
