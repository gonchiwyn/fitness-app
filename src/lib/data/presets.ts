import type { PlannedDay } from "@/lib/types";

// Block preset — a 1-8 week training block with a clear intent. Presets are
// shared by the Plan tab's "Change block" modal and the standalone Plans
// library at /plans, so new blocks only need to be added here once.
//
// Durations per Galpin (real hypertrophy adaptation takes 5-6 weeks minimum,
// strength peaks want 6-8 with a real deload). Every preset holds 2x Zone 2
// minimum - Attia/Patrick's non-negotiable for aerobic maintenance and
// mortality prevention regardless of block focus.
//
// `name`: short, goal-driven (2-4 words). No jargon, no parens.
// `tagline`: one sentence, what you'll actually do each week.
// `days`: ordered priority - index 0 is the most important session, used
//         when the user picks fewer training days than the full pattern has.
// `defaultFrequency`: suggested days/week when applying. Also what the chip
//         picker pre-selects.
// `personal`: hidden from the public catalog + picker. Reveals only when a
//         consumer passes an opt-in flag. Used today for owner-authored
//         blocks that aren't ready to share; replaced by user-authored
//         blocks once in-app block creation ships.
export type BlockPreset = {
  name: string;
  tagline: string;
  focusName: string;
  durationWeeks: number;
  defaultFrequency: number;
  days: PlannedDay[];
  personal?: boolean;
  // Per-week overrides of the base `days` pattern, keyed by 1-indexed week
  // number. Weeks not listed use the base pattern. Lives on the preset (not
  // inline in applyPreset) so ANY week can be regenerated later — otherwise
  // the app writes these once at apply time and permanently forgets what a
  // given week was supposed to be, leaving no way to repair a week that
  // drifted onto the wrong dates.
  weekPatterns?: Record<number, PlannedDay[]>;
  // Optional companion practice shown alongside the block on Home. Declared
  // here rather than matched by block name in the UI, so adding a block that
  // wants breath work doesn't mean editing a string check in page.tsx.
  companion?: "breathing";
};

