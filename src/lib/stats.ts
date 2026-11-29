// Stats engine for the Profile page. Deliberately pure functions so they're
// easy to test: in → sessions + period, out → tiles the UI renders. If a new
// KPI is asked for, add a computeX() here, not inside the page.
import { EXERCISES_BY_ID } from "./data/exercises";
import type {
  Benchmark,
  BenchmarkType,
  Category,
  CompletedBlock,
  Profile,
  Session,
} from "./types";
import { BENCHMARK_META } from "./types";

export type Period = "week" | "month" | "year" | "all";

export const PERIOD_LABELS: Record<Period, string> = {
  week: "Week",
  month: "Month",
  year: "Year",
  all: "All time",
};

/** yyyy-MM-dd bounds (inclusive) of the given period relative to `today`.
 *  Calendar-based, not rolling: "this week" = Mon→Sun of the current week,
 *  "this month" = 1st→last of the current month, etc. Rolling windows (past
 *  N days) make Monday feel like last-week's workouts belong to this week,
 *  which breaks the mental model the UI promises. We use LOCAL date parts
 *  so a user in UTC-4 at 11pm doesn't see their session roll into tomorrow. */
export function periodRange(period: Period, today: Date = new Date()): { from: string; to: string } {
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const to = fmt(today);
  const from = new Date(today);
  if (period === "week") {
    // Monday of this calendar week. JS getDay(): 0=Sun..6=Sat → Mon offset.
    const dayOffsetFromMon = (today.getDay() + 6) % 7;
    from.setDate(today.getDate() - dayOffsetFromMon);
  } else if (period === "month") {
    from.setDate(1);
  } else if (period === "year") {
    from.setMonth(0);
    from.setDate(1);
  } else {
    from.setFullYear(2000);
    from.setMonth(0);
    from.setDate(1);
  }
  return { from: fmt(from), to };
}

// Km parser for cardio rep strings like "400m", "1000m", "5 km", "10km", "21.1 km".
// Returns 0 when nothing matches.
export function parseKmFromReps(reps: string | undefined): number {
  if (!reps) return 0;
  const km = reps.match(/(\d+(?:\.\d+)?)\s*km/i);
  if (km) return parseFloat(km[1]);
  const m = reps.match(/(\d+(?:\.\d+)?)\s*m\b/i);
  if (m) return parseFloat(m[1]) / 1000;
  return 0;
}

// Minutes parser for cardio/duration rep strings like "45 min Z2", "3 min easy",
// "90s" (treated as minutes only when it says min/mins/minutes).
export function parseMinutesFromReps(reps: string | undefined): number {
  if (!reps) return 0;
  const mins = reps.match(/(\d+(?:\.\d+)?)\s*min/i);
  if (mins) return parseFloat(mins[1]);
  return 0;
}

export type Stats = {
  workouts: number;
  byCategory: { category: Category; count: number }[];
  km: number;
  kmByIntensity: { easy: number; moderate: number; hard: number };
  minutes: number;
  // How much of the above is actually recorded rather than derived, so the
  // UI can say "planned" instead of implying a stopwatch and a GPS it
  // doesn't have. Nothing times a session, and distance is parsed out of
  // prescriptions, so in practice these are usually 0.
  measuredMinutes: number;
  loggedKm: number;
  streakDays: number;
  periodDays: number;
};

// --- Cardio modality + pace estimation ------------------------------------
// When a cardio session doesn't have actualKm set, we estimate km from
// (modality × minutes × user's running pace). The pace multiplier for each
// modality is anchored to the user's running Z2 pace; bike and row are
// faster in km/hr terms by roughly stable ratios. These ratios are rough
// Z2-pace norms for a general-fitness adult; good enough for estimation.
type CardioModality = "run" | "bike" | "row" | "swim" | "mixed";

const CARDIO_SPEED_RATIO: Record<CardioModality, number> = {
  run: 1,       // baseline = user's running Z2 pace
  bike: 2,      // Z2 biking is roughly 2× running speed (km/hr)
  row: 1.3,     // Z2 rowing is roughly 1.3× running speed
  // Swimming is far slower than running in km/hr — roughly 2.8 km/h against
  // 10-11 km/h. It was in the distance-exercise set but had no ratio, so it
  // fell through to "mixed" and a 30-minute swim was counted as 5 km.
  swim: 0.26,
  mixed: 1,     // default to running pace if we can't tell
};

