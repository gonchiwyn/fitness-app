export const CATEGORIES = [
  "crossfit",
  "hyrox",
  "surf",
  "stretching",
  "athlete",
  "strength",
  "hypertrophy",
  "burn",
  "recovery",
  "beach",
  "cardio",
  "core",
  "split",
  "test",
  "sport",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  crossfit: "CrossFit",
  hyrox: "Hyrox",
  surf: "Surf",
  stretching: "Stretching",
  athlete: "Athlete",
  strength: "Strength",
  hypertrophy: "Hypertrophy",
  burn: "Burn",
  recovery: "Recovery",
  beach: "Beach",
  cardio: "Cardio",
  core: "Core",
  split: "Split",
  test: "Test",
  sport: "Sport",
};

// Chip label given a category + optional locked template. Prefers a
// template-derived short (Push, Pull, Z2, VO2, DL, …) so a PPL week
// doesn't just say "Splt / Splt / Splt / Splt". Falls back to the
// category short. Kept ≤4 chars so it fits in ~30px content width.
export function chipShortLabel(
  category: Category,
  templateId?: string
): string {
  if (templateId) {
    const t = TEMPLATE_SHORT[templateId];
    if (t) return t;
  }
  return CATEGORY_SHORT[category];
}

const TEMPLATE_SHORT: Record<string, string> = {
  split_push: "Push",
  split_pull: "Pull",
  split_legs: "Legs",
  split_chest: "Chst",
  split_back: "Back",
  split_shoulders: "Shld",
  split_arms: "Arms",
  split_full_body: "Full",
  attia_zone2_45: "Z2",
  attia_4x4_vo2: "VO2",
  strength_upper_a: "Uppr",
  strength_lower_a: "Lowr",
  strength_deadlift_day: "DL",
};

// Short labels for cramped surfaces (the 7-day week strip).
// ≤4 chars — the chip content area is ~30px wide at 375px viewport.
// Anything longer will get an ellipsis, which looks worse than a
// well-chosen abbreviation.
export const CATEGORY_SHORT: Record<Category, string> = {
  crossfit: "XFit",
  hyrox: "Hyrx",
  surf: "Surf",
  stretching: "Mob", // mobility
  athlete: "Athl",
  strength: "Strg",
  hypertrophy: "Hypr",
  burn: "Burn",
  recovery: "Rcov",
  beach: "Bch",
  cardio: "Card",
  core: "Core",
  split: "Splt",
  test: "Test",
  sport: "Sprt",
};

export const CATEGORY_BLURBS: Record<Category, string> = {
  crossfit: "Mixed modal — strength + metcon",
  hyrox: "Run + functional stations",
  surf: "Paddle power, rotation, balance",
  stretching: "Full-body mobility flow",
  athlete: "Power, agility, multi-plane",
  strength: "Heavy compounds, low rep",
  hypertrophy: "Volume + time under tension",
  burn: "High-intensity fat burn",
  recovery: "Easy aerobic + mobility",
  beach: "Aesthetic — arms, chest, core",
  cardio: "Zone 2 or intervals",
  core: "3-part Galpin protection + abs",
  split: "Bro split — pick your day (push/pull/legs/chest/back/etc.)",
  test: "Benchmark day — 1RMs, hangs, jumps, Cooper run",
  sport: "Log outside movement — tennis, football, swim, ski",
};

export const CATEGORY_DURATION: Record<Category, number> = {
  crossfit: 60,
  hyrox: 60,
  surf: 45,
  stretching: 25,
  athlete: 50,
  strength: 60,
  hypertrophy: 55,
  burn: 35,
  recovery: 30,
  beach: 45,
  cardio: 40,
  core: 25,
  split: 55,
  test: 75,
  sport: 60,
};

export type WarmupTarget = "lower_back" | "hip" | "shoulder" | "general";
export type Equipment =
  | "bodyweight"
  | "barbell"
  | "dumbbell"
  | "kettlebell"
  | "band"
  | "rower"
  | "bike"
  | "ski_erg"
  | "sled"
  | "box"
  | "pullup_bar"
  | "rings"
  | "machine"
  | "foam_roller"
  | "mat";

