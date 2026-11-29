import { estimateOneRm } from "@/lib/generator";
import {
  TRACKED_LIFTS,
  type Benchmark,
  type BenchmarkType,
  type LiftId,
  type Profile,
  type Session,
} from "@/lib/types";

// Strength progression — closing the loop.
//
// The app asks for your lifts once during onboarding, stores them in
// profile.maxes, and every weight recommendation ("Target 62.5kg, ~75% of
// est. 1RM 85kg") is derived from that one snapshot. Top sets logged during a
// session were written to the session, shown in History and read back as a
// "last time" nudge — but nothing ever fed them into profile.maxes. So the
// recommendations froze on day one and silently drifted further from reality
// every week.
//
// This is the missing step: a finished session's top sets update the stored
// estimate. It is the only progression input the app needs, and it costs the
// user one number on the lifts they already see an input for — no set-by-set
// logging.

const TRACKED_IDS = new Set<string>(TRACKED_LIFTS.map((l) => l.id));

/** Lowest rep count in a prescription string: "5-8" → 5, "8" → 8. */
function lowRepCount(reps: string): number | null {
  const m = reps.trim().match(/^(\d+)/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Estimated reps-in-reserve from RPE. RPE 10 is failure, so RIR = 10 − RPE.
 * Clamped: an RPE below 6 tells us too little to extrapolate a max from.
 */
function repsInReserve(rpe: number): number | null {
  if (!Number.isFinite(rpe) || rpe < 6 || rpe > 10) return null;
  return Math.round(10 - rpe);
}

/**
 * A single session's worth of evidence for one lift.
 *
 * Deliberately conservative: we don't know how many reps were actually
 * performed, only the prescribed range, so we assume the LOW end. Assuming
 * fewer reps at a given weight yields a lower estimated max, which errs
 * toward recommending too little rather than too much — the right direction
 * to be wrong in on a squat or a deadlift.
 */
export function estimateFromTopSet(
  weight: number,
  prescribedReps: string,
  rpe: number
): number | null {
  if (!Number.isFinite(weight) || weight <= 0) return null;
  const reps = lowRepCount(prescribedReps);
  const rir = repsInReserve(rpe);
  if (reps === null || rir === null) return null;
  return estimateOneRm(weight, reps + rir);
}

/** How far a single session may move a stored estimate, up or down. */
const MAX_STEP = 0.05;
/** Ignore changes under this — noise, not progression. */
const MIN_STEP = 0.01;

export type MaxUpdate = {
  lift: LiftId;
  label: string;
  fromOneRm: number;
  toOneRm: number;
};

/**
 * Derive updated maxes from a finished session. Returns the new `maxes` map
 * plus a description of what moved, so the UI can tell the user rather than
 * silently rewriting the numbers their training is based on.
 *
 * Every change is capped at ±5% of the current estimate. One mistyped 180
 * instead of 80 should not be able to rewrite what the app asks you to lift
 * next week, in either direction.
 */
export function maxesFromSession(
  session: Session,
  profile: Profile
): { maxes: Profile["maxes"]; updates: MaxUpdate[] } {
  const maxes = { ...(profile.maxes ?? {}) };
  const updates: MaxUpdate[] = [];

  for (const block of session.blocks ?? []) {
    for (const p of block.prescriptions ?? []) {
      if (!TRACKED_IDS.has(p.exerciseId)) continue;
      if (p.actualTopSetWeight === undefined || p.actualRpe === undefined) continue;

      const lift = p.exerciseId as LiftId;
      const estimated = estimateFromTopSet(
        p.actualTopSetWeight,
        String(p.prescribedReps),
        p.actualRpe
      );
      if (estimated === null) continue;

      const current = maxes[lift];
      // Nothing stored yet: take the session's evidence as the baseline.
      if (!current || !current.weight || !current.reps) {
        maxes[lift] = { weight: p.actualTopSetWeight, reps: estimatedRepsFor(p) };
        updates.push({
          lift,
          label: labelFor(lift),
          fromOneRm: 0,
          toOneRm: estimated,
        });
        continue;
      }

      const currentOneRm = estimateOneRm(current.weight, current.reps);
      const delta = (estimated - currentOneRm) / currentOneRm;
      if (Math.abs(delta) < MIN_STEP) continue;

      const capped = Math.max(-MAX_STEP, Math.min(MAX_STEP, delta));
      const nextOneRm = Math.round(currentOneRm * (1 + capped) * 10) / 10;

      // Store the new estimate back in the same (weight, reps) shape the
      // rest of the app reads, as a single rep at the estimated max.
      maxes[lift] = { weight: nextOneRm, reps: 1 };
      updates.push({
        lift,
        label: labelFor(lift),
        fromOneRm: Math.round(currentOneRm * 10) / 10,
        toOneRm: nextOneRm,
      });
    }
  }

  return { maxes, updates };
}

/**
 * The four benchmarks that measure the same quantity as a tracked lift's
 * estimated 1RM, and can therefore share a timeline with it.
 *
 * pullup_max is deliberately absent: it counts reps, not kilos. Merging it
 * with weighted_pullup's estimated 1RM would put two different units on one
 * axis — the kind of chart that looks informative and means nothing.
 */
export const BENCHMARK_TO_LIFT: Partial<Record<BenchmarkType, LiftId>> = {
  bench_1rm: "bench_press",
  squat_1rm: "back_squat",
  deadlift_1rm: "deadlift",
  ohp_1rm: "overhead_press",
};

export const LIFT_TO_BENCHMARK: Partial<Record<string, BenchmarkType>> =
  Object.fromEntries(
    Object.entries(BENCHMARK_TO_LIFT).map(([bm, lift]) => [lift, bm as BenchmarkType])
  ) as Partial<Record<string, BenchmarkType>>;

export type StrengthPoint = {
  date: string;
  oneRm: number;
  /** "tested" is a real max attempt the user logged on the Benchmarks page;
   *  "estimated" is derived from a top set's weight and RPE. */
  source: "tested" | "estimated";
};

/**
 * Estimated-1RM history per tracked lift, oldest first.
 *
 * Reads the same top sets that move profile.maxes, so the chart and the
 * weight targets are two views of one number rather than two calculations
 * that can disagree. Unlike the stored estimate this is NOT step-capped —
 * a chart should show what was actually logged, including the day it
 * dropped.
 */
export function strengthSeries(
  sessions: Session[]
): Record<string, StrengthPoint[]> {
  const byLift: Record<string, StrengthPoint[]> = {};
  const chronological = [...sessions]
    .filter((s) => s.finishedAt)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  for (const session of chronological) {
    for (const block of session.blocks ?? []) {
      for (const p of block.prescriptions ?? []) {
        if (!TRACKED_IDS.has(p.exerciseId)) continue;
        if (p.actualTopSetWeight === undefined || p.actualRpe === undefined) continue;
        const oneRm = estimateFromTopSet(
          p.actualTopSetWeight,
          String(p.prescribedReps),
          p.actualRpe
        );
        if (oneRm === null) continue;
        (byLift[p.exerciseId] ??= []).push({
          date: session.date,
          oneRm,
          source: "estimated",
        });
      }
    }
  }
  return byLift;
}

/**
 * One timeline per lift, merging tested benchmarks with top-set estimates.
 *
 * These were two separate records of the same thing: the Benchmarks page
 * wrote to the `benchmarks` table, finished sessions wrote to profile.maxes,
 * and neither knew the other existed. A tested 110kg bench and an estimated
 * 80kg bench could coexist while the weight recommendations quietly used the
 * 80. Merging them is the point — a test is simply the most reliable point
 * on the same line.
 */
export function mergedStrengthSeries(
  sessions: Session[],
  benchmarks: Benchmark[]
): Record<string, StrengthPoint[]> {
  const byLift = strengthSeries(sessions);
  for (const b of benchmarks) {
    const lift = BENCHMARK_TO_LIFT[b.type];
    if (!lift || !b.value) continue;
    (byLift[lift] ??= []).push({
      date: b.date,
      oneRm: b.value,
      source: "tested",
    });
  }
  for (const lift of Object.keys(byLift)) {
    byLift[lift].sort((a, b) =>
      a.date === b.date
        ? // Same day: the tested number is the better evidence, so it lands last.
          a.source === "tested"
          ? 1
          : -1
        : a.date < b.date
          ? -1
          : 1
    );
  }
  return byLift;
}

/**
 * A tested max is better evidence than anything the app inferred, so it
 * replaces the stored estimate outright — no ±5% cap. The cap exists to stop
 * a mistyped top set from corrupting the recommendations; a number the user
 * deliberately entered on a page called Benchmarks is not that.
 */
export function maxesFromBenchmark(
  type: BenchmarkType,
  value: number,
  profile: Profile
): Profile["maxes"] | null {
  const lift = BENCHMARK_TO_LIFT[type];
  if (!lift || !Number.isFinite(value) || value <= 0) return null;
  return { ...(profile.maxes ?? {}), [lift]: { weight: value, reps: 1 } };
}

export function liftLabel(lift: string): string {
  return TRACKED_LIFTS.find((l) => l.id === lift)?.label ?? lift;
}

function estimatedRepsFor(p: { prescribedReps: string | number; actualRpe?: number }): number {
  const reps = lowRepCount(String(p.prescribedReps)) ?? 1;
  const rir = p.actualRpe !== undefined ? repsInReserve(p.actualRpe) : null;
  return reps + (rir ?? 0);
}

function labelFor(lift: LiftId): string {
  return TRACKED_LIFTS.find((l) => l.id === lift)?.label ?? lift;
}