/** Classify a session's cardio modality from its exercises. */
export function cardioModalityForSession(session: Session): CardioModality {
  let run = 0, bike = 0, row = 0;
  for (const b of session.blocks ?? []) {
    for (const p of b.prescriptions ?? []) {
      const id = p.exerciseId;
      if (id === "run" || id === "sprint") run++;
      else if (id === "easy_bike" || id === "bike_erg") bike++;
      else if (id === "easy_row" || id === "row_500" || id === "ski_erg") row++;
    }
  }
  if (run > bike && run > row) return "run";
  if (bike > run && bike > row) return "bike";
  if (row > run && row > bike) return "row";
  if (run === 0 && bike === 0 && row === 0) return "mixed";
  return "mixed";
}

/** User's running Z2 pace in minutes/km. Fallback: 5:40/km (hybrid-athlete baseline). */
export function runPaceMinPerKm(profile: Profile | null | undefined): number {
  // runBenchmark is a "solid effort" (tempo-ish). Z2 pace is ~85% of that speed
  // → ~18% slower pace (per typical polarized-training math).
  const rb = profile?.runBenchmark;
  if (rb && rb.distanceKm > 0 && rb.timeMinutes > 0) {
    const tempoMinPerKm = rb.timeMinutes / rb.distanceKm;
    return tempoMinPerKm * 1.18;
  }
  return 5.67; // 5:40/km default — matches the user's stated Z2 pace
}

// Exercises that produce "aerobic km" for the km counter. Includes running,
// rowing, biking, skiing, and swimming. Deliberately excludes loaded carries
// (sled push/pull, farmer carry, sandbag lunge) — those are strength-endurance
// work expressed in meters, not running distance.
const DISTANCE_EXERCISES = new Set<string>([
  "run", "sprint",
  "easy_bike", "bike_erg",
  "easy_row", "row_500", "row_2k",
  "ski_erg",
  "swim", "swim_easy",
]);

/** Km covered in a session when `actualKm` wasn't logged. Iterates ALL
 *  prescriptions (every block, every category) and:
 *   - adds explicit km / meters from reps strings on distance exercises;
 *   - estimates km from minutes on time-based distance exercises using the
 *     user's running pace × modality ratio.
 *  Non-distance movements (sled push, farmer carry, wall ball, lifts) are
 *  skipped entirely so hyrox sessions count the 400m runs but not the sled. */
export function estimateKmForSession(session: Session, profile: Profile | null | undefined): number {
  const runPace = runPaceMinPerKm(profile);
  let km = 0;
  for (const b of session.blocks ?? []) {
    for (const p of b.prescriptions ?? []) {
      if (!DISTANCE_EXERCISES.has(p.exerciseId)) continue;
      const sets = p.prescribedSets ?? 1;
      // 1) Explicit distance in the reps string (e.g. "400m race pace", "5 km").
      const explicitKm = parseKmFromReps(p.prescribedReps);
      if (explicitKm > 0) {
        km += explicitKm * sets;
        continue;
      }
      // 2) Time-based → estimate via pace × modality.
      const minutes = parseMinutesFromReps(p.prescribedReps) * sets;
      if (minutes <= 0) continue;
      const ratio =
        p.exerciseId === "run" || p.exerciseId === "sprint" ? CARDIO_SPEED_RATIO.run
        : p.exerciseId === "easy_bike" || p.exerciseId === "bike_erg" ? CARDIO_SPEED_RATIO.bike
        : p.exerciseId === "easy_row" || p.exerciseId === "row_500" || p.exerciseId === "row_2k" || p.exerciseId === "ski_erg" ? CARDIO_SPEED_RATIO.row
        : p.exerciseId === "swim" || p.exerciseId === "swim_easy" ? CARDIO_SPEED_RATIO.swim
        : CARDIO_SPEED_RATIO.mixed;
      km += minutes / (runPace / ratio);
    }
  }
  return km;
}

/** @deprecated Kept as an alias for backward compatibility; now delegates to
 *  the category-agnostic estimateKmForSession. */
export function estimateKmForCardioSession(session: Session, profile: Profile | null | undefined): number {
  return estimateKmForSession(session, profile);
}