export type Pattern =
  | "squat"
  | "hinge"
  | "push"
  | "pull"
  | "carry"
  | "lunge"
  | "core"
  | "rotation"
  | "conditioning"
  | "mobility"
  | "plyometric";

// Core function tags (Galpin's 3 + a couple)
// anti_extension: dead bug, plank, ab wheel — resist spine extending
// anti_rotation: Pallof press, suitcase carry — resist twist
// anti_lateral_flexion: side plank, single-arm carry — resist sideways flex
// rotation: med ball throws, woodchop — produce twist
// isolation: crunches, leg raises — aesthetic focus, not protective
export type CoreFunction =
  | "anti_extension"
  | "anti_rotation"
  | "anti_lateral_flexion"
  | "rotation"
  | "isolation";

export type Exercise = {
  id: string;
  name: string;
  pattern: Pattern;
  muscles: string[];
  equipment: Equipment[];
  weighted: boolean;
  cues?: string[];
  // 2-3 sentence how-to for complex or uncommon movements.
  // Not shown by default — user taps "How to →" to expand.
  howTo?: string;
  warmupTarget?: WarmupTarget;
  coreFunction?: CoreFunction;
};

export type Scheme = "straight" | "amrap" | "emom" | "circuit" | "for_time" | "tabata" | "intervals";

export type Prescription = {
  exerciseId: string;
  sets: number;
  reps: string;
  rest?: string;
  rpe?: number;
  loadHint?: string;
  notes?: string;
  // Rotation pool: if set, generator picks ONE exerciseId from this list per session.
  // Same day/seed = same pick, so it's stable within a session but varies day-to-day.
  // Anchor exercises leave this undefined; accessories use pools for variety.
  pool?: string[];
};

export type Block = {
  id: string;
  title: string;
  scheme?: string;
  note?: string;
  prescriptions: Prescription[];
};

export type CoachInfluence = "galpin" | "attia" | "huberman" | "patrick" | "hemsworth" | "general";

export type Workout = {
  id: string;
  category: Category;
  name: string;
  date: string;
  estimatedDurationMin: number;
  blocks: Block[];
  seed: number;
  philosophy?: string;
  influences?: CoachInfluence[];
  modifiers?: WorkoutModifiers;
  phase?: CyclePhase;
};

export type LoggedSet = {
  weight?: number;
  reps?: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  completed: boolean;
};

export type LoggedPrescription = {
  exerciseId: string;
  prescribedSets: number;
  prescribedReps: string;
  rpe?: number;
  rest?: string;
  loadHint?: string;
  prescriptionNotes?: string;
  sets: LoggedSet[];
  notes?: string;
  // Autoreg capture: how the top working set actually felt + what it weighed.
  // Only prompted for TRACKED_LIFTS (bench/squat/DL/OHP/pull-up/dip). Feeds the
  // "last time 60kg @ 7, try 62.5" nudge on the next session.
  actualRpe?: number;
  actualTopSetWeight?: number;
};

export type LoggedBlock = {
  title: string;
  scheme?: string;
  note?: string;
  prescriptions: LoggedPrescription[];
};

// User's post-workout rating — how did it feel?
// Feeds the auto-regulation logic that adjusts next week's loads.
export type SessionRating = "easy" | "normal" | "hard";

export type Session = {
  id?: number;
  workoutId: string;
  category: Category;
  name: string;
  date: string;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  rating?: SessionRating;      // asked after "I did this ✓"
  philosophy?: string;
  influences?: CoachInfluence[];
  modifiers?: WorkoutModifiers;
  phase?: CyclePhase;
  // Focus block name at the time this session was saved. Used by the history
  // calendar to color consecutive days inside the same block the same shade,
  // so "2 months of Hypertrophy" reads as one continuous stripe.
  focusName?: string;
  // Optional: for the "Sport" category — tennis, football, swim etc.
  // Free-text so users aren't boxed in.
  sportName?: string;
  // Optional: for cardio sessions — the km the user actually covered. Prescriptions
  // are usually time-based ("45 min Z2") so km can't be inferred. Asked on finish.
  actualKm?: number;
  // Minutes this session was BUILT for — the generator's own figure, after
  // the user's time modifier. Not a measurement: nothing times a workout.
  // It used to be computed and then dropped on the way into the session, so
  // every duration statistic fell back to a flat 45-minute guess.
  estimatedDurationMin?: number;
  blocks: LoggedBlock[];
};

