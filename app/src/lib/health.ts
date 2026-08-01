import { Capacitor } from "@capacitor/core";
import { Health, type HealthSample } from "@capgo/capacitor-health";
import type { HealthDay } from "../store/types";
import { todayKey } from "./nutrition";

// Read-only pull of Fitbit-sourced data from Android Health Connect.
// The Fitbit/Google-Health app writes steps/HR/sleep/weight into Health Connect
// (user enables the toggle once); we read it on-device via @capgo/capacitor-health.
// No cloud API, no OAuth. Android only — on web these all no-op/return false.
const READ_TYPES = ["steps", "restingHeartRate", "sleep", "weight"] as const;

export function isHealthNative(): boolean {
  return Capacitor.getPlatform() === "android";
}

/** Is Health Connect present + usable on this device? */
export async function healthAvailable(): Promise<boolean> {
  if (!isHealthNative()) return false;
  try {
    const r = await Health.isAvailable();
    return r.available;
  } catch {
    return false;
  }
}

/** Already-granted read access? (no prompt) */
export async function checkHealthAuth(): Promise<boolean> {
  if (!isHealthNative()) return false;
  try {
    const s = await Health.checkAuthorization({ read: [...READ_TYPES] });
    return s.readAuthorized.length > 0;
  } catch {
    return false;
  }
}

/** Prompt the Health Connect permission sheet. Returns true if anything granted. */
export async function requestHealthAuth(): Promise<boolean> {
  const s = await Health.requestAuthorization({ read: [...READ_TYPES] });
  return s.readAuthorized.length > 0;
}

/** Send the user to Health Connect settings (e.g. to install it or manage perms). */
export async function openHealthSettings(): Promise<void> {
  try {
    await Health.openHealthConnectSettings();
  } catch {
    /* ignore */
  }
}

const min = (fromIso: string, toIso: string) =>
  Math.max(0, (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000);

/** Total real sleep (minutes), preferring stage data, excluding awake/in-bed. */
function sleepMinutes(samples: HealthSample[]): number {
  let total = 0;
  for (const s of samples) {
    if (s.stages && s.stages.length) {
      for (const st of s.stages) {
        if (st.stage !== "awake" && st.stage !== "inBed") total += st.durationMinutes || 0;
      }
    } else {
      total += min(s.startDate, s.endDate);
    }
  }
  return Math.round(total);
}

/** Read today's steps, resting HR, last night's sleep, and latest weight. */
export async function readTodayHealth(): Promise<HealthDay> {
  const now = new Date();
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const day: HealthDay = {
    id: todayKey(now),
    source: "health_connect",
    updatedAt: Date.now(),
  };

  // Steps — sum for today
  try {
    const r = await Health.queryAggregated({
      dataType: "steps",
      startDate: startToday.toISOString(),
      endDate: now.toISOString(),
      bucket: "day",
      aggregation: "sum",
    });
    const v = r.samples.reduce((n, s) => n + (s.value || 0), 0);
    if (v > 0) day.steps = Math.round(v);
  } catch {
    /* metric unavailable */
  }

  // Resting heart rate — latest within the last 2 days
  try {
    const since = new Date(now.getTime() - 2 * 24 * 3600 * 1000);
    const r = await Health.readSamples({
      dataType: "restingHeartRate",
      startDate: since.toISOString(),
      endDate: now.toISOString(),
      limit: 1,
      ascending: false,
    });
    if (r.samples[0]) day.restingHr = Math.round(r.samples[0].value);
  } catch {
    /* metric unavailable */
  }

  // Sleep — last night. Query a WIDE window (30h) so a session that started
  // before the window isn't clipped, then keep only sessions that ENDED within
  // the last 18h — i.e. "last night" even when opened late in the evening.
  try {
    const since = new Date(now.getTime() - 30 * 3600 * 1000);
    const r = await Health.readSamples({
      dataType: "sleep",
      startDate: since.toISOString(),
      endDate: now.toISOString(),
      ascending: true,
    });
    const cutoff = now.getTime() - 18 * 3600 * 1000;
    const lastNight = r.samples.filter(
      (s) => new Date(s.endDate).getTime() >= cutoff,
    );
    const mins = sleepMinutes(lastNight);
    if (mins > 0) day.sleepMinutes = mins;
  } catch {
    /* metric unavailable */
  }

  // Weight — most recent within 120 days
  try {
    const since = new Date(now.getTime() - 120 * 24 * 3600 * 1000);
    const r = await Health.readSamples({
      dataType: "weight",
      startDate: since.toISOString(),
      endDate: now.toISOString(),
      limit: 1,
      ascending: false,
    });
    if (r.samples[0]) day.weightKg = Math.round(r.samples[0].value * 10) / 10;
  } catch {
    /* metric unavailable */
  }

  return day;
}