// Intensity bucket inferred from the session's reps/template. Simple keyword
// classifier — "Z2" / "easy" / "long" → easy, "tempo" / "moderate" / "race pace"
// → moderate, "VO2" / "4x4" / "intervals" / "hard" / "sprint" → hard.
export function cardioIntensityForSession(session: Session): "easy" | "moderate" | "hard" {
  const tid = session.modifiers?.templateId ?? "";
  const repsBlob = (session.blocks ?? [])
    .flatMap((b) => b.prescriptions ?? [])
    .map((p) => p.prescribedReps ?? "")
    .join(" ")
    .toLowerCase();
  const hayStack = (tid + " " + repsBlob).toLowerCase();
  if (/vo2|4x4|intervals|sprint|\bhard\b/.test(hayStack)) return "hard";
  if (/tempo|moderate|race pace|threshold/.test(hayStack)) return "moderate";
  return "easy"; // Z2 / long / easy / unlabeled default to easy
}

/** How to bucket distance accumulated in a session. Cardio reuses the standard
 *  classifier. Hyrox sims are "hard" by default — the running inside them is
 *  race-pace work, not Z2. For other categories (strength with a 3-min easy
 *  bike warmup, etc.) the distance is incidental and reads as "easy". */
function sessionIntensityForKm(session: Session): "easy" | "moderate" | "hard" {
  if (session.category === "cardio") return cardioIntensityForSession(session);
  if (session.category === "hyrox") {
    // Light skill / deload sim variants should stay easy — check the template id.
    const tid = session.modifiers?.templateId ?? "";
    if (/light|intro|skill/i.test(tid)) return "easy";
    return "hard";
  }
  return "easy";
}

/** Current day-streak: consecutive training days. One day of grace: if today
 *  has no session yet we start counting from yesterday, so an active streak
 *  doesn't read "0" just because it's 9am and you haven't trained yet. */
export function computeStreakDays(sessions: Session[], today: Date = new Date()): number {
  const finished = sessions.filter((s) => s.finishedAt);
  if (finished.length === 0) return 0;
  const dates = new Set(finished.map((s) => s.date));
  const todayStr = today.toISOString().slice(0, 10);
  const cursor = new Date(today);
  // If no session today, step back one day — we grant until end-of-day today.
  if (!dates.has(todayStr)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Duration in minutes for a single session, and how that number was arrived
 * at. The source matters: the app does not time workouts, so "hours trained"
 * is a planned figure, and a UI that says otherwise is lying.
 *
 * Priority:
 *  1) real elapsed, when it's plausible;
 *  2) the duration the session was BUILT for (generator output, after the
 *     user's time modifier);
 *  3) summed cardio prescription minutes;
 *  4) a category default.
 *
 * (2) used to be missing entirely — workoutToSession dropped the field — so
 * nearly every session landed on (4), a flat 45 minutes. And (1) could never
 * fire: startedAt is only ever written inside finish(), as
 * `session.startedAt ?? now`, at the same instant as finishedAt. Elapsed was
 * always 0, always failed the plausibility check, and the "hours trained"
 * figure was a session count multiplied by a constant.
 */
export type DurationSource = "measured" | "planned" | "prescribed" | "default";

export function sessionDuration(s: Session): { minutes: number; source: DurationSource } {
  if (s.finishedAt && s.startedAt) {
    const elapsedMin = (s.finishedAt - s.startedAt) / 60000;
    if (elapsedMin >= 10 && elapsedMin <= 180) {
      return { minutes: elapsedMin, source: "measured" };
    }
  }
  if (s.estimatedDurationMin && s.estimatedDurationMin > 0) {
    return { minutes: s.estimatedDurationMin, source: "planned" };
  }
  if (s.category === "cardio") {
    let m = 0;
    for (const b of s.blocks ?? []) {
      for (const p of b.prescriptions ?? []) {
        m += parseMinutesFromReps(p.prescribedReps) * (p.prescribedSets ?? 1);
      }
    }
    if (m > 0) return { minutes: m, source: "prescribed" };
  }
  if (s.category === "stretching" || s.category === "recovery" || s.category === "core") {
    return { minutes: 20, source: "default" };
  }
  if (s.category === "burn") return { minutes: 30, source: "default" };
  if (s.category === "sport") return { minutes: 60, source: "default" };
  return { minutes: 45, source: "default" };
}