// Per-week override on top of the base WeeklyPlan. Lets the user say
// "just for THIS week Saturday is Pull" without changing the recurring
// pattern for future weeks.
export type WeekOverride = {
  id?: number;
  weekStartDate: string; // yyyy-MM-dd of the Monday
  days: PlannedDay[];
  updatedAt: number;
};

// A finished focus block — archived on completion / ended / switched-out so
// the Profile page can render a "badge wall" of what the athlete has done.
// Minimal fields: enough to recognize the block + count what happened inside.
export type CompletedBlock = {
  id?: number;
  name: string;              // "Hyrox prep", "Beginner", ...
  startedAt: string;         // yyyy-MM-dd
  finishedAt: string;        // yyyy-MM-dd of archival
  durationWeeks: number;     // intended duration
  endedEarly: boolean;       // true if archived before completing
  sessionsLogged: number;    // finished sessions whose date falls in the window
};

// End-of-week self-report. Every field maps to a specific generator
// adjustment — no open-ended text because nothing would consume it.
export type WeeklyReview = {
  id?: number;
  weekEndDate: string; // yyyy-MM-dd of the Sunday it covers
  focusName?: string;
  weekInBlock?: number;
  energy: 1 | 2 | 3 | 4 | 5; // 1 = drained, 5 = charged
  sleep: "poor" | "ok" | "good";
  hardExerciseIds: string[];
  easyExerciseIds: string[];
  liftProgression: { liftId: LiftId; result: "beat" | "hit" | "missed" }[];
  bodyFlags: RehabZone[]; // areas nagging this week
  createdAt: number;
};

export type Sex = "male" | "female" | "other" | "prefer_not_to_say";
export type Experience = "beginner" | "intermediate" | "advanced";

// Per-category proficiency level. You might be Pro at lifting but Starter at Hyrox.
export type Level = "starter" | "comfortable" | "pro";

export const LEVEL_LABELS: Record<Level, string> = {
  starter: "Starter",
  comfortable: "Comfortable",
  pro: "Pro",
};

export const LEVEL_BLURBS: Record<Level, string> = {
  starter: "New to this — simpler, gentler sessions",
  comfortable: "Standard sessions across the range",
  pro: "Advanced sessions, complex movements, higher volume",
};

export const GOALS = [
  "longevity",
  "aesthetic",
  "strength",
  "athletic_performance",
  "endurance",
  "fat_loss",
  "general_fitness",
] as const;
export type Goal = (typeof GOALS)[number];

export const GOAL_LABELS: Record<Goal, string> = {
  longevity: "Longevity & healthspan",
  aesthetic: "Look better",
  strength: "Get stronger",
  athletic_performance: "Athletic performance",
  endurance: "Endurance",
  fat_loss: "Fat loss",
  general_fitness: "General fitness",
};

export const GOAL_BLURBS: Record<Goal, string> = {
  longevity: "Live well into your 80s. Zone 2, VO2 max, strength to prevent falls.",
  aesthetic: "Build muscle, keep body fat moderate. Hypertrophy-biased.",
  strength: "Big bench, squat, deadlift. Lower reps, heavier loads.",
  athletic_performance: "Jump higher, run faster, change direction. Power + speed.",
  endurance: "Run further, bike longer. Z2 base + harder intervals.",
  fat_loss: "Caloric burn, mixed-modal conditioning, lean-out protocols.",
  general_fitness: "Balanced week — a bit of everything, nothing extreme.",
};

export type LiftId =
  | "bench_press"
  | "weighted_pullup"
  | "weighted_dip"
  | "back_squat"
  | "deadlift"
  | "overhead_press";