export const BLOCK_PRESETS: BlockPreset[] = [
  {
    name: "Beginner",
    tagline: "Build the habit. Full-body sessions + easy cardio.",
    focusName: "Beginner",
    durationWeeks: 4,
    defaultFrequency: 3,
    // Priority: 3 strength (hits every muscle each session) → cardio → mobility
    days: [
      { category: "split", templateId: "split_full_body" },
      { category: "split", templateId: "split_full_body" },
      { category: "split", templateId: "split_full_body" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "stretching" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    name: "Build muscle",
    tagline: "Push / Pull / Legs twice a week + Z2 cardio.",
    focusName: "Hypertrophy",
    durationWeeks: 6,
    defaultFrequency: 5,
    days: [
      { category: "split", templateId: "split_push" },
      { category: "split", templateId: "split_pull" },
      { category: "split", templateId: "split_legs" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "hypertrophy" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    name: "Get stronger",
    tagline: "Heavy bench, squat, deadlift. 8-week peak.",
    focusName: "Strength peak",
    durationWeeks: 8,
    defaultFrequency: 4,
    days: [
      { category: "strength", templateId: "strength_lower_a" },
      { category: "strength", templateId: "strength_upper_a" },
      { category: "strength", templateId: "strength_deadlift_day" },
      { category: "split", templateId: "split_arms" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    // 3-day full-body for time-constrained users. Galpin/Nippard: minimum
    // effective dose, hit every muscle 2-3× per week, 48h between hits. Plus
    // one Z2 as the aerobic floor you don't skip.
    name: "Minimalist",
    tagline: "3 full-body sessions + 1 Z2. Minimum effective dose.",
    focusName: "Minimalist",
    durationWeeks: 4,
    defaultFrequency: 3,
    days: [
      { category: "split", templateId: "split_full_body" },
      { category: "split", templateId: "split_full_body" },
      { category: "split", templateId: "split_full_body" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    // Body-composition block — hold strength (preserve muscle in a deficit)
    // with metabolic conditioning on top + aerobic base. Schoenfeld/Nippard:
    // strength is the single most important variable when cutting. Pair with
    // ~300-500 kcal daily deficit + 1.8-2.2 g/kg protein (not coded here).
    name: "Fat loss",
    tagline: "Strength + metabolic + Z2. Preserve muscle while leaning out.",
    focusName: "Fat loss",
    durationWeeks: 6,
    defaultFrequency: 5,
    days: [
      { category: "split", templateId: "split_push" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "split", templateId: "split_pull" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "split", templateId: "split_legs" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    name: "Cardio base",
    tagline: "Mostly Z2 running / biking + 2× strength maintenance.",
    focusName: "Cardio base",
    durationWeeks: 8,
    defaultFrequency: 5,
    days: [
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "strength" },
      { category: "strength" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    // Attia's own prescription for raising VO2 max + mortality metrics.
    // 2× VO2 (4×4 Norwegian) + 3× Z2 + 1× strength maintenance. Grounded in
    // the "going from low to below-average VO2 drops mortality ~50%" data.
    name: "VO2 + aerobic",
    tagline: "Attia's cardio recipe. 2× VO2, 3× Z2, 1 strength.",
    focusName: "VO2 + aerobic",
    durationWeeks: 8,
    defaultFrequency: 5,
    days: [
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "strength" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    // 6-week block: Hyrox engine on top of a real push/pull/legs week.
    //
    // The previous version claimed "push & pull preserved" and delivered one
    // push day — Thursday was hyrox_strength_pull, not a hypertrophy pull,
    // and there was no leg day at all. It also had no weekPatterns, so every
    // one of its six weeks was identical; the only "progression" was the
    // generic intensity wave. Rebuilt so both halves of the promise are real.
    //
    // Week shape (Mon→Sat, rest Sunday):
    //   Mon  sim      — the priority session, taken on the freshest day
    //   Tue  push     — chest/shoulders, the group Hyrox relegates hardest
    //   Wed  Z2       — aerobic floor + flush between the two hard leg days
    //   Thu  legs     — squat + hamstring; 72h clear of Monday's sled work
    //   Fri  pull     — back/biceps, low leg cost before Saturday
    //   Sat  engine   — long Z2 or VO2, 48h after legs
    // Concurrent-training rule (Galpin, Bare): never stack heavy lower-body
    // against hard running inside 24h. Nothing here does.
    //
    // Two things progress week to week — the Monday sim and the Saturday
    // engine. Everything else stays put so the lifting can actually add load.
    name: "Hybrid athlete",
    tagline: "Hyrox engine on a real push/pull/legs week. Sim gets harder weekly.",
    focusName: "Hybrid athlete",
    durationWeeks: 6,
    defaultFrequency: 6,
    days: [
      { category: "hyrox", templateId: "hyrox_sim_pairs" },
      { category: "split", templateId: "split_push" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "split", templateId: "split_legs" },
      { category: "split", templateId: "split_pull" },
      { category: "cardio", templateId: "nick_bare_long_run" },
    ],
    weekPatterns: {
      // W1-2 Build — paired stations, long Z2 on Saturday. Re-accumulate.
      1: [
        { category: "hyrox", templateId: "hyrox_sim_pairs" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "split", templateId: "split_legs" },
        { category: "split", templateId: "split_pull" },
        { category: "cardio", templateId: "nick_bare_long_run" },
        null,
      ],
      // Full station circuit from here — the race pattern, not pairs. And
      // Saturday starts alternating long run / 4x4 VO2 week by week rather
      // than switching over to VO2 and staying there. Hyrox is a 60-90 min
      // race: it needs the aerobic base AND the lactate buffer, and three
      // consecutive VO2 weeks is more than most people absorb on top of a
      // weekly sim. Alternating also means a 2-week run of this block still
      // gets one of each.
      2: [
        { category: "hyrox", templateId: "hyrox_sim_race" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "split", templateId: "split_legs" },
        { category: "split", templateId: "split_pull" },
        { category: "cardio", templateId: "attia_4x4_vo2" },
        null,
      ],
      // W3-4 Heavy — Wednesday Z2 becomes run-specific.
      3: [
        { category: "hyrox", templateId: "hyrox_sim_race" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "nick_bare_z2_run" },
        { category: "split", templateId: "split_legs" },
        { category: "split", templateId: "split_pull" },
        { category: "cardio", templateId: "nick_bare_long_run" },
        null,
      ],
      4: [
        { category: "hyrox", templateId: "hyrox_sim_race" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "nick_bare_z2_run" },
        { category: "split", templateId: "split_legs" },
        { category: "split", templateId: "split_pull" },
        { category: "cardio", templateId: "attia_4x4_vo2" },
        null,
      ],
      // W5 Peak — Monday is the timed benchmark. One real test, logged
      // against the Hyrox time so the block has a number at the end.
      5: [
        { category: "hyrox", templateId: "hyrox_sim_test" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "nick_bare_z2_run" },
        { category: "split", templateId: "split_legs" },
        { category: "split", templateId: "split_pull" },
        { category: "cardio", templateId: "attia_4x4_vo2" },
        null,
      ],
      // W6 Deload — ~50% volume off the peak (Galpin). One light skill sim
      // keeps the pattern, two Z2s hold the aerobic floor, lifting drops to
      // the one day that matters most for what this block protects.
      6: [
        { category: "hyrox", templateId: "hyrox_sim_pairs_light" },
        { category: "split", templateId: "split_push" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "stretching" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "recovery" },
        null,
      ],
    },
  },
  {
    name: "Longevity",
    tagline: "3 strength · 2 Z2 · 1 VO2 · 1 stretch. The Attia week.",
    focusName: "Longevity",
    durationWeeks: 8,
    defaultFrequency: 6,
    days: [
      { category: "strength" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "hypertrophy" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "strength" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "stretching" },
    ],
  },
  {
    // Fixed layout — phase-based template progression W1-2 vs W3-5 vs W6.
    // Sim day uses the "Station Blocks" variant by default — real Hyrox
    // equipment but held one station at a time. Thursday (short mid-week
    // sim) and Saturday (long run) added per Hunter McIntyre + Nick Bare.
    name: "Hyrox prep",
    tagline: "First-time Hyrox: learn → build → peak. Back-aware.",
    focusName: "Hyrox prep",
    durationWeeks: 6,
    defaultFrequency: 5,
    days: [
      { category: "hyrox", templateId: "hyrox_strength_pull" },
      { category: "hyrox", templateId: "hyrox_sim_pairs" },
      { category: "hyrox", templateId: "hyrox_strength_push" },
      { category: "hyrox", templateId: "hyrox_sim_short" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "nick_bare_long_run" },
    ],
    weekPatterns: {
      // W1-2 Learn — intro sim, easy engine, RDL instead of deadlift.
      1: [
        { category: "hyrox", templateId: "hyrox_strength_pull" },
        { category: "hyrox", templateId: "hyrox_sim_pairs_intro" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "hyrox", templateId: "hyrox_strength_push" },
        { category: "hyrox", templateId: "hyrox_engine_easy" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "recovery" },
      ],
      2: [
        { category: "hyrox", templateId: "hyrox_strength_pull" },
        { category: "hyrox", templateId: "hyrox_sim_pairs_intro" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "hyrox", templateId: "hyrox_strength_push" },
        { category: "hyrox", templateId: "hyrox_engine_easy" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "recovery" },
      ],
      // W3-4 fall through to the base pattern (full race sim).
      // W5 Peak — Tuesday becomes the timed benchmark. One real test.
      5: [
        { category: "hyrox", templateId: "hyrox_strength_pull" },
        { category: "hyrox", templateId: "hyrox_sim_test" },
        { category: "hyrox", templateId: "hyrox_strength_push" },
        { category: "hyrox", templateId: "hyrox_sim_short" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "cardio", templateId: "nick_bare_long_run" },
        { category: "recovery" },
      ],
      // W6 Deload — CNS recovery is the point (Galpin/Attia: ~50% volume cut
      // off a peak). ONE light skill sim keeps pattern specificity, two Z2s
      // hold the aerobic floor, everything else is mobility or recovery.
      // Friday deliberately is NOT hyrox_engine_easy — despite the name that
      // template prescribes 6 × 400 m intervals, a tempo day after a peak TT.
      6: [
        { category: "stretching" },
        { category: "hyrox", templateId: "hyrox_sim_pairs_light" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "stretching" },
        { category: "cardio", templateId: "attia_zone2_45" },
        { category: "recovery" },
        { category: "recovery" },
      ],
    },
  },
  {
    name: "Recovery week",
    tagline: "Mobility, easy Z2, no barbell. Reset the system.",
    focusName: "Recovery",
    durationWeeks: 1,
    defaultFrequency: 5,
    days: [
      { category: "stretching" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "stretching" },
      { category: "recovery" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "recovery" },
    ],
  },
  {
    // General surf conditioning — paddle strength, pop-up power, back-safe
    // legs. Used to be timed to a specific trip (auto-overrode a sailing
    // week) — generalized now so it's reusable any time surf fitness matters.
    name: "Surf training",
    tagline: "Paddle, pop-up, back-safe. General surf conditioning.",
    focusName: "Surf prep",
    companion: "breathing",
    durationWeeks: 6,
    defaultFrequency: 6,
    days: [
      { category: "athlete", templateId: "surf_paddle_push" },
      { category: "athlete", templateId: "surf_paddle_pull" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "athlete", templateId: "surf_legs" },
      { category: "athlete", templateId: "surf_pop_up_core" },
      { category: "cardio", templateId: "attia_zone2_45" },
    ],
  },
  {
    // Seven weeks away from Hyrox equipment, in the run-up to a race.
    //
    // The instinct is to call this maintenance. It isn't: for a March race
    // this window is half the remaining runway, and it is the half best
    // spent on the engine — running needs nothing, and station strength and
    // skill return in two or three weeks while aerobic base does not.
    //
    // So running leads, and the compromised-running session uses the free
    // race movements rather than machines. Travel mode is the block for
    // holding ground on a trip with no race behind it; this one is pointed
    // at a date.
    name: "Away base",
    tagline: "Seven weeks, no machines. Build the engine while you're away.",
    focusName: "Away base",
    durationWeeks: 7,
    defaultFrequency: 6,
    days: [
      { category: "hyrox", templateId: "hyrox_sim_road" },
      { category: "split", templateId: "split_push" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
      { category: "split", templateId: "split_pull" },
      { category: "cardio", templateId: "nick_bare_long_run" },
    ],
  },
  // ─── Personal blocks (hidden from public catalog + picker) ───
  // Visible only when a consumer passes the opt-in flag; owner-authored, not
  // meant for friends sharing the app. Will be replaced by user-authored
  // blocks when in-app creation ships.
  {
    personal: true,
    // 2-week bridge after a deload. Lower volume than the full Hybrid block
    // so the nervous system re-sensitizes; push day returns (if the previous
    // block relegated chest/shoulders), one sim re-tests the race pattern.
    name: "Re-entry bridge",
    tagline: "2 weeks to re-introduce push day + test the pattern post-deload.",
    focusName: "Re-entry bridge",
    durationWeeks: 2,
    defaultFrequency: 4,
    days: [
      { category: "split", templateId: "split_push" },
      { category: "hyrox", templateId: "hyrox_strength_pull" },
      { category: "cardio", templateId: "attia_zone2_45" },
      { category: "hyrox", templateId: "hyrox_sim_short" },
    ],
  },
  {
    personal: true,
    // 8-week maintenance block for extended travel (Uruguay, long trips).
    //
    // Was priority-ordered push / pull / legs / cardio at 3 days a week —
    // which, because patternForFrequency takes the first N, silently dropped
    // every cardio session. A travel block that deletes the one modality you
    // can do anywhere, with no gym, had it exactly backwards. Running leads
    // now; the gym days are what get cut if the week falls apart.
    name: "Travel mode",
    tagline: "Running base + push/pull/legs. Hold your fitness anywhere.",
    focusName: "Travel mode",
    durationWeeks: 8,
    defaultFrequency: 5,
    days: [
      { category: "cardio", templateId: "nick_bare_z2_run" },
      { category: "split", templateId: "split_push" },
      { category: "split", templateId: "split_legs" },
      { category: "split", templateId: "split_pull" },
      { category: "cardio", templateId: "nick_bare_long_run" },
      { category: "cardio", templateId: "attia_4x4_vo2" },
    ],
  },
];

// Return the catalog, optionally including personal (owner-only) blocks.
// Centralized so consumers don't each re-implement the filter.
export function visiblePresets(options?: { includePersonal?: boolean }): BlockPreset[] {
  const includePersonal = options?.includePersonal ?? false;
  return includePersonal ? BLOCK_PRESETS : BLOCK_PRESETS.filter((p) => !p.personal);
}

// Grouping for the Plan tab's picker modal and the /plans library.
// Peloton / Nike group programs by intent — users pick by WHY, not anatomy.
// A preset's focusName must appear in exactly one group's `items`; anything
// unlisted falls into "Specialty" via the consumer.
export const PRESET_GROUPS: { id: string; label: string; items: string[] }[] = [
  { id: "strength", label: "Strength", items: ["Hypertrophy", "Strength peak", "Minimalist", "Fat loss"] },
  { id: "endurance", label: "Endurance", items: ["Cardio base", "VO2 + aerobic"] },
  { id: "hybrid", label: "Hybrid / Athletic", items: ["Hybrid athlete", "Hyrox prep", "Away base", "Longevity"] },
  { id: "reset", label: "Reset", items: ["Beginner", "Recovery"] },
  { id: "specialty", label: "Specialty", items: ["Surf prep"] },
  { id: "personal", label: "Personal", items: ["Re-entry bridge", "Travel mode"] },
];

export function presetByFocusName(name: string): BlockPreset | undefined {
  return BLOCK_PRESETS.find((p) => p.focusName === name);
}

// URL-safe slug for /plans/[slug] routes — derived from focusName so links
// stay stable even if the display name changes.
export function presetSlug(preset: BlockPreset): string {
  return preset.focusName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function presetBySlug(slug: string): BlockPreset | undefined {
  return BLOCK_PRESETS.find((p) => presetSlug(p) === slug);
}

// "What next" recommender — maps a focus name to 2-3 blocks that make sense
// as the next phase. Logic follows classical periodization + guru consensus:
// hypertrophy → strength → hypertrophy; cardio → more cardio + VO2; hybrid
// stays hybrid with race/aesthetic swap-ins. "Again" (same block repeated) is
// a valid option — some adaptations take 2-3 cycles. First suggestion is the
// "safest next step"; later ones are variants.
const NEXT_BLOCK_MAP: Record<string, string[]> = {
  "Beginner": ["Hypertrophy", "Hybrid athlete", "Cardio base"],
  "Hypertrophy": ["Hypertrophy", "Strength peak", "Fat loss"],
  "Strength peak": ["Hypertrophy", "Hybrid athlete", "Recovery"],
  "Minimalist": ["Hypertrophy", "Minimalist", "Hybrid athlete"],
  "Fat loss": ["Hypertrophy", "Hybrid athlete", "Recovery"],
  "Cardio base": ["VO2 + aerobic", "Hybrid athlete", "Longevity"],
  "VO2 + aerobic": ["Cardio base", "Hybrid athlete", "Longevity"],
  "Hybrid athlete": ["Away base", "Hyrox prep", "Hybrid athlete"],
  "Hyrox prep": ["Hybrid athlete", "Hyrox prep", "Recovery"],
  // Coming off the away block you are back with equipment and closer to the
  // race, so the specific work comes first.
  "Away base": ["Hyrox prep", "Hybrid athlete", "Recovery"],
  "Longevity": ["Longevity", "Hypertrophy", "VO2 + aerobic"],
  "Recovery": ["Hypertrophy", "Hybrid athlete", "Cardio base"],
  "Surf prep": ["Surf prep", "Hybrid athlete", "Recovery"],
  // Personal blocks route back to public ones (so the end-of-block prompt
  // never re-suggests a personal block unless the owner is actively viewing).
  "Re-entry bridge": ["Hybrid athlete", "Hyrox prep", "Hypertrophy"],
  "Travel mode": ["Hybrid athlete", "Hypertrophy", "Hyrox prep"],
};

export function nextBlockSuggestions(focusName: string): BlockPreset[] {
  const focuses = NEXT_BLOCK_MAP[focusName] ?? ["Hybrid athlete", "Hypertrophy", "Recovery"];
  return focuses
    .map((f) => BLOCK_PRESETS.find((p) => p.focusName === f))
    .filter((p): p is BlockPreset => !!p);
}