export function computeStats(
  sessions: Session[],
  period: Period,
  today: Date = new Date(),
  profile: Profile | null | undefined = null
): Stats {
  const { from, to } = periodRange(period, today);
  const inPeriod = sessions.filter(
    (s) => s.finishedAt && s.date >= from && s.date <= to
  );

  const categoryCounts = new Map<Category, number>();
  let km = 0;
  const kmByIntensity = { easy: 0, moderate: 0, hard: 0 };
  let minutes = 0;
  let measuredMinutes = 0;
  let loggedKm = 0;
  for (const s of inPeriod) {
    categoryCounts.set(s.category, (categoryCounts.get(s.category) ?? 0) + 1);
    // Count minutes for ALL sessions, not just cardio — the "total time trained"
    // KPI should include strength + stretching + sport too.
    const dur = sessionDuration(s);
    minutes += dur.minutes;
    if (dur.source === "measured") measuredMinutes += dur.minutes;
    // Km from ANY session that has distance work in it. Hyrox has 400m/1000m
    // runs, strength warmups sometimes have easy bike minutes, etc. — all
    // should land in the counter. estimateKmForSession walks the blocks and
    // only credits actual aerobic distance exercises (not sleds / carries).
    const hasLoggedKm = typeof s.actualKm === "number" && s.actualKm > 0;
    const sessionKm = hasLoggedKm ? s.actualKm! : estimateKmForSession(s, profile);
    if (hasLoggedKm) loggedKm += sessionKm;
    if (sessionKm > 0) {
      km += sessionKm;
      // Intensity bucket: cardio uses its own classifier; everything else
      // with distance work defaults to the session's dominant quality —
      // hyrox sims are "hard" by nature, strength incidentals are "easy".
      const intensity = sessionIntensityForKm(s);
      kmByIntensity[intensity] += sessionKm;
    }
  }

  const byCategory = [...categoryCounts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  // Period length for context ("3 workouts in 7 days").
  const periodDays =
    period === "week" ? 7 :
    period === "month" ? 30 :
    period === "year" ? 365 :
    Math.max(1, Math.ceil((Date.now() - new Date("2000-01-01").getTime()) / 86400000));

  return {
    workouts: inPeriod.length,
    byCategory,
    measuredMinutes: Math.round(measuredMinutes),
    loggedKm: Math.round(loggedKm * 10) / 10,
    km: Math.round(km * 10) / 10,
    kmByIntensity: {
      easy: Math.round(kmByIntensity.easy * 10) / 10,
      moderate: Math.round(kmByIntensity.moderate * 10) / 10,
      hard: Math.round(kmByIntensity.hard * 10) / 10,
    },
    minutes: Math.round(minutes),
    streakDays: computeStreakDays(sessions, today),
    periodDays,
  };
}

// --- Milestone badges ------------------------------------------------------
// A badge has a target value and a current value. UI shows locked (progress
// bar) until current >= target. Each milestone is cheap to compute from the
// stats bundle + completedBlocks so we don't re-scan sessions per badge.
export type Milestone = {
  id: string;
  label: string;
  icon: string;          // single emoji, chosen for legibility at 32px
  target: number;
  current: number;
  unit: string;          // "workouts", "km", "days"...
};

export function computeMilestones(allSessions: Session[], blocks: CompletedBlock[]): Milestone[] {
  const finished = allSessions.filter((s) => s.finishedAt);
  const allTimeStats = computeStats(allSessions, "all");
  const longestSession = finished.reduce((max, s) => {
    const sessionMinutes = (s.blocks ?? []).reduce((acc, b) => acc + (b.prescriptions ?? []).reduce((a, p) => a + parseMinutesFromReps(p.prescribedReps) * (p.prescribedSets ?? 1), 0), 0);
    return Math.max(max, sessionMinutes);
  }, 0);

  // Hard-earned stuff only — the kind you train toward, not "did you open
  // the app". Beginner achievements (first block, 10 workouts, 7-day streak)
  // live in the completed-blocks wall and the baseline streak counter instead.
  const streak = computeStreakDays(allSessions);
  return [
    { id: "wk_100",      label: "100 workouts",     icon: "💯", target: 100, current: allTimeStats.workouts,        unit: "workouts" },
    { id: "wk_250",      label: "250 workouts",     icon: "⚔️", target: 250, current: allTimeStats.workouts,        unit: "workouts" },
    { id: "wk_500",      label: "500 workouts",     icon: "🗿", target: 500, current: allTimeStats.workouts,        unit: "workouts" },
    { id: "km_250",      label: "250 km logged",    icon: "🚀", target: 250, current: Math.round(allTimeStats.km),  unit: "km" },
    { id: "km_1000",     label: "1000 km logged",   icon: "🌍", target: 1000,current: Math.round(allTimeStats.km),  unit: "km" },
    { id: "long_90",     label: "90+ min session",  icon: "🫁", target: 90,  current: Math.round(longestSession),   unit: "min" },
    { id: "streak_30",   label: "30-day streak",    icon: "🔥", target: 30,  current: streak,                       unit: "days" },
    { id: "streak_100",  label: "100-day streak",   icon: "🌋", target: 100, current: streak,                       unit: "days" },
    { id: "blocks_3",    label: "3 blocks finished",icon: "🏆", target: 3,   current: blocks.length,                unit: "blocks" },
    { id: "blocks_10",   label: "10 blocks finished",icon: "👑",target: 10,  current: blocks.length,                unit: "blocks" },
  ];
}

// --- Athlete archetype -----------------------------------------------------
// A 30k-foot read on how you've been training. Rules-based (no ML), driven
// by the share of each training "modality" over the period. Updates as your
// mix shifts — do a hypertrophy block and you'll drift toward "Pure Lifter",
// start running and you'll become a "Hybrid Athlete".
export type Archetype = {
  name: string;
  tagline: string;
  icon: string;
  dominantModality: string;
};

const CATEGORY_MODALITY: Record<string, string> = {
  strength: "strength",
  hypertrophy: "strength",
  split: "strength",
  hyrox: "functional",
  burn: "functional",
  athlete: "functional",
  cardio: "cardio",
  surf: "sport",
  beach: "sport",
  sport: "sport",
  core: "recovery",
  stretching: "recovery",
  recovery: "recovery",
  test: "test",
};

export function computeArchetype(sessions: Session[], period: Period = "all", today: Date = new Date()): Archetype {
  const { from, to } = periodRange(period, today);
  const inPeriod = sessions.filter(
    (s) => s.finishedAt && s.date >= from && s.date <= to
  );

  if (inPeriod.length < 5) {
    const remaining = 5 - inPeriod.length;
    return {
      name: "New Athlete",
      tagline:
        inPeriod.length === 0
          ? "Log 5 sessions and we'll read your training pattern — strength-dominant, hybrid, endurance, etc."
          : `${remaining} more session${remaining === 1 ? "" : "s"} and we'll read your training pattern.`,
      icon: "🌱",
      dominantModality: "none",
    };
  }

  const modalityCounts = new Map<string, number>();
  for (const s of inPeriod) {
    const m = CATEGORY_MODALITY[s.category] ?? "other";
    modalityCounts.set(m, (modalityCounts.get(m) ?? 0) + 1);
  }
  const total = inPeriod.length;
  const share = (m: string) => (modalityCounts.get(m) ?? 0) / total;

  const strength = share("strength");
  const cardio = share("cardio");
  const functional = share("functional");
  const sport = share("sport");
  const recovery = share("recovery");

  if (sport >= 0.4) {
    return { name: "Sport Specialist", tagline: "Training around a sport, not around the gym.", icon: "🏄", dominantModality: "sport" };
  }
  if (functional >= 0.4) {
    return { name: "Functional Athlete", tagline: "Hyrox-, CrossFit-style — mixed modal, race-adjacent.", icon: "⚡", dominantModality: "functional" };
  }
  if (recovery >= 0.5) {
    return { name: "In Recovery", tagline: "Mobility and easy work dominate — on purpose or forced.", icon: "🧘", dominantModality: "recovery" };
  }
  if (strength >= 0.6) {
    return { name: "Pure Lifter", tagline: "Barbell-forward. Cardio takes a back seat.", icon: "🏋️", dominantModality: "strength" };
  }
  if (cardio >= 0.6) {
    return { name: "Endurance Athlete", tagline: "Engine-first. Time on feet is the currency.", icon: "🏃", dominantModality: "cardio" };
  }
  if (strength >= 0.3 && cardio >= 0.3) {
    return { name: "Hybrid Athlete", tagline: "Lifting heavy and running long. Hard to kill.", icon: "💪", dominantModality: "hybrid" };
  }
  return { name: "Generalist", tagline: "Spread across modalities — broadly capable, specialized in nothing.", icon: "🎯", dominantModality: "generalist" };
}

// --- Muscle coverage -------------------------------------------------------
// Aggregates "effective hard sets" per muscle group — the number that actually
// matters for hypertrophy/strength per modern volume-landmark literature
// (Schoenfeld / Nippard / Menno / Galpin). A hard set is a working set within
// ~3 RPE of failure on a weighted exercise. Warmups, mobility, finishers,
// recovery blocks and conditioning do not contribute.
//
// Primary mover = 1.0× credit, secondary movers = 0.5× (pre-failure assistors).
// Posterior chain / legs / full-body tags get split across their actual
// movers instead of dumping into one bucket.
//
// Sets are fractional internally and rounded for display.
export type MuscleBucket = { group: string; label: string; sets: number };

const MUSCLE_GROUP_LABELS: Record<string, string> = {
  chest: "Chest",
  back: "Back",
  shoulder: "Shoulders",
  arms: "Arms",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
};

// Muscle tag → group, with a WEIGHT. Primary movers get 1.0, secondary
// movers 0.5. Tags that mean "multiple groups" get split proportionally.
// Anything not in this map is dropped by design (grip / full_body / legs /
// spine / thoracic etc. are tracked via SPLITS below or ignored).
type GroupShare = Record<string, number>;

// Direct muscle → group mappings. Values are the fraction of ONE set that
// the muscle tag puts into each group. Secondary-mover tags (e.g. tris on
// a bench press) are weighted 0.5 by MUSCLE_ROLE below instead of here.
const MUSCLE_TO_SHARE: Record<string, GroupShare> = {
  // Chest
  chest: { chest: 1 }, upper_chest: { chest: 1 },

  // Back
  back: { back: 1 }, lats: { back: 1 }, traps: { back: 1 },
  rhomboid: { back: 1 }, serratus: { back: 1 },

  // Shoulders
  shoulder: { shoulder: 1 },
  front_delt: { shoulder: 1 }, side_delt: { shoulder: 1 }, rear_delt: { shoulder: 1 },
  rotator_cuff: { shoulder: 1 },

  // Arms (biceps / tris only — grip / forearms are grip endurance, dropped)
  biceps: { arms: 1 }, tris: { arms: 1 }, triceps: { arms: 1 },

  // Quads / hams / glutes
  quads: { quads: 1 }, hamstrings: { hamstrings: 1 },
  glutes: { glutes: 1 },
  adductors: { glutes: 1 },

  // Calves
  calves: { calves: 1 }, ankle: { calves: 1 },

  // Core
  core: { core: 1 }, abs: { core: 1 }, obliques: { core: 1 },
  lower_back: { core: 1 },

  // Compound / blanket tags — split across actual movers so a deadlift
  // tagged "posterior_chain" credits glutes+hams+back instead of back only.
  posterior_chain: { hamstrings: 0.4, glutes: 0.4, back: 0.2 },
  legs: { quads: 0.4, hamstrings: 0.3, glutes: 0.3 },
  full_body: { chest: 0.2, back: 0.2, quads: 0.2, core: 0.2, shoulder: 0.2 },

  // Hip pattern work — generally glute-biased when loaded.
  hip: { glutes: 1 },

  // Tags that are real but not training volume for hypertrophy — explicitly
  // dropped: grip, forearms, spine, thoracic, hip_flexor.
};

// Secondary-mover tags per exercise — these count at 0.5× instead of 1.0×.
// If an exercise's `muscles` array is [primary, secondary, secondary…], we
// credit the first at 1.0 and the rest at 0.5. There's no explicit role field
// in the exercise data, so this is positional: index 0 = primary.
const SECONDARY_MULTIPLIER = 0.5;

// Block titles / name fragments that mean "not training volume". Case-
// insensitive substring match — covers Warmup, Cooldown, Mobility, Prep,
// Activation, Finisher, Skill, Primer, Race Prep, Movement Prep, etc.
const NON_VOLUME_TITLE_RE =
  /warm[- ]?up|cool[- ]?down|mobility|activation|primer|prep\b|finisher|skill|stretch|cardio|spin|z2|opener|closer/i;

// Session categories that never contribute to hypertrophy volume.
const NON_VOLUME_CATEGORIES = new Set<Category>([
  "cardio", "recovery", "stretching", "sport", "hyrox", "crossfit",
  "burn", "surf", "test",
]);

// Exercise patterns that are conditioning / mobility, never hypertrophy work.
const NON_VOLUME_PATTERNS = new Set<string>([
  "mobility", "conditioning", "carry", "plyometric",
]);

/** A "hard set" for volume counting: RPE 7+ on a weighted working set in a
 *  hypertrophy-oriented session. Finishers, warmups, and mobility don't count. */
function isHardSet(
  session: Session,
  blockTitle: string,
  prescription: { prescribedSets: number; actualRpe?: number; sets?: { completed: boolean; rpe?: number }[] },
  exercise: { pattern?: string; weighted?: boolean }
): number {
  // Session-level gate: only strength-shaped categories count.
  if (NON_VOLUME_CATEGORIES.has(session.category)) return 0;

  // Block-level gate: titles that advertise themselves as prep / skill / cardio.
  if (NON_VOLUME_TITLE_RE.test(blockTitle)) return 0;

  // Exercise-level gate: mobility, conditioning, carries, plyos.
  if (exercise.pattern && NON_VOLUME_PATTERNS.has(exercise.pattern)) return 0;
  if (exercise.weighted === false) return 0;

  // Use completed-set count when logged, fall back to prescribed.
  const completed = prescription.sets?.filter((x) => x.completed).length ?? 0;
  const sets = completed > 0 ? completed : (prescription.prescribedSets ?? 0);

  // If an RPE was logged, enforce the "within 3 of failure" threshold.
  const rpe = prescription.actualRpe ?? prescription.sets?.find((x) => x.rpe != null)?.rpe;
  if (rpe != null && rpe < 7) return 0;

  return sets;
}

export function computeMuscleCoverage(sessions: Session[], period: Period, today: Date = new Date()): MuscleBucket[] {
  const { from, to } = periodRange(period, today);
  const inPeriod = sessions.filter((s) => s.finishedAt && s.date >= from && s.date <= to);

  const setsByGroup = new Map<string, number>();
  for (const s of inPeriod) {
    for (const b of s.blocks ?? []) {
      for (const p of b.prescriptions ?? []) {
        const ex = EXERCISES_BY_ID[p.exerciseId];
        if (!ex) continue;

        const hardSets = isHardSet(s, b.title, p, ex);
        if (hardSets === 0) continue;

        // Credit each muscle group its proportional share. First muscle in the
        // list is PRIMARY (1.0×), the rest are SECONDARY (0.5×).
        (ex.muscles ?? []).forEach((m, idx) => {
          const share = MUSCLE_TO_SHARE[m];
          if (!share) return;
          const roleMult = idx === 0 ? 1 : SECONDARY_MULTIPLIER;
          for (const [group, frac] of Object.entries(share)) {
            const credit = hardSets * frac * roleMult;
            setsByGroup.set(group, (setsByGroup.get(group) ?? 0) + credit);
          }
        });
      }
    }
  }

  return Object.keys(MUSCLE_GROUP_LABELS)
    .map((g) => ({
      group: g,
      label: MUSCLE_GROUP_LABELS[g],
      // Round to whole sets for display — internal math is fractional but
      // nobody wants to read "7.5 sets".
      sets: Math.round(setsByGroup.get(g) ?? 0),
    }))
    .sort((a, b) => b.sets - a.sets);
}

// Delta vs the equivalent previous period. Used to show "Chest +4" / "Back −6"
// next to each muscle bar so the user sees trajectory, not just level.
export function computeMuscleDeltas(
  sessions: Session[],
  period: Period,
  today: Date = new Date()
): Record<string, number> {
  // Compute the "previous" window of equivalent length ending the day before
  // the current window starts.
  const { from } = periodRange(period, today);
  const prevEnd = new Date(from + "T00:00:00");
  prevEnd.setDate(prevEnd.getDate() - 1);
  const previous = computeMuscleCoverage(sessions, period, prevEnd);
  const current = computeMuscleCoverage(sessions, period, today);
  const deltas: Record<string, number> = {};
  for (const c of current) {
    const p = previous.find((x) => x.group === c.group);
    deltas[c.group] = c.sets - (p?.sets ?? 0);
  }
  return deltas;
}

// --- Attia 4 pillars -------------------------------------------------------
// Peter Attia's weekly non-negotiables for longevity. Targets are fixed per
// week; when period ≠ "week" we normalize (target × periodDays/7) so the
// ring reads correctly on monthly/yearly views.
export type Pillar = {
  id: "z2" | "vo2" | "strength" | "stability";
  label: string;
  current: number;
  target: number;
  unit: string;
};

// Attia's "strength" pillar is heavy resistance work. Hyrox + athlete sessions
// are conditioning-forward even when they include loaded carries — counting
// them here inflates the ring and hides a genuine strength gap. Pure lifting
// categories only.
const STRENGTH_CATEGORIES = new Set<Category>(["strength", "hypertrophy", "split"]);
const STABILITY_CATEGORIES = new Set<Category>(["core", "stretching", "recovery"]);

export function computeAttiaPillars(
  sessions: Session[],
  period: Period,
  profile: Profile | null | undefined = null,
  today: Date = new Date()
): Pillar[] {
  const { from, to } = periodRange(period, today);
  const inPeriod = sessions.filter(
    (s) => s.finishedAt && s.date >= from && s.date <= to
  );
  const weeksInPeriod =
    period === "week" ? 1 :
    period === "month" ? 4 :
    period === "year" ? 52 :
    Math.max(1, Math.round((today.getTime() - new Date("2000-01-01").getTime()) / (7 * 86400000)));

  let z2Minutes = 0;
  let vo2Count = 0;
  let strengthCount = 0;
  let stabilityCount = 0;

  for (const s of inPeriod) {
    const intensity = s.category === "cardio" ? cardioIntensityForSession(s) : null;
    if (s.category === "cardio" && (intensity === "easy" || intensity === "moderate")) {
      // Z2 time: minutes from reps on easy/moderate cardio sessions.
      let fromPrescriptions = 0;
      for (const b of s.blocks ?? []) {
        for (const p of b.prescriptions ?? []) {
          fromPrescriptions +=
            parseMinutesFromReps(p.prescribedReps) * (p.prescribedSets ?? 1);
        }
      }
      // A session logged from Home's "I already did this" has no blocks at
      // all, so parsing prescriptions returned zero and an hour of Zone 2
      // counted as nothing against the pillar. Fall back to the session's
      // duration, which knows about planned minutes and category defaults.
      z2Minutes += fromPrescriptions > 0 ? fromPrescriptions : sessionDuration(s).minutes;
    }
    if (s.category === "cardio" && intensity === "hard") vo2Count++;
    if (STRENGTH_CATEGORIES.has(s.category)) strengthCount++;
    if (STABILITY_CATEGORIES.has(s.category)) stabilityCount++;
  }
  // Also unused `profile` reference prevented by the void expression.
  void profile;

  return [
    { id: "z2",        label: "Zone 2",    current: Math.round(z2Minutes),  target: 180 * weeksInPeriod, unit: "min" },
    { id: "vo2",       label: "VO2 max",   current: vo2Count,               target: 1 * weeksInPeriod,   unit: "sessions" },
    { id: "strength",  label: "Strength",  current: strengthCount,          target: 2 * weeksInPeriod,   unit: "sessions" },
    { id: "stability", label: "Stability", current: stabilityCount,         target: 2 * weeksInPeriod,   unit: "sessions" },
  ];
}

// --- Strength PRs ----------------------------------------------------------
// Pulls the latest benchmark value per tracked lift and (when there's a prior
// entry) the delta from the previous entry. Fuels the "PR board" on the
// Profile page.
export type PrRow = {
  type: BenchmarkType;
  label: string;
  unit: string;
  current: number;
  deltaFromPrevious: number | null; // null if only 1 entry
  lastDate: string;
  higherIsBetter: boolean;
};

const PR_PRIORITY: BenchmarkType[] = [
  "bench_1rm",
  "squat_1rm",
  "deadlift_1rm",
  "pullup_max",
  "ohp_1rm",
  "5k_time_sec",
];

export function computePrBoard(benchmarks: Benchmark[]): PrRow[] {
  const byType = new Map<BenchmarkType, Benchmark[]>();
  for (const b of benchmarks) {
    const arr = byType.get(b.type) ?? [];
    arr.push(b);
    byType.set(b.type, arr);
  }
  const rows: PrRow[] = [];
  for (const type of PR_PRIORITY) {
    const entries = byType.get(type);
    if (!entries || entries.length === 0) continue;
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    const previous = sorted.length > 1 ? sorted[sorted.length - 2] : null;
    const meta = BENCHMARK_META[type];
    rows.push({
      type,
      label: meta.label,
      unit: meta.unit,
      current: latest.value,
      deltaFromPrevious: previous ? latest.value - previous.value : null,
      lastDate: latest.date,
      higherIsBetter: meta.higherIsBetter,
    });
  }
  return rows;
}