export const TRACKED_LIFTS: { id: LiftId; label: string }[] = [
  { id: "bench_press", label: "Bench press" },
  { id: "back_squat", label: "Back squat" },
  { id: "deadlift", label: "Deadlift" },
  { id: "weighted_pullup", label: "Weighted pull-up" },
  { id: "weighted_dip", label: "Weighted dip" },
  { id: "overhead_press", label: "Overhead press" },
];

export type LiftMax = {
  weight: number;
  reps: number;
};

export type Maxes = Partial<Record<LiftId, LiftMax>>;

export type RunBenchmark = {
  distanceKm: number;
  timeMinutes: number;
};

// ============================================================
// MODIFIERS — apply at generation time to adapt the workout
// ============================================================
// 3 modes — a gut choice, not a slider. Each shifts multiple dials at once.
export type Intensity = "easy" | "normal" | "push";

export const INTENSITY_LABELS: Record<Intensity, { label: string; sub: string }> = {
  easy: { label: "Easy", sub: "lighter, shorter rest" },
  normal: { label: "Normal", sub: "as planned" },
  push: { label: "Push", sub: "heavier, chase RPE 9" },
};

export const EQUIPMENT_PRESETS = [
  "full_gym",
  "home_gym",
  "hotel",
  "beach",
  "bodyweight_only",
  "custom",
] as const;
export type EquipmentPreset = (typeof EQUIPMENT_PRESETS)[number];

export const EQUIPMENT_PRESET_LABELS: Record<EquipmentPreset, string> = {
  full_gym: "Full gym",
  home_gym: "Home gym",
  hotel: "Hotel / travel",
  beach: "Beach / outdoor",
  bodyweight_only: "Bodyweight only",
  custom: "Custom",
};

export const EQUIPMENT_PRESET_INCLUDES: Record<EquipmentPreset, Equipment[]> = {
  full_gym: ["bodyweight", "barbell", "dumbbell", "kettlebell", "band", "rower", "bike", "ski_erg", "sled", "box", "pullup_bar", "rings", "machine", "foam_roller", "mat"],
  home_gym: ["bodyweight", "dumbbell", "kettlebell", "band", "pullup_bar", "mat", "foam_roller", "box"],
  hotel: ["bodyweight", "dumbbell", "band", "mat"],
  beach: ["bodyweight", "band", "mat"],
  bodyweight_only: ["bodyweight", "mat"],
  custom: [],
};

export type RehabZone = "shoulder" | "knee" | "lower_back" | "elbow" | "hip" | "neck";

export const REHAB_ZONE_LABELS: Record<RehabZone, string> = {
  shoulder: "Shoulder",
  knee: "Knee",
  lower_back: "Lower back",
  elbow: "Elbow",
  hip: "Hip",
  neck: "Neck",
};

export type WorkoutModifiers = {
  timeMinutes?: number;
  equipmentPreset?: EquipmentPreset;
  equipmentAvailable?: Equipment[];
  intensity?: Intensity;
  rehab?: RehabZone;
  templateId?: string;
  // One-off override for this session's core block. Doesn't touch the
  // profile default — next session picks up profile.coreFocus again.
  coreFocus?: CoreFocus;
};

// ============================================================
// BENCHMARKS — periodic tests you retest every 6-8 weeks
// ============================================================
export const BENCHMARK_TYPES = [
  "bench_1rm",
  "squat_1rm",
  "deadlift_1rm",
  "ohp_1rm",
  "pullup_max",
  "dead_hang_sec",
  "broad_jump_cm",
  "vertical_jump_cm",
  "farmer_carry_sec",
  "cooper_12min_m",
  "5k_time_sec",
  "plank_sec",
  "hyrox_time_sec",
] as const;
export type BenchmarkType = (typeof BENCHMARK_TYPES)[number];

export type BenchmarkMeta = {
  label: string;
  unit: string;
  higherIsBetter: boolean;
  group: "strength" | "power" | "endurance" | "hybrid" | "mobility";
  description: string;
  // "duration" → store seconds but render + input as mm:ss (or h:mm:ss over an hour).
  // Omitted → plain numeric display with the unit suffix.
  format?: "duration";
};

// Which benchmark does a given exercise map to when used in a Test-category workout?
export const EXERCISE_TO_BENCHMARK: Record<string, BenchmarkType> = {
  bench_press: "bench_1rm",
  back_squat: "squat_1rm",
  deadlift: "deadlift_1rm",
  overhead_press: "ohp_1rm",
  pullup: "pullup_max",
  weighted_pullup: "pullup_max",
  chinup: "pullup_max",
  broad_jump: "broad_jump_cm",
  seated_box_jump: "vertical_jump_cm",
  box_jump: "vertical_jump_cm",
  farmer_carry: "farmer_carry_sec",
  run: "cooper_12min_m",
  plank: "plank_sec",
};

export const BENCHMARK_META: Record<BenchmarkType, BenchmarkMeta> = {
  bench_1rm: { label: "Bench press 1RM", unit: "kg", higherIsBetter: true, group: "strength", description: "Max weight × 1 rep" },
  squat_1rm: { label: "Back squat 1RM", unit: "kg", higherIsBetter: true, group: "strength", description: "Max weight × 1 rep" },
  deadlift_1rm: { label: "Deadlift 1RM", unit: "kg", higherIsBetter: true, group: "strength", description: "Max weight × 1 rep" },
  ohp_1rm: { label: "Overhead press 1RM", unit: "kg", higherIsBetter: true, group: "strength", description: "Strict press, no leg drive" },
  pullup_max: { label: "Max strict pull-ups", unit: "reps", higherIsBetter: true, group: "strength", description: "Dead hang start, chin over bar, unbroken" },
  dead_hang_sec: { label: "Dead hang", unit: "sec", higherIsBetter: true, group: "strength", description: "Passive hang, straight arms, feet off ground" },
  broad_jump_cm: { label: "Broad jump", unit: "cm", higherIsBetter: true, group: "power", description: "Standing, both feet, distance from take-off line" },
  vertical_jump_cm: { label: "Vertical jump", unit: "cm", higherIsBetter: true, group: "power", description: "Reach standing vs reach at jump apex" },
  farmer_carry_sec: { label: "Farmer carry (bodyweight × 2)", unit: "sec", higherIsBetter: true, group: "strength", description: "Hold heaviest DBs/KBs = your bodyweight, walk or stand, longest time" },
  cooper_12min_m: { label: "Cooper 12-min run", unit: "m", higherIsBetter: true, group: "endurance", description: "Distance covered in 12 minutes at max sustainable pace" },
  "5k_time_sec": { label: "5k time", unit: "time", higherIsBetter: false, group: "endurance", description: "Best 5km run time", format: "duration" },
  plank_sec: { label: "Plank hold", unit: "sec", higherIsBetter: true, group: "strength", description: "Straight line, elbows under shoulders, no sagging" },
  hyrox_time_sec: { label: "Hyrox finish time", unit: "time", higherIsBetter: false, group: "hybrid", description: "8×1000m run + 8 stations (ski, sled push/pull, burpee broad jump, row, farmer carry, lunges, wall balls). Record race or race-pattern time trial.", format: "duration" },
};

export type Benchmark = {
  id?: number;
  date: string;      // yyyy-MM-dd
  type: BenchmarkType;
  value: number;
  notes?: string;
};

// 7-element array, index 0 = Monday, 6 = Sunday
// null means "rest day"
// PlannedDay can lock a specific template within the category, or leave it for rotation.
export type PlannedDay = {
  category: Category;
  templateId?: string;
} | null;

export type WeeklyPlan = {
  id: "me";
  // Stored as PlannedDay[]. Old format (Category string) is migrated at read time.
  days: PlannedDay[];
};

// Backward-compat normalizer: old data stored bare Category strings
export function normalizePlannedDay(d: unknown): PlannedDay {
  if (d === null || d === undefined) return null;
  if (typeof d === "string") return { category: d as Category };
  if (typeof d === "object" && d !== null && "category" in d) return d as PlannedDay;
  return null;
}

export const DAY_LABELS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_LABELS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

// Convert JS Date.getDay() (0=Sun..6=Sat) to plan index (0=Mon..6=Sun)
export function dateToPlanIndex(d: Date): number {
  const js = d.getDay();
  return (js + 6) % 7;
}

export type Profile = {
  id: "me";
  name: string;
  units: "kg" | "lb";
  focusAreas: WarmupTarget[];
  age?: number;
  heightCm?: number;
  weightKg?: number;
  sex?: Sex;
  experience?: Experience;
  workoutHistory?: string;
  injuryHistory?: string;
  goals?: Goal[];
  maxes?: Maxes;
  runBenchmark?: RunBenchmark;
  defaultEquipment?: EquipmentPreset;
  coreFocus?: CoreFocus;
  otherCommitments?: string;
  currentGoal?: string;
  levels?: Partial<Record<Category, Level>>;
  // Periodization — 4-week wave: base → +3% → +6% → deload
  periodizationEnabled?: boolean;
  programStartDate?: string;
  // Named focus block (e.g. "Hypertrophy month", "Cardio base") — the last preset
  // the user applied. Surfaces on Home as an anchor: "Focus: Hypertrophy · Week 2 of 4"
  currentFocus?: {
    name: string;
    startedAt: string;   // yyyy-MM-dd
    durationWeeks: number;
    // When set, the block is paused: week counter + phase calc freeze at this
    // date. On resume, startedAt is shifted forward by (resumeDate - pausedAt)
    // so the block picks up exactly where it was. Use for travel, illness, etc.
    pausedAt?: string;   // yyyy-MM-dd
  };
  // Currently-active issues — drives injury swaps in the generator.
  // Text `injuryHistory` above is just context/description.
  activeConcerns?: RehabZone[];
  // Chronic lumbar care — always-on emphasis without blanket swaps.
  // Caps intensity on hinge/squat, always includes glute activation in warmup.
  // Does NOT swap back squat / OHP wholesale.
  chronicLumbarCare?: boolean;
  onboarded?: boolean;
  // User explicitly chose "Skip for now" during onboarding. Prevents the
  // Home-mount redirect from re-pushing them to /onboarding every open.
  // They can still complete setup via the "Finish setup" pill.
  onboardingDismissed?: boolean;
  // User dismissed the "Finish setup" pill on Home. Still accessible from
  // Profile → Settings, just not in the user's face every session.
  setupPillDismissed?: boolean;
};

export type CyclePhase = {
  weekInCycle: number;
  label: string;
  description: string;
  intensityMultiplier: number;
  setAdjustment: number;
};

// "Effective today" for a focus block. When paused, time stops: week counter,
// phase label, Home indicator all freeze at pausedAt. Resume shifts startedAt
// so the block picks up exactly where it was.
export function effectiveFocusToday(
  focus: NonNullable<Profile["currentFocus"]> | undefined,
  realToday: Date = new Date()
): Date {
  if (focus?.pausedAt) return new Date(focus.pausedAt + "T00:00:00");
  return realToday;
}

// Galpin-style block wave: Accumulation → Intensification → Realization → Deload.
// Applied always when a focus block is active — this is how programs actually work.
// Wave adapts to block duration: last week is always Deload, second-to-last is
// Realization, first third is Accumulation, the middle is Intensification.
// Parse a yyyy-MM-dd string as LOCAL midnight. `new Date("2026-10-20")`
// parses as UTC midnight, which in any negative-offset timezone (the
// Americas) lands on the PREVIOUS calendar day locally — that produced an
// off-by-one week number between surfaces that used the bare constructor
// and surfaces that appended "T00:00:00". Every date-only string in the app
// goes through here.
export function parseDateOnly(s: string): Date {
  return new Date(s + "T00:00:00");
}

// Whole calendar days between two dates, ignoring time-of-day and DST.
// Mirrors date-fns differenceInCalendarDays without the import (types.ts is
// dependency-free on purpose).
function calendarDaysBetween(later: Date, earlier: Date): number {
  const a = new Date(later.getFullYear(), later.getMonth(), later.getDate());
  const b = new Date(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

// Week number within a block, 1-indexed, for a given day. NOT clamped to the
// block duration — callers rely on `weekNum > durationWeeks` to detect a
// finished block. Single source of truth: Home, Plan, and the workout header
// all call this so they can't drift apart.
export function blockWeekNumber(
  startDate: string,
  today: Date = new Date()
): number {
  const daysSince = Math.max(0, calendarDaysBetween(today, parseDateOnly(startDate)));
  return Math.floor(daysSince / 7) + 1;
}

// Is a block finished? Finishing is an EVENT, not a date: a block is done
// when its calendar window closes OR when every remaining planned session in
// its final week has been logged. Deriving it from the calendar alone left
// the user who ticked off the last workout on Sunday night staring at a
// "last week of X" banner and a Next-up card projecting a pattern the block
// no longer covered.
//
// `finalWeekDays` is the CURRENT week's resolved day array (week override if
// one exists, otherwise the base plan). `hasFinishedSession` answers, for a
// Mon=0 day index in that week, whether a finished session exists on it.
// Shared by Home and Plan so the two can't disagree about whether a block is
// over — exactly the kind of mismatch that makes the app feel broken.
export function isBlockComplete(
  focus: NonNullable<Profile["currentFocus"]> | null | undefined,
  finalWeekDays: PlannedDay[] | null | undefined,
  todayIdx: number,
  hasFinishedSession: (dayIdx: number) => boolean,
  today: Date = new Date()
): boolean {
  if (!focus || focus.pausedAt) return false;
  const weekNum = blockWeekNumber(focus.startedAt, today);
  if (weekNum > focus.durationWeeks) return true;
  if (weekNum !== focus.durationWeeks) return false;
  if (!finalWeekDays) return false;
  // Days before today don't count — a skipped Tuesday shouldn't hold the
  // block open forever.
  return finalWeekDays.every(
    (day, i) => i < todayIdx || !day || hasFinishedSession(i)
  );
}

export type PhaseLabel = "Build" | "Heavy" | "Peak" | "Deload";

// The phase a given week of a block falls in, by week number rather than by
// date. getBlockPhase answers "what phase is today", which can't draw the
// shape of a block you haven't reached yet. Shared so the Plan outline and
// Home's load wave can't disagree about where Peak sits.
export function phaseLabelForWeek(w: number, durationWeeks: number): PhaseLabel {
  const weeksLeft = durationWeeks - w;
  if (durationWeeks <= 1 || weeksLeft === 0) return "Deload";
  if (weeksLeft === 1 && durationWeeks >= 3) return "Peak";
  if (w > Math.ceil(durationWeeks / 3)) return "Heavy";
  return "Build";
}

// Relative training load per phase, 0-1. Drives the bar heights in Home's
// block wave — the point of the graphic is that you can see the deload
// coming and see that Peak is the tall one.
export const PHASE_LOAD: Record<PhaseLabel, number> = {
  Build: 0.55,
  Heavy: 0.8,
  Peak: 1,
  Deload: 0.28,
};

export type BlockStartWhen = "today" | "next-monday";

// When should a block the user just picked actually begin?
//
// Blocks are anchored to Monday, so starting one always meant "week 1 is the
// calendar week you're standing in". Pick a block on a Sunday evening and you
// got a week 1 that was already over — six of its seven days in the past —
// and week 2 began the next morning. The honest answer on most of those days
// is "this starts Monday", but the app can't just always say that either: pick
// a block on Tuesday and you want to train Tuesday, not wait six days.
//
// So: start now if at least half of this week's sessions are still ahead of
// you, otherwise start Monday. Measured against the pattern's own session
// count rather than the frequency number, so a pattern that rests mid-week
// is judged on the days it actually uses. The user can always override — this
// only picks which option is preselected.
export function suggestedBlockStart(
  weekPattern: PlannedDay[],
  todayIdx: number
): BlockStartWhen {
  if (todayIdx <= 0) return "today";
  const planned = weekPattern.filter(Boolean).length;
  if (planned === 0) return "today";
  const remaining = weekPattern.slice(todayIdx).filter(Boolean).length;
  return remaining * 2 >= planned ? "today" : "next-monday";
}

export function getBlockPhase(
  startDate: string,
  durationWeeks: number,
  today: Date = new Date()
): CyclePhase {
  const weekInBlock = Math.min(durationWeeks, blockWeekNumber(startDate, today));
  const weeksLeft = durationWeeks - weekInBlock;

  const ACCUMULATION: Omit<CyclePhase, "weekInCycle"> = {
    label: "Build",
    description: "Build volume tolerance. Reps moderate, add sets. Not the peak week.",
    intensityMultiplier: 1.0,
    setAdjustment: 0,
  };
  const INTENSIFICATION: Omit<CyclePhase, "weekInCycle"> = {
    label: "Heavy",
    description: "Load creeps up, reps drop slightly. Push harder, moderate volume.",
    intensityMultiplier: 1.05,
    setAdjustment: 0,
  };
  const REALIZATION: Omit<CyclePhase, "weekInCycle"> = {
    label: "Peak",
    description: "Peak week — biggest loads, one extra set on main lifts. Chase PRs.",
    intensityMultiplier: 1.08,
    setAdjustment: 1,
  };
  const DELOAD: Omit<CyclePhase, "weekInCycle"> = {
    label: "Deload",
    description: "Cut intensity ~15% and a set. CNS recovery — necessary, not optional.",
    intensityMultiplier: 0.85,
    setAdjustment: -1,
  };

  // Recovery-length blocks (1w) are pure deload.
  if (durationWeeks <= 1) return { ...DELOAD, weekInCycle: weekInBlock };
  // Final week is always deload.
  if (weeksLeft === 0) return { ...DELOAD, weekInCycle: weekInBlock };
  // Second-to-last is realization — unless the block is only 2 weeks
  // (then treat as accumulation → deload).
  if (weeksLeft === 1 && durationWeeks >= 3)
    return { ...REALIZATION, weekInCycle: weekInBlock };
  // First third is accumulation.
  if (weekInBlock <= Math.ceil(durationWeeks / 3))
    return { ...ACCUMULATION, weekInCycle: weekInBlock };
  // Middle is intensification.
  return { ...INTENSIFICATION, weekInCycle: weekInBlock };
}

// Legacy — kept for callers that don't know about focus blocks yet.
// Runs a fixed 4-week Base→Build→Peak→Deload wave from a program start date.
export function getCurrentCyclePhase(startDate: string, today: Date = new Date()): CyclePhase {
  const start = new Date(startDate + "T00:00:00");
  const daysSince = Math.max(0, Math.floor((today.getTime() - start.getTime()) / 86400000));
  const weeksSince = Math.floor(daysSince / 7);
  const weekInCycle = (weeksSince % 4) + 1;
  const PHASES: Record<number, Omit<CyclePhase, "weekInCycle">> = {
    1: { label: "Base", description: "Establish baseline volume + intensity", intensityMultiplier: 1.0, setAdjustment: 0 },
    2: { label: "Build", description: "+3% intensity — slightly heavier than last week", intensityMultiplier: 1.03, setAdjustment: 0 },
    3: { label: "Peak", description: "+6% intensity, +1 set on main lifts — biggest week", intensityMultiplier: 1.06, setAdjustment: 1 },
    4: { label: "Deload", description: "Cut intensity 15%, reduce a set — CNS recovery", intensityMultiplier: 0.85, setAdjustment: -1 },
  };
  return { ...PHASES[weekInCycle], weekInCycle };
}

export type CoreFocus = "off" | "protection" | "aesthetic" | "both";

export const CORE_FOCUS_LABELS: Record<CoreFocus, string> = {
  off: "Off",
  protection: "Protection (Galpin 3-part)",
  aesthetic: "Aesthetic abs",
  both: "Both — protection + aesthetic",
};

export const CORE_FOCUS_DESCRIPTIONS: Record<CoreFocus, string> = {
  off: "No core block added.",
  protection: "Galpin-style: rotates anti-extension, anti-rotation, anti-lateral-flexion across days. Protects the lumbar.",
  aesthetic: "Visual abs focus — hanging leg raises, crunches, isolation.",
  both: "Two protection moves + one aesthetic move per session.",
};
