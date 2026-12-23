import type { Category, Block, CoachInfluence, Level } from "../types";

export type Template = {
  id: string;
  category: Category;
  name: string;
  description: string;
  philosophy?: string;
  influences?: CoachInfluence[];
  // complexity: which level of user this session suits.
  // starter templates are shown to starter+comfortable users
  // comfortable templates are shown to everyone
  // pro templates are shown only to comfortable+pro users
  complexity?: Level;
  blocks: Omit<Block, "id">[];
};

export function isTemplateAtLevel(t: Template, userLevel: Level): boolean {
  const c = t.complexity ?? "comfortable";
  if (userLevel === "starter") return c !== "pro";
  if (userLevel === "pro") return c !== "starter";
  return true; // comfortable sees all
}

export const TEMPLATES: Template[] = [
  // ============ STRENGTH ============
  {
    id: "strength_upper_a",
    category: "strength",
    name: "Upper — Press Focus",
    description: "Heavy bench, vertical pull, accessory work.",
    blocks: [
      {
        title: "Main Lift",
        scheme: "5x5 — rest 2-3 min",
        prescriptions: [{ exerciseId: "bench_press", sets: 5, reps: "5", rpe: 8, rest: "2-3 min" }],
      },
      {
        title: "Strength",
        scheme: "4x6",
        prescriptions: [
          { exerciseId: "weighted_pullup", sets: 4, reps: "6", rpe: 8, rest: "2 min" },
          { exerciseId: "overhead_press", sets: 4, reps: "6", rpe: 8, rest: "2 min" },
        ],
      },
      {
        title: "Accessory",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "db_row", sets: 3, reps: "10/side", rest: "60s" },
          { exerciseId: "skullcrusher", sets: 3, reps: "12", rest: "60s" },
          { exerciseId: "face_pull", sets: 3, reps: "15", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "strength_lower_a",
    category: "strength",
    name: "Lower — Squat Focus",
    description: "Back squat, posterior chain, single leg.",
    blocks: [
      {
        title: "Main Lift",
        scheme: "5x5 — rest 3 min",
        prescriptions: [{ exerciseId: "back_squat", sets: 5, reps: "5", rpe: 8, rest: "3 min" }],
      },
      {
        title: "Hamstring + Unilateral",
        scheme: "4x6",
        prescriptions: [
          {
            exerciseId: "leg_curl",
            pool: ["leg_curl", "nordic_leg_curl", "single_leg_rdl", "back_extension_45"],
            sets: 4, reps: "8", rpe: 8, rest: "90s",
          },
          { exerciseId: "bulgarian_split_squat", sets: 3, reps: "8/side", rest: "90s" },
        ],
      },
      {
        title: "Accessory",
        scheme: "3 rounds",
        prescriptions: [
          {
            exerciseId: "single_leg_glute_bridge",
            // Back-friendly glute builders — stepping stones to hip thrust
            // that don't compress the spine.
            pool: ["single_leg_glute_bridge", "banded_glute_bridge", "cable_kickback", "step_up_bw", "back_extension_45"],
            sets: 3,
            reps: "10/side",
            rest: "75s",
          },
          { exerciseId: "calf_raise", sets: 4, reps: "12", rest: "45s" },
        ],
      },
    ],
  },
  {
    id: "strength_deadlift_day",
    category: "strength",
    name: "Pull Day — Deadlift",
    description: "Heavy deadlift + rows + grip.",
    blocks: [
      {
        title: "Main Lift",
        scheme: "Work to top set of 3 + 2 back-off",
        prescriptions: [{ exerciseId: "deadlift", sets: 5, reps: "3", rpe: 8, rest: "3 min" }],
      },
      {
        title: "Strength",
        scheme: "4x8",
        prescriptions: [
          {
            exerciseId: "chest_supported_row",
            pool: ["chest_supported_row", "seal_row", "db_row", "t_bar_row"],
            sets: 4, reps: "8", rpe: 7, rest: "2 min",
          },
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rest: "90s" },
        ],
      },
      {
        title: "Carry",
        scheme: "3 sets",
        prescriptions: [{ exerciseId: "farmer_carry", sets: 3, reps: "40m", rest: "90s" }],
      },
    ],
  },

  // ============ HYPERTROPHY ============
  {
    id: "hyp_push",
    category: "hypertrophy",
    name: "Push Day",
    description: "Chest, shoulders, triceps — high volume.",
    blocks: [
      {
        title: "Primary",
        scheme: "4x8-10",
        prescriptions: [
          { exerciseId: "incline_db_press", sets: 4, reps: "8-10", rpe: 8, rest: "90s" },
          { exerciseId: "overhead_press", sets: 4, reps: "8-10", rpe: 8, rest: "90s" },
        ],
      },
      {
        title: "Volume",
        scheme: "3x12 — rotates",
        prescriptions: [
          {
            exerciseId: "db_bench",
            pool: ["db_bench", "weighted_dip", "incline_db_press", "decline_db_press", "cable_fly", "pec_deck"],
            sets: 3,
            reps: "12",
            rest: "75s",
          },
          {
            exerciseId: "lateral_raise",
            // Push-day isolation — push family only.
            pool: ["lateral_raise", "cable_lateral_raise", "front_raise", "cable_fly", "pec_deck"],
            sets: 4,
            reps: "15",
            rest: "45s",
          },
          {
            exerciseId: "tricep_pushdown",
            pool: ["tricep_pushdown", "skullcrusher", "overhead_tricep_extension", "rope_pushdown"],
            sets: 4,
            reps: "12",
            rest: "45s",
          },
        ],
      },
      {
        title: "Burnout",
        scheme: "1 rest-pause",
        prescriptions: [
          {
            exerciseId: "skullcrusher",
            pool: ["skullcrusher", "tricep_pushdown", "lateral_raise"],
            sets: 1,
            reps: "AMRAP rest-pause",
            notes: "Drop reps 50% on each rest",
          },
        ],
      },
    ],
  },
  {
    id: "hyp_pull",
    category: "hypertrophy",
    name: "Pull Day",
    description: "Back & biceps — width and thickness.",
    blocks: [
      {
        title: "Primary",
        scheme: "4x8-10",
        prescriptions: [
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rpe: 9, rest: "2 min" },
          { exerciseId: "barbell_row", sets: 4, reps: "8-10", rpe: 8, rest: "90s" },
        ],
      },
      {
        title: "Volume",
        scheme: "3x12",
        prescriptions: [
          { exerciseId: "lat_pulldown", sets: 3, reps: "12", rest: "75s" },
          { exerciseId: "seated_row", sets: 3, reps: "12", rest: "60s" },
          { exerciseId: "db_curl", sets: 3, reps: "12", rest: "45s" },
          { exerciseId: "hammer_curl", sets: 3, reps: "12", rest: "45s" },
        ],
      },
    ],
  },
  {
    id: "hyp_legs",
    category: "hypertrophy",
    name: "Leg Day",
    description: "Quads, hamstrings, glutes — full volume.",
    blocks: [
      {
        title: "Primary Squat",
        scheme: "4x8",
        prescriptions: [
          { exerciseId: "back_squat", sets: 4, reps: "8", rpe: 8, rest: "2 min" },
        ],
      },
      {
        title: "Volume",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "leg_press", sets: 3, reps: "12", rest: "75s" },
          { exerciseId: "leg_curl", sets: 3, reps: "12", rest: "60s" },
          { exerciseId: "walking_lunge", sets: 3, reps: "20 steps", rest: "60s" },
        ],
      },
      {
        title: "Pump",
        scheme: "Drop set",
        prescriptions: [{ exerciseId: "leg_extension", sets: 1, reps: "Triple drop, 10-10-10" }],
      },
    ],
  },

  // -------- MENNO HENSELMANS AUTOREGULATED (Galpin lab study) --------
  // ABAB weekly split — same day repeats twice per week. Autoregulation:
  // reps 2+ above range → next set +2.5% load; reps 2+ below → -10%.
  // Technique failure counts as failure. Coaching-principles.md § Autoregulation.
  {
    id: "menno_hyp_a",
    category: "hypertrophy",
    name: "Menno Hyp — Day A",
    description: "Posterior chain + push. Autoregulated per set.",
    complexity: "pro",
    philosophy:
      "Menno Henselmans' autoregulated hypertrophy protocol, validated in Galpin's lab study. Every set is as many reps as possible in the target range. Hit +2 above the top? Add 2.5% load next set. Fall -2 below the bottom? Cut 10%. Technique failure counts. Grow with volume, not ego.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Main Compound",
        scheme: "4×8-12 — rest 3 min",
        prescriptions: [
          { exerciseId: "romanian_deadlift", sets: 4, reps: "8-12", rpe: 9, rest: "3 min", notes: "Autoreg: +2 reps over top → +2.5% next set" },
        ],
      },
      {
        title: "Quad Isolation",
        scheme: "5×8-12 — rest 3 min",
        prescriptions: [
          { exerciseId: "leg_extension", sets: 5, reps: "8-12", rpe: 9, rest: "3 min" },
        ],
      },
      {
        title: "Chest",
        scheme: "4×6-10 — rest 3 min",
        prescriptions: [
          { exerciseId: "bench_press", sets: 4, reps: "6-10", rpe: 8, rest: "3 min" },
        ],
      },
      {
        title: "Back",
        scheme: "4×8-12 — rest 3 min",
        prescriptions: [
          { exerciseId: "neutral_grip_pulldown", sets: 4, reps: "8-12", rpe: 8, rest: "3 min" },
        ],
      },
      {
        title: "Calves + Delts",
        scheme: "Rest 2 min",
        prescriptions: [
          { exerciseId: "calf_raise", sets: 5, reps: "8-12", rest: "2 min" },
          { exerciseId: "cable_lateral_raise", sets: 3, reps: "8-12", rest: "2 min" },
        ],
      },
    ],
  },
  {
    id: "menno_hyp_b",
    category: "hypertrophy",
    name: "Menno Hyp — Day B",
    description: "Squat + pull + press. Autoregulated per set.",
    complexity: "pro",
    philosophy:
      "Menno's B day. Same autoregulation rules — as many reps as possible per set within the target range, adjust load per set based on the response. Repeat A on Mon+Thu, B on Tue+Fri.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Main Compound",
        scheme: "4×5-8 — rest 3 min",
        prescriptions: [
          { exerciseId: "back_squat", sets: 4, reps: "5-8", rpe: 9, rest: "3 min", notes: "Autoreg: +2 reps over top → +2.5% next set" },
        ],
      },
      {
        title: "Hamstrings",
        scheme: "5×8-12 — rest 3 min",
        prescriptions: [
          { exerciseId: "leg_curl", sets: 5, reps: "8-12", rpe: 8, rest: "3 min" },
        ],
      },
      {
        title: "Overhead Press",
        scheme: "3×6-10 — rest 3 min",
        prescriptions: [
          { exerciseId: "overhead_press", sets: 3, reps: "6-10", rpe: 8, rest: "3 min" },
        ],
      },
      {
        title: "Row",
        scheme: "3×8-12 — rest 3 min",
        prescriptions: [
          { exerciseId: "seated_row", sets: 3, reps: "8-12", rpe: 8, rest: "3 min" },
        ],
      },
      {
        title: "Chest Isolation",
        scheme: "5×6-10 — rest 3 min",
        prescriptions: [
          { exerciseId: "cable_fly", sets: 5, reps: "6-10", rest: "3 min" },
        ],
      },
      {
        title: "Arms",
        scheme: "Rest 2 min",
        prescriptions: [
          { exerciseId: "tricep_pushdown", sets: 2, reps: "8-12", rest: "2 min" },
          { exerciseId: "db_curl", sets: 2, reps: "8-12", rest: "2 min" },
        ],
      },
    ],
  },

  // ============ CROSSFIT ============
  {
    id: "cf_amrap",
    category: "crossfit",
    name: "20-Min AMRAP",
    description: "Classic engine builder.",
    blocks: [
      {
        title: "Strength",
        scheme: "EMOM 8 min",
        prescriptions: [{ exerciseId: "power_clean", sets: 8, reps: "3 @ 70%", rest: "rest of the min" }],
      },
      {
        title: "Metcon",
        scheme: "AMRAP 20",
        note: "Score = total rounds + reps",
        prescriptions: [
          { exerciseId: "wallball", sets: 1, reps: "15" },
          { exerciseId: "pullup", sets: 1, reps: "10" },
          { exerciseId: "burpee", sets: 1, reps: "5" },
        ],
      },
    ],
  },
  {
    id: "cf_for_time",
    category: "crossfit",
    name: "For Time Triplet",
    description: "Fast classic — push the pace.",
    blocks: [
      {
        title: "Strength",
        scheme: "Build to heavy single",
        prescriptions: [{ exerciseId: "deadlift", sets: 5, reps: "1", notes: "Build to a heavy single" }],
      },
      {
        title: "Metcon",
        scheme: "21-15-9 For Time",
        note: "Score = time. Cap 12 min.",
        prescriptions: [
          { exerciseId: "wallball", sets: 1, reps: "21-15-9" },
          { exerciseId: "pullup", sets: 1, reps: "21-15-9" },
        ],
      },
    ],
  },
  {
    id: "cf_emom",
    category: "crossfit",
    name: "EMOM 30",
    description: "Cycle 3 stations every minute.",
    complexity: "pro",
    blocks: [
      {
        title: "Metcon",
        scheme: "EMOM 30 min, rotate",
        note: "Min 1 / 2 / 3 repeating",
        prescriptions: [
          { exerciseId: "row_500", sets: 10, reps: "15 cal" },
          { exerciseId: "kb_swing", sets: 10, reps: "15 reps" },
          { exerciseId: "burpee", sets: 10, reps: "10 reps" },
        ],
      },
    ],
  },

  // ============ HYROX ============
  {
    id: "hyrox_stations",
    category: "hyrox",
    name: "8-Station Sim",
    description: "Run + functional, race pace.",
    complexity: "pro",
    blocks: [
      {
        title: "Race Sim",
        scheme: "8 rounds: 400m run + station",
        note: "Treat each transition like a race",
        prescriptions: [
          { exerciseId: "run", sets: 8, reps: "400m" },
          { exerciseId: "ski_erg", sets: 1, reps: "500m" },
          { exerciseId: "sled_push", sets: 1, reps: "25m heavy" },
          { exerciseId: "sled_pull", sets: 1, reps: "25m" },
          { exerciseId: "burpee_broad", sets: 1, reps: "40m" },
          { exerciseId: "row_500", sets: 1, reps: "1000m" },
          { exerciseId: "farmer_carry", sets: 1, reps: "200m" },
          { exerciseId: "sandbag_lunge", sets: 1, reps: "100m" },
          { exerciseId: "wallball_hyrox", sets: 1, reps: "75 reps" },
        ],
      },
    ],
  },
  {
    id: "hyrox_engine",
    category: "hyrox",
    name: "Engine Day",
    description: "Aerobic capacity intervals.",
    blocks: [
      {
        title: "Intervals",
        scheme: "5 rounds — rest 2 min",
        prescriptions: [
          { exerciseId: "run", sets: 5, reps: "1000m @ race pace +10s/km" },
        ],
      },
      {
        title: "Erg Burner",
        scheme: "4 rounds",
        prescriptions: [
          { exerciseId: "ski_erg", sets: 4, reps: "250m" },
          { exerciseId: "row_500", sets: 4, reps: "250m" },
          { exerciseId: "bike_erg", sets: 4, reps: "250m" },
        ],
      },
    ],
  },
  {
    id: "hyrox_strength",
    category: "hyrox",
    name: "Strength (Legacy)",
    description: "Build the engine that pushes the sled.",
    blocks: [
      {
        title: "Main Squat",
        scheme: "5×5",
        prescriptions: [
          { exerciseId: "back_squat", sets: 5, reps: "5", rpe: 7, rest: "2-3 min" },
        ],
      },
      {
        title: "Unilateral Leg",
        scheme: "3×8/side",
        prescriptions: [
          {
            exerciseId: "bulgarian_split_squat",
            pool: ["bulgarian_split_squat", "walking_lunge"],
            sets: 3, reps: "8/side", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Carry & Push",
        scheme: "Circuit — 4 rounds",
        prescriptions: [
          { exerciseId: "sled_push", sets: 4, reps: "20m", rest: "60s" },
          { exerciseId: "farmer_carry", sets: 4, reps: "40m", rest: "60s" },
        ],
      },
    ],
  },

  // ============ SURF ============
  {
    id: "surf_paddle",
    category: "surf",
    name: "Paddle Power",
    description: "Back, shoulders, rotational core.",
    blocks: [
      {
        title: "Pulling",
        scheme: "4 rounds",
        prescriptions: [
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rest: "90s" },
          { exerciseId: "db_row", sets: 4, reps: "12/side", rest: "60s" },
          { exerciseId: "paddle_sim", sets: 3, reps: "45s on / 15s off", rest: "60s" },
        ],
      },
      {
        title: "Pop-Up & Core",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "pop_up", sets: 3, reps: "10 reps explosive" },
          { exerciseId: "med_ball_rotational_throw", sets: 3, reps: "8/side" },
          { exerciseId: "side_plank", sets: 3, reps: "45s/side" },
        ],
      },
    ],
  },
  {
    id: "surf_balance",
    category: "surf",
    name: "Balance & Rotation",
    description: "Single-leg stability and core rotation.",
    blocks: [
      {
        title: "Stability",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "single_leg_rdl", sets: 3, reps: "10/side", rest: "60s" },
          { exerciseId: "turkish_getup", sets: 3, reps: "3/side", rest: "90s" },
        ],
      },
      {
        title: "Rotation",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "med_ball_slam", sets: 3, reps: "12" },
          { exerciseId: "russian_twist", sets: 3, reps: "20" },
          { exerciseId: "pallof_press", sets: 3, reps: "10/side" },
        ],
      },
    ],
  },

  // ============ STRETCHING ============
  {
    id: "stretch_full",
    category: "stretching",
    name: "Full-Body Flow",
    description: "Hold 45-60s each. Breathe.",
    complexity: "starter",
    blocks: [
      {
        title: "Flow",
        scheme: "Hold 45-60s each — 2 rounds",
        prescriptions: [
          { exerciseId: "downward_dog", sets: 2, reps: "45s" },
          { exerciseId: "world_greatest_stretch", sets: 2, reps: "5/side" },
          { exerciseId: "lizard_pose", sets: 2, reps: "45s/side" },
          { exerciseId: "pigeon", sets: 2, reps: "60s/side" },
          { exerciseId: "saddle_pose", sets: 2, reps: "45s" },
          { exerciseId: "child_pose", sets: 2, reps: "60s" },
          { exerciseId: "thread_needle", sets: 2, reps: "45s/side" },
          { exerciseId: "supine_twist", sets: 2, reps: "45s/side" },
          { exerciseId: "happy_baby", sets: 1, reps: "60s" },
        ],
      },
    ],
  },
  {
    id: "stretch_hip_focus",
    category: "stretching",
    name: "Hip Mobility",
    description: "Open up hips, hamstrings, lower back.",
    complexity: "starter",
    blocks: [
      {
        title: "Hip Flow",
        scheme: "Hold 60s — 2 rounds",
        prescriptions: [
          { exerciseId: "couch_stretch", sets: 2, reps: "60s/side" },
          { exerciseId: "pigeon", sets: 2, reps: "60s/side" },
          { exerciseId: "lizard_pose", sets: 2, reps: "60s/side" },
          { exerciseId: "ninety_ninety", sets: 2, reps: "60s/side" },
          { exerciseId: "seated_forward_fold", sets: 2, reps: "60s" },
          { exerciseId: "happy_baby", sets: 2, reps: "60s" },
        ],
      },
    ],
  },

  // ============ ATHLETE ============
  {
    id: "athlete_power",
    category: "athlete",
    name: "Power & Speed",
    description: "Jumps, throws, sprints.",
    complexity: "pro",
    blocks: [
      {
        title: "Power",
        scheme: "5x3 — full rest",
        prescriptions: [
          { exerciseId: "box_jump", sets: 5, reps: "3", rest: "90s" },
          { exerciseId: "broad_jump", sets: 5, reps: "3", rest: "90s" },
        ],
      },
      {
        title: "Strength",
        scheme: "4x4",
        prescriptions: [
          {
            exerciseId: "power_clean",
            pool: ["power_clean", "hang_clean_below_knee", "front_squat"],
            sets: 4, reps: "4", rpe: 7, rest: "2 min",
          },
          {
            exerciseId: "weighted_pullup",
            pool: ["weighted_pullup", "pullup", "chest_supported_row"],
            sets: 4, reps: "4-6", rpe: 7, rest: "2 min",
          },
        ],
      },
      {
        title: "Sprints",
        scheme: "6 rounds",
        prescriptions: [{ exerciseId: "run", sets: 6, reps: "60m sprint", rest: "60s walk" }],
      },
    ],
  },
  {
    id: "athlete_multi",
    category: "athlete",
    name: "Multi-Plane",
    description: "Lateral, rotational, anti-rotation.",
    blocks: [
      {
        title: "Strength",
        scheme: "4 rounds",
        prescriptions: [
          { exerciseId: "cossack_squat", sets: 4, reps: "6/side", rest: "75s" },
          { exerciseId: "single_leg_rdl", sets: 4, reps: "8/side", rest: "60s" },
        ],
      },
      {
        title: "Rotation",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "med_ball_rotational_throw", sets: 3, reps: "8/side" },
          { exerciseId: "pallof_press", sets: 3, reps: "10/side" },
          { exerciseId: "turkish_getup", sets: 3, reps: "3/side" },
        ],
      },
    ],
  },

  // ============ BURN ============
  {
    id: "burn_intervals",
    category: "burn",
    name: "30-Min Burn",
    description: "Short, brutal, get sweaty.",
    blocks: [
      {
        title: "Burner",
        scheme: "5 rounds for time",
        note: "Cap 25 min",
        prescriptions: [
          { exerciseId: "row_500", sets: 5, reps: "500m" },
          { exerciseId: "kb_swing", sets: 5, reps: "20" },
          { exerciseId: "burpee", sets: 5, reps: "15" },
        ],
      },
    ],
  },
  {
    id: "burn_tabata",
    category: "burn",
    name: "Tabata Stack",
    description: "20s on / 10s off × 8 — repeat 4 stations.",
    blocks: [
      {
        title: "Tabata",
        scheme: "4 stations × 4 min each",
        prescriptions: [
          { exerciseId: "air_squat", sets: 8, reps: "20s on / 10s off" },
          { exerciseId: "burpee", sets: 8, reps: "20s on / 10s off" },
          { exerciseId: "kb_swing", sets: 8, reps: "20s on / 10s off" },
          { exerciseId: "double_under", sets: 8, reps: "20s on / 10s off" },
        ],
      },
    ],
  },

  // ============ RECOVERY ============
  {
    id: "recovery_zone2",
    category: "recovery",
    name: "Zone 2 + Mobility",
    description: "Easy aerobic, then open up.",
    complexity: "starter",
    blocks: [
      {
        title: "Aerobic",
        scheme: "Steady",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "20 min Z2", notes: "Conversational pace" }],
      },
      {
        title: "Mobility",
        scheme: "Hold 60s each",
        prescriptions: [
          { exerciseId: "foam_roll_back", sets: 1, reps: "2 min" },
          { exerciseId: "foam_roll_quads", sets: 1, reps: "2 min" },
          { exerciseId: "pigeon", sets: 1, reps: "60s/side" },
          { exerciseId: "thread_needle", sets: 1, reps: "45s/side" },
        ],
      },
    ],
  },

  // ============ BEACH (aesthetic) ============
  {
    id: "beach_arms_chest",
    category: "beach",
    name: "Arms + Chest",
    description: "Look the part. Pump days are not a sin.",
    blocks: [
      {
        title: "Chest",
        scheme: "Superset 4x10",
        prescriptions: [
          { exerciseId: "incline_db_press", sets: 4, reps: "10", rest: "60s" },
          { exerciseId: "db_bench", sets: 4, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Arms — DB superset",
        scheme: "Superset 4×12 (grab a pair of dumbbells)",
        prescriptions: [
          { exerciseId: "db_curl", sets: 4, reps: "12", rest: "45s" },
          { exerciseId: "hammer_curl", sets: 4, reps: "12", rest: "45s" },
          { exerciseId: "skullcrusher", sets: 4, reps: "12", rest: "45s" },
        ],
      },
      {
        title: "Triceps finisher",
        scheme: "4×12 straight",
        prescriptions: [
          { exerciseId: "tricep_pushdown", sets: 4, reps: "12", rest: "45s" },
        ],
      },
      {
        title: "Core",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "hanging_knee_raise", sets: 3, reps: "12" },
          { exerciseId: "russian_twist", sets: 3, reps: "20" },
          { exerciseId: "plank", sets: 3, reps: "60s" },
        ],
      },
    ],
  },
  {
    id: "beach_back_shoulders",
    category: "beach",
    name: "Back + Shoulders",
    description: "V-taper, wider, leaner.",
    blocks: [
      {
        title: "Back",
        scheme: "4x10",
        prescriptions: [
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rest: "90s" },
          { exerciseId: "seated_row", sets: 4, reps: "12", rest: "60s" },
          { exerciseId: "lat_pulldown", sets: 4, reps: "12", rest: "60s" },
        ],
      },
      {
        title: "Shoulders",
        scheme: "4 straight sets each",
        note: "Different equipment for each — no need to camp on a station.",
        prescriptions: [
          { exerciseId: "overhead_press", sets: 4, reps: "8", rest: "60s" },
          { exerciseId: "lateral_raise", sets: 4, reps: "15", rest: "45s" },
          { exerciseId: "face_pull", sets: 4, reps: "15", rest: "45s" },
        ],
      },
    ],
  },

  // ============ CARDIO ============
  {
    id: "cardio_z2",
    category: "cardio",
    name: "Zone 2",
    description: "Aerobic base. Nose breathing.",
    complexity: "starter",
    blocks: [
      {
        title: "Steady State",
        scheme: "Continuous",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "40 min", notes: "HR 130-150 — should be able to talk" }],
      },
    ],
  },
  {
    id: "nick_bare_z2_run",
    category: "cardio",
    name: "Z2 Run — 45 min",
    description: "Nose-breathing steady run. Aerobic base for hybrid athletes.",
    complexity: "starter",
    philosophy:
      "Nick Bare's take on Z2 running: keep HR in Zone 2 (~65-75% HRmax), nose-breathe if you can, run for time not distance. This is the volume that builds a hybrid athlete's engine — you leave feeling better, not worse.",
    influences: ["patrick", "attia"],
    blocks: [
      {
        title: "Steady Run",
        scheme: "Continuous — HR-capped",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "45 min Z2", notes: "If breathing goes ragged, slow down. Time on feet > pace." },
        ],
      },
    ],
  },
  {
    id: "nick_bare_long_run",
    category: "cardio",
    name: "Long Slow Distance",
    description: "60-75 min steady. Weekend aerobic base.",
    complexity: "comfortable",
    philosophy:
      "Nick Bare's long run: 60-75 min at conversational pace. Mitochondrial density, capillary growth, fat oxidation. Do it once a week. This is the workout that separates weekend athletes from actual endurance.",
    influences: ["patrick", "attia", "galpin"],
    blocks: [
      {
        title: "Long Run",
        scheme: "Continuous Z2",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "60-75 min Z2", notes: "Fuel with carbs after ~45 min if hungry. Nasal breathing as long as possible." },
        ],
      },
    ],
  },
  {
    id: "norwegian_singles_run",
    category: "cardio",
    name: "Norwegian Singles",
    description: "Threshold-lite intervals — 5×5 min moderate.",
    complexity: "pro",
    philosophy:
      "The Norwegian model: short bouts just under threshold (~80-85% HRmax) with equal easy rest. Builds threshold without the CNS cost of true VO2 work. Nick Bare uses variants of this for HYROX prep.",
    influences: ["patrick", "attia"],
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min ramp",
        prescriptions: [{ exerciseId: "run", sets: 1, reps: "10 min easy ramp" }],
      },
      {
        title: "Intervals",
        scheme: "5 × (5 min threshold / 3 min easy)",
        prescriptions: [
          { exerciseId: "run", sets: 5, reps: "5 min @ ~85% HRmax / 3 min easy jog", notes: "Should feel controllable but you can't hold a conversation." },
        ],
      },
      {
        title: "Cooldown",
        scheme: "5 min walk",
        prescriptions: [{ exerciseId: "run", sets: 1, reps: "5 min easy walk" }],
      },
    ],
  },
  {
    id: "attia_walk_zone2",
    category: "cardio",
    name: "Zone 2 Walk",
    description: "Uphill walk. When the legs need a break from running.",
    complexity: "starter",
    philosophy:
      "Rhonda Patrick and Attia both agree: brisk uphill walking hits Z2 easily and beats sitting. Great recovery-day cardio when running is too much. Grade or ruck weight to keep HR in Z2.",
    influences: ["patrick", "attia"],
    blocks: [
      {
        title: "Uphill Walk",
        scheme: "Continuous — HR-capped",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "45-60 min brisk walk / hike", notes: "Grade or ruck weight until HR sits in Z2. Nose breathing." },
        ],
      },
    ],
  },
  {
    id: "galpin_repeat_peak_power",
    category: "cardio",
    name: "Repeat Peak Power",
    description: "5-7s all-out × 60s rest × 8-10 rounds. Galpin's under-used protocol.",
    complexity: "pro",
    philosophy:
      "Galpin flags this as one of the most under-used training methods. 5-7 seconds all-out gets you to peak power; 60 seconds of rest is enough to repeat it. Trains repeated maximum output — the exact quality most sports (and life) actually demand — without the fatigue accumulation of longer HIIT bouts. Work:rest ratio 1:5 to 1:12.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min progressive",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "10 min ramp", notes: "Include ankle rolls + hip openers" },
        ],
      },
      {
        title: "Peak Power Repeats",
        scheme: "8-10 × (5-7s all-out / 60s rest)",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 10, reps: "5-7s all-out / 60s rest", notes: "Airbike or fan bike ideal. Actually go all-out — if you can hold a pace, you're not doing it." },
        ],
      },
      {
        title: "Cooldown",
        scheme: "5 min easy",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy spin" },
        ],
      },
    ],
  },
  // ============ CORE (dedicated category) ============
  {
    id: "core_galpin_pillar",
    category: "core",
    name: "Galpin 3-Pillar",
    description: "Anti-extension + anti-rotation + anti-lateral-flexion. The lumbar protection circuit.",
    philosophy:
      "Galpin frames the core as three protective functions, not 'abs'. Anti-extension (plank/dead bug), anti-rotation (Pallof/suitcase carry), and anti-lateral-flexion (side plank). Train all three and your lower back stops being the bottleneck.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Anti-Extension",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "dead_bug", sets: 3, reps: "8/side", rest: "45s" },
          { exerciseId: "plank", sets: 3, reps: "45s", rest: "45s" },
        ],
      },
      {
        title: "Anti-Rotation",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "pallof_press", sets: 3, reps: "10/side", rest: "45s" },
          { exerciseId: "suitcase_carry", sets: 3, reps: "30m/side heavy", rest: "60s" },
        ],
      },
      {
        title: "Anti-Lateral-Flexion",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "side_plank", sets: 3, reps: "45s/side", rest: "30s" },
        ],
      },
    ],
  },
  {
    id: "core_aesthetic_pump",
    category: "core",
    name: "Aesthetic Pump",
    description: "Visual abs — leg raises, crunches, obliques. For when you want the look.",
    philosophy:
      "Pure aesthetic work. Done after the protection work is taken care of elsewhere — don't skip your anti-extension/anti-rotation days because of this.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Upper Abs",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "cable_crunch", sets: 3, reps: "12", rest: "45s" },
          { exerciseId: "decline_situp", sets: 3, reps: "15", rest: "45s" },
        ],
      },
      {
        title: "Lower Abs",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "hanging_leg_raise", sets: 3, reps: "10", rest: "60s" },
          { exerciseId: "reverse_crunch", sets: 3, reps: "15", rest: "45s" },
        ],
      },
      {
        title: "Obliques",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "bicycle_crunch", sets: 3, reps: "20", rest: "30s" },
          { exerciseId: "russian_twist", sets: 3, reps: "20", rest: "30s" },
        ],
      },
    ],
  },
  {
    id: "core_quick_10",
    category: "core",
    name: "Quick 10-Min",
    description: "Compact circuit — every function in 10 minutes.",
    complexity: "starter",
    philosophy:
      "When you have 10 minutes. Hits all 3 protective functions plus one isolation move. Better than skipping.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Circuit — 3 rounds, minimal rest",
        scheme: "3 rounds × 30s rest between rounds",
        prescriptions: [
          { exerciseId: "hollow_hold", sets: 3, reps: "30s" },
          { exerciseId: "pallof_press", sets: 3, reps: "8/side" },
          { exerciseId: "side_plank", sets: 3, reps: "30s/side" },
          { exerciseId: "hanging_knee_raise", sets: 3, reps: "10" },
        ],
      },
    ],
  },
  {
    id: "cardio_intervals",
    category: "cardio",
    name: "VO2 Max Intervals",
    description: "4x4 protocol. Hard.",
    complexity: "pro",
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min easy",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "10 min progressive" }],
      },
      {
        title: "Intervals",
        scheme: "4x4 min @ 90-95% HRmax, 3 min easy between",
        prescriptions: [{ exerciseId: "run", sets: 4, reps: "4 min hard / 3 min easy" }],
      },
      {
        title: "Cooldown",
        scheme: "5 min easy",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "5 min" }],
      },
    ],
  },
];

// ============================================================
// PROTOCOL TEMPLATES — built from named coach frameworks
// ============================================================
TEMPLATES.push(
  // -------- GALPIN 3-5 STRENGTH (general framework) --------
  {
    id: "galpin_3_5_upper",
    category: "strength",
    name: "Galpin 3-5 — Upper Push/Pull",
    description: "3-5 reps, 3-5 sets, 3-5 min rest, 3-5 exercises. Pure strength.",
    complexity: "pro",
    philosophy:
      "Andy Galpin's 3-5 framework: 3-5 reps per set × 3-5 sets × 3-5 min rest × 3-5 exercises × 3-5 days/wk. Heavy load, long rest, near maximal intent.",
    influences: ["galpin", "huberman"],
    blocks: [
      {
        title: "Main — High-Velocity Force",
        scheme: "5×3 @ 80-85% 1RM — rest 3 min",
        prescriptions: [
          { exerciseId: "bench_press", sets: 5, reps: "3", rpe: 8, rest: "3 min", loadHint: "@ 80-85% 1RM — fast bar speed" },
        ],
      },
      {
        title: "Vertical Pull",
        scheme: "5×3 @ 9 RPE — rest 3 min",
        prescriptions: [
          { exerciseId: "weighted_pullup", sets: 5, reps: "3", rpe: 9, rest: "3 min", loadHint: "@ ~85% 1RM" },
        ],
      },
      {
        title: "Posture-Supporting Strength",
        scheme: "3×5",
        prescriptions: [
          { exerciseId: "overhead_press", sets: 3, reps: "5", rpe: 8, rest: "2 min" },
        ],
      },
      {
        title: "Hypertrophy for Symmetry",
        scheme: "3-4 sets",
        prescriptions: [
          { exerciseId: "barbell_row", sets: 4, reps: "6", rpe: 8, rest: "90s" },
          { exerciseId: "skullcrusher", sets: 3, reps: "10", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "galpin_3_5_lower",
    category: "strength",
    name: "Galpin 3-5 — Lower Power",
    description: "Heavy squat + plyo + posterior chain, Galpin's RFD focus.",
    complexity: "pro",
    philosophy:
      "Power & strength on the same day — heavy compound, then plyometric for rate-of-force-development, then knee-health/posterior-chain accessories. From Andy Galpin's athletic performance template.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Power Development",
        scheme: "4×3 — full rest",
        prescriptions: [
          { exerciseId: "box_jump", sets: 4, reps: "3", rest: "2 min" },
          { exerciseId: "seated_box_jump", sets: 4, reps: "5", rest: "as needed" },
        ],
      },
      {
        title: "Strength for High-Velocity Force",
        scheme: "5×3 @ 80% 1RM",
        prescriptions: [
          { exerciseId: "back_squat", sets: 5, reps: "3", rpe: 8, rest: "3 min", loadHint: "@ 80-85% 1RM" },
        ],
      },
      {
        title: "Knee Health for Speed",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "single_leg_rdl_bw", sets: 3, reps: "8/side", rpe: 7, rest: "90s" },
          { exerciseId: "single_leg_squat_counter", sets: 3, reps: "6/side", rest: "60s" },
        ],
      },
      {
        title: "Posture-Supporting Strength",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "pallof_press", sets: 3, reps: "10/side", rest: "60s" },
          { exerciseId: "turkish_getup", sets: 3, reps: "3/side", rest: "60s" },
        ],
      },
    ],
  },

  // -------- GALPIN ATHLETIC SPEED DAY --------
  {
    id: "galpin_athletic_speed",
    category: "athlete",
    name: "Galpin Speed Day",
    description: "Sprints, plyos, power cleans. Practice the thing.",
    complexity: "pro",
    philosophy:
      'Galpin: "To get really good at something you need to do that thing." Sprint every workout. Power before strength, strength before hypertrophy.',
    influences: ["galpin"],
    blocks: [
      {
        title: "Sprint Prep",
        scheme: "3 progressive sprints",
        prescriptions: [
          { exerciseId: "sprint", sets: 3, reps: "20m @ RPE 8-10", rest: "2 min" },
        ],
      },
      {
        title: "Plyometric Power",
        scheme: "4×4 — full rest",
        prescriptions: [
          { exerciseId: "depth_jump_24", sets: 4, reps: "3", rest: "90s" },
          { exerciseId: "linear_bound_stabilize", sets: 4, reps: "4 stabilizations/side", rest: "60s" },
        ],
      },
      {
        title: "Power Development",
        scheme: "4×3",
        prescriptions: [
          { exerciseId: "hang_clean", sets: 4, reps: "3", rpe: 7, rest: "2 min", loadHint: "@ 80% 1RM, fast" },
        ],
      },
      {
        title: "Knee Health",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "single_leg_squat_counter", sets: 3, reps: "6/side", rest: "60s" },
          { exerciseId: "single_leg_rdl_bw", sets: 3, reps: "8/side", rpe: 7, rest: "60s" },
          { exerciseId: "ankle_strengthening_series", sets: 3, reps: "8/side" },
        ],
      },
    ],
  },

  // -------- ATTIA ZONE 2 (cardio) --------
  {
    id: "attia_zone2_45",
    category: "cardio",
    name: "Attia Zone 2 — 45 min",
    description: "Aerobic base. Conversational pace, lactate < 2 mmol/L.",
    complexity: "starter",
    philosophy:
      "Peter Attia's Zone 2: highest output you can sustain while keeping blood lactate < 2 mmol/L — you should be able to speak in full sentences. Builds mitochondrial density. Aim for 180+ min/week.",
    influences: ["attia", "huberman"],
    blocks: [
      {
        title: "Steady State",
        scheme: "Continuous, nose breathing if possible",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "45 min Z2", notes: "If you stop being able to talk, slow down." },
        ],
      },
    ],
  },

  // -------- ATTIA 4×4 VO2 MAX --------
  {
    id: "attia_4x4_vo2",
    category: "cardio",
    name: "Attia 4×4 VO2 Max",
    description: "Norwegian 4×4 — 4 min hard / 3 min easy × 4.",
    complexity: "pro",
    philosophy:
      "VO2 max is one of the strongest predictors of all-cause mortality — moving from 'low' to 'below average' drops mortality risk ~50% (Attia). 4×4 done weekly drives this metric harder than steady state.",
    influences: ["attia", "patrick"],
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min progressive",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "10 min ramp" }],
      },
      {
        title: "Intervals",
        scheme: "4 × (4 min @ 90-95% HRmax / 3 min easy)",
        prescriptions: [
          { exerciseId: "run", sets: 4, reps: "4 min hard / 3 min easy", notes: "Should feel hard by min 3" },
        ],
      },
      {
        title: "Cooldown",
        scheme: "5 min",
        prescriptions: [{ exerciseId: "easy_bike", sets: 1, reps: "5 min easy" }],
      },
    ],
  },

  // -------- HUBERMAN HYPERTROPHY (30 min) --------
  {
    id: "huberman_hypertrophy",
    category: "hypertrophy",
    name: "Huberman Hypertrophy — 30 min",
    description: "Compact pull/push superset to failure.",
    philosophy:
      "Hypertrophy lives in 8-30 reps with proximity to failure (Huberman/Galpin). Less rest than strength work — 60-90s is enough. Progressive overload over weeks.",
    influences: ["huberman", "galpin"],
    blocks: [
      {
        title: "Compound Superset",
        scheme: "Superset 4 rounds",
        prescriptions: [
          { exerciseId: "incline_db_press", sets: 4, reps: "10-12", rpe: 8, rest: "60s" },
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rpe: 9, rest: "60s" },
        ],
      },
      {
        title: "Single-Joint",
        scheme: "Superset 3 rounds",
        prescriptions: [
          { exerciseId: "db_curl", sets: 3, reps: "12", rest: "45s" },
          { exerciseId: "skullcrusher", sets: 3, reps: "12", rest: "45s" },
          { exerciseId: "lateral_raise", sets: 3, reps: "15", rest: "30s" },
        ],
      },
    ],
  },

  // -------- HEMSWORTH-STYLE FUNCTIONAL --------
  {
    id: "hemsworth_functional",
    category: "athlete",
    name: "Functional Aesthetic Circuit",
    description: "Hemsworth/Centr-style — strength, power, density.",
    philosophy:
      "Functional + aesthetic — pull-ups, push, hinge, carry. Train like an athlete, look like one too. Inspired by Chris Hemsworth's Centr programming.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Strength Triplet",
        scheme: "4 rounds — pullup bar + DBs",
        note: "Set up one pullup station + DBs. Do RDL with DBs (single-leg or Romanian).",
        prescriptions: [
          { exerciseId: "weighted_pullup", sets: 4, reps: "5", rpe: 8, rest: "60s" },
          { exerciseId: "incline_db_press", sets: 4, reps: "8", rpe: 8, rest: "60s" },
          { exerciseId: "single_leg_rdl", sets: 4, reps: "8/side", rpe: 8, rest: "60s" },
        ],
      },
      {
        title: "Density Finisher",
        scheme: "AMRAP 8 min",
        prescriptions: [
          { exerciseId: "kb_swing", sets: 1, reps: "15" },
          { exerciseId: "burpee", sets: 1, reps: "10" },
          { exerciseId: "pullup", sets: 1, reps: "5" },
        ],
      },
    ],
  },

  // -------- PATRICK 4-MODALITY (catch-all weekly check) --------
  // ============ TEST DAY ============
  {
    id: "test_strength_1rm",
    category: "test",
    name: "Strength Test Day",
    description: "Retest your 1RM. Bench, squat, deadlift.",
    philosophy:
      "Every 6-8 weeks: retest to know. Without measurement, you're guessing whether the work is working. Rest full — you want max effort per lift, not fatigue accumulation.",
    influences: ["galpin"],
    blocks: [
      {
        title: "Warmup up to working weight",
        scheme: "5 → 3 → 1 progressive",
        note: "Long warmup — you're hunting 1RM. Rest 3+ min between working sets.",
        prescriptions: [
          { exerciseId: "bench_press", sets: 1, reps: "1RM attempt", rest: "5 min" },
          { exerciseId: "back_squat", sets: 1, reps: "1RM attempt", rest: "5 min" },
          { exerciseId: "deadlift", sets: 1, reps: "1RM attempt", rest: "5 min" },
        ],
      },
      {
        title: "Log to Benchmarks",
        scheme: "After the workout",
        note: "Head to Profile → Benchmarks and record your numbers.",
        prescriptions: [],
      },
    ],
  },
  {
    id: "test_athletic",
    category: "test",
    name: "Athletic Test Day",
    description: "Jumps, hang, farmer carry, pull-ups.",
    philosophy:
      "Attia's Centenarian Decathlon in action: dead hang, farmer carry, jump height, pull-up max. These predict function into your 80s better than any powerlifting number.",
    influences: ["attia", "galpin"],
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min general",
        prescriptions: [
          { exerciseId: "jumping_jacks", sets: 1, reps: "2 min" },
          { exerciseId: "world_greatest_stretch", sets: 1, reps: "5/side" },
          { exerciseId: "shoulder_cars", sets: 1, reps: "5/side" },
        ],
      },
      {
        title: "Power tests",
        scheme: "3 attempts each — full rest",
        prescriptions: [
          { exerciseId: "broad_jump", sets: 3, reps: "1 max attempt", rest: "2 min" },
          { exerciseId: "seated_box_jump", sets: 3, reps: "1 max attempt", rest: "2 min" },
        ],
      },
      {
        title: "Strength endurance",
        scheme: "Max effort",
        prescriptions: [
          { exerciseId: "pullup", sets: 1, reps: "Max unbroken", rest: "as needed" },
          { exerciseId: "farmer_carry", sets: 1, reps: "Bodyweight × 2 → longest hold" },
        ],
      },
    ],
  },
  {
    id: "test_endurance",
    category: "test",
    name: "Endurance Test Day",
    description: "Cooper 12-min run.",
    philosophy:
      "12 minutes at max sustainable pace = tight VO2 max proxy. Attia's litmus test for aerobic capacity — the single strongest predictor of all-cause mortality.",
    influences: ["attia", "patrick"],
    blocks: [
      {
        title: "Warmup",
        scheme: "10 min progressive",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy" },
          { exerciseId: "run", sets: 1, reps: "5 min easy → tempo" },
        ],
      },
      {
        title: "12-Min Cooper Run",
        scheme: "12 min sustained max pace",
        note: "Cover as much ground as you can in exactly 12 minutes. Log distance to Benchmarks.",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "12 min max sustained" },
        ],
      },
      {
        title: "Cooldown",
        scheme: "5 min walk",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "5 min walk-jog" },
        ],
      },
    ],
  },
  {
    id: "patrick_hiit_squat_jumps",
    category: "burn",
    name: "Patrick HIIT — Squat Jumps",
    description: "Mitochondrial biogenesis. Hard but short.",
    philosophy:
      "Dr. Rhonda Patrick's HIIT day — drives mitochondrial biogenesis, the source of cellular energy and a marker that declines with age. Short, hard, frequent.",
    influences: ["patrick"],
    blocks: [
      {
        title: "Squat Jump Intervals",
        scheme: "6 rounds — 30s on / 90s off",
        prescriptions: [
          { exerciseId: "broad_jump", sets: 6, reps: "30s max effort", rest: "90s" },
        ],
      },
      {
        title: "Spin Finisher",
        scheme: "10 × (1 min hard / 1 min easy)",
        prescriptions: [
          { exerciseId: "bike_erg", sets: 10, reps: "1 min hard / 1 min easy" },
        ],
      },
    ],
  },
);

// ============================================================
// SPLIT — bro / bodybuilding split templates
// Pick your day: push/pull/legs OR chest/back/shoulders/arms/full-body
// ============================================================
TEMPLATES.push(
  {
    id: "split_push",
    category: "split",
    name: "Push",
    description: "Chest, shoulders, triceps. Ordered heaviest→lightest per Galpin CO-VIFRP.",
    influences: ["hemsworth", "general"],
    blocks: [
      {
        title: "Main Compound (Horizontal)",
        scheme: "4×5-8 — rest 2-3 min",
        prescriptions: [
          { exerciseId: "bench_press", sets: 4, reps: "5-8", rpe: 8, rest: "2-3 min" },
        ],
      },
      {
        title: "Vertical Press",
        scheme: "4×6-10 — structural balance",
        prescriptions: [
          {
            exerciseId: "overhead_press",
            pool: ["overhead_press", "arnold_press", "landmine_press"],
            sets: 4,
            reps: "6-10",
            rpe: 8,
            rest: "2 min",
          },
        ],
      },
      {
        title: "Incline Press (Upper Chest)",
        scheme: "3×8-12",
        prescriptions: [
          {
            exerciseId: "incline_db_press",
            pool: ["incline_db_press", "incline_cable_fly", "decline_db_press", "landmine_press"],
            sets: 3,
            reps: "8-12",
            rpe: 8,
            rest: "90s",
          },
        ],
      },
      {
        title: "Chest Isolation",
        scheme: "3×12-15",
        prescriptions: [
          {
            exerciseId: "cable_fly",
            pool: ["cable_fly", "pec_deck", "incline_cable_fly", "svend_press"],
            sets: 3,
            reps: "12-15",
            rpe: 9,
            rest: "60s",
          },
        ],
      },
      {
        title: "Shoulder Isolation",
        scheme: "3×12-20 — side delt priority",
        prescriptions: [
          {
            exerciseId: "cable_lateral_raise",
            pool: ["cable_lateral_raise", "lateral_raise", "machine_lateral_raise", "front_raise"],
            sets: 3,
            reps: "12-20",
            rpe: 9,
            rest: "45s",
          },
        ],
      },
      {
        title: "Triceps",
        scheme: "2 exercises × 3×10-15 — long + short head",
        prescriptions: [
          {
            exerciseId: "overhead_tricep_extension",
            pool: ["overhead_tricep_extension", "skullcrusher", "jm_press"],
            sets: 3,
            reps: "10-12",
            rpe: 8,
            rest: "60s",
          },
          {
            exerciseId: "rope_pushdown",
            pool: ["rope_pushdown", "tricep_pushdown", "tricep_kickback", "diamond_pushup"],
            sets: 3,
            reps: "12-15",
            rpe: 9,
            rest: "45s",
          },
        ],
      },
    ],
  },
  {
    id: "split_pull",
    category: "split",
    name: "Pull",
    description: "Back width + thickness, biceps, rear delts, traps. Vertical + horizontal.",
    influences: ["hemsworth", "general"],
    blocks: [
      {
        title: "Main Compound (Vertical Pull)",
        scheme: "4×5-8 — rest 2-3 min",
        prescriptions: [
          { exerciseId: "weighted_pullup", sets: 4, reps: "5-8", rpe: 8, rest: "2-3 min" },
        ],
      },
      {
        title: "Horizontal Row",
        scheme: "4×6-10 — thickness",
        prescriptions: [
          {
            exerciseId: "chest_supported_row",
            pool: ["chest_supported_row", "barbell_row", "meadows_row", "db_row", "seated_row"],
            sets: 4,
            reps: "6-10",
            rpe: 8,
            rest: "2 min",
          },
        ],
      },
      {
        title: "Lat Isolation",
        scheme: "3×10-15 — pure lat under stretch",
        prescriptions: [
          {
            exerciseId: "neutral_grip_pulldown",
            pool: ["neutral_grip_pulldown", "lat_pulldown", "straight_arm_pulldown", "db_pullover"],
            sets: 3,
            reps: "10-15",
            rpe: 9,
            rest: "75s",
          },
        ],
      },
      {
        title: "Rear Delt",
        scheme: "3×12-20 — shoulder health",
        prescriptions: [
          {
            exerciseId: "reverse_pec_deck",
            pool: ["reverse_pec_deck", "face_pull", "bent_over_lateral_raise", "cable_rear_delt_fly"],
            sets: 3,
            reps: "12-20",
            rpe: 9,
            rest: "45s",
          },
        ],
      },
      {
        title: "Traps",
        scheme: "3×10-15 — upper back",
        prescriptions: [
          {
            exerciseId: "barbell_shrug",
            pool: ["barbell_shrug", "db_shrug", "rack_pull", "upright_row"],
            sets: 3,
            reps: "10-15",
            rpe: 9,
            rest: "60s",
          },
        ],
      },
      {
        title: "Biceps",
        scheme: "2 exercises × 3×8-15 — short + long head",
        prescriptions: [
          {
            exerciseId: "incline_db_curl",
            pool: ["incline_db_curl", "barbell_curl", "ez_bar_curl", "concentration_curl"],
            sets: 3,
            reps: "8-10",
            rpe: 8,
            rest: "60s",
          },
          {
            exerciseId: "hammer_curl",
            pool: ["hammer_curl", "cable_curl", "preacher_curl", "db_curl"],
            sets: 3,
            reps: "10-15",
            rpe: 9,
            rest: "45s",
          },
        ],
      },
    ],
  },
  {
    id: "split_legs",
    category: "split",
    name: "Legs",
    description: "Squat, hinge, unilateral, isolation, calves. Full lower ordered heaviest→lightest.",
    influences: ["hemsworth", "general"],
    blocks: [
      {
        title: "Main Compound (Squat)",
        scheme: "4×5-8 — rest 2-3 min",
        prescriptions: [
          { exerciseId: "back_squat", sets: 4, reps: "5-8", rpe: 8, rest: "2-3 min" },
        ],
      },
      {
        title: "Hip Hinge",
        scheme: "4×6-10 — hamstring bias",
        prescriptions: [
          {
            exerciseId: "romanian_deadlift",
            pool: ["romanian_deadlift", "single_leg_rdl", "good_morning_light", "back_extension_45"],
            sets: 4,
            reps: "6-10",
            rpe: 8,
            rest: "2 min",
          },
        ],
      },
      {
        title: "Unilateral Quad",
        scheme: "3×8-12 per side",
        prescriptions: [
          {
            exerciseId: "bulgarian_split_squat",
            pool: ["bulgarian_split_squat", "walking_lunge", "step_up", "single_leg_squat_goblet"],
            sets: 3,
            reps: "8-12/side",
            rpe: 8,
            rest: "90s",
          },
        ],
      },
      {
        title: "Quad Isolation",
        scheme: "3×12-15",
        prescriptions: [
          {
            exerciseId: "leg_press",
            pool: ["leg_press", "leg_extension", "sissy_squat"],
            sets: 3,
            reps: "12-15",
            rpe: 9,
            rest: "75s",
          },
        ],
      },
      {
        title: "Hamstring Isolation",
        scheme: "3×10-15",
        prescriptions: [
          {
            exerciseId: "leg_curl",
            pool: ["leg_curl", "nordic_leg_curl", "single_leg_glute_bridge", "cable_kickback"],
            sets: 3,
            reps: "10-15",
            rpe: 9,
            rest: "60s",
          },
        ],
      },
      {
        title: "Calves",
        scheme: "4×10-20 — gastroc + soleus",
        prescriptions: [
          {
            exerciseId: "calf_raise",
            pool: ["calf_raise", "seated_calf_raise"],
            sets: 4,
            reps: "10-20",
            rpe: 9,
            rest: "45s",
          },
        ],
      },
    ],
  },
  {
    id: "split_chest",
    category: "split",
    name: "Chest Day",
    description: "Chest-focused bro day. High volume on pecs.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Main",
        scheme: "4×8",
        prescriptions: [
          { exerciseId: "bench_press", sets: 4, reps: "8", rpe: 8, rest: "2 min" },
          { exerciseId: "incline_db_press", sets: 4, reps: "10", rpe: 8, rest: "90s" },
        ],
      },
      {
        title: "Volume",
        scheme: "3×12",
        prescriptions: [
          { exerciseId: "db_bench", sets: 3, reps: "12", rest: "75s" },
        ],
      },
      {
        title: "Finisher",
        scheme: "Drop set",
        prescriptions: [
          { exerciseId: "weighted_dip", sets: 3, reps: "AMRAP", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "split_back",
    category: "split",
    name: "Back Day",
    description: "Back-focused. Width above, thickness below.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Width",
        scheme: "4×8-10",
        prescriptions: [
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rpe: 9, rest: "2 min" },
          { exerciseId: "lat_pulldown", sets: 4, reps: "10-12", rpe: 8, rest: "75s" },
        ],
      },
      {
        title: "Thickness",
        scheme: "4×8",
        prescriptions: [
          { exerciseId: "barbell_row", sets: 4, reps: "8", rpe: 8, rest: "90s" },
          { exerciseId: "seated_row", sets: 3, reps: "12", rest: "75s" },
          { exerciseId: "db_row", sets: 3, reps: "10/side", rest: "60s" },
        ],
      },
      {
        title: "Finisher",
        scheme: "2 sets",
        prescriptions: [
          { exerciseId: "face_pull", sets: 2, reps: "20", rest: "45s" },
        ],
      },
    ],
  },
  {
    id: "split_shoulders",
    category: "split",
    name: "Shoulders Day",
    description: "Front, side, rear delts. 3D shoulders.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Main",
        scheme: "5×5",
        prescriptions: [
          { exerciseId: "overhead_press", sets: 5, reps: "5", rpe: 8, rest: "2 min" },
        ],
      },
      {
        title: "Volume",
        scheme: "4×10-12",
        prescriptions: [
          { exerciseId: "lateral_raise", sets: 4, reps: "12", rest: "60s" },
          { exerciseId: "incline_db_press", sets: 3, reps: "10", rest: "75s" },
        ],
      },
      {
        title: "Rear Delts",
        scheme: "3×15",
        prescriptions: [
          { exerciseId: "face_pull", sets: 3, reps: "15", rest: "45s" },
          { exerciseId: "band_pull_apart", sets: 3, reps: "20", rest: "30s" },
        ],
      },
    ],
  },
  {
    id: "split_arms",
    category: "split",
    name: "Arms Day",
    description: "Biceps + triceps. Pump city.",
    influences: ["hemsworth"],
    blocks: [
      {
        title: "Compound Arms",
        scheme: "Superset 4×8",
        prescriptions: [
          { exerciseId: "chinup", sets: 4, reps: "AMRAP", rpe: 9, rest: "90s" },
          { exerciseId: "weighted_dip", sets: 4, reps: "8", rpe: 8, rest: "90s" },
        ],
      },
      {
        title: "Biceps",
        scheme: "Superset 3×10-12",
        prescriptions: [
          {
            exerciseId: "db_curl",
            pool: ["db_curl", "barbell_curl", "ez_bar_curl", "incline_db_curl", "preacher_curl"],
            sets: 3,
            reps: "12",
            rest: "45s",
          },
          {
            exerciseId: "hammer_curl",
            pool: ["hammer_curl", "cable_curl", "concentration_curl"],
            sets: 3,
            reps: "12",
            rest: "45s",
          },
        ],
      },
      {
        title: "Triceps",
        scheme: "3×10-12 straight sets",
        note: "Pushdown uses the cable, skullcrusher uses DBs — do one, then the other.",
        prescriptions: [
          {
            exerciseId: "tricep_pushdown",
            pool: ["tricep_pushdown", "rope_pushdown", "close_grip_bench"],
            sets: 3,
            reps: "12",
            rest: "45s",
          },
          {
            exerciseId: "skullcrusher",
            pool: ["skullcrusher", "overhead_tricep_extension", "tricep_kickback", "jm_press"],
            sets: 3,
            reps: "12",
            rest: "45s",
          },
        ],
      },
    ],
  },
  {
    id: "split_full_body",
    category: "split",
    name: "Full Body",
    description: "One compound per pattern. Efficient.",
    influences: ["general", "galpin"],
    blocks: [
      {
        title: "Squat or Hinge",
        scheme: "5×5",
        prescriptions: [
          {
            exerciseId: "back_squat",
            pool: ["back_squat", "deadlift", "front_squat"],
            sets: 5, reps: "5", rpe: 8, rest: "2-3 min",
          },
        ],
      },
      {
        title: "Unilateral Leg",
        scheme: "3×8/side",
        prescriptions: [
          {
            exerciseId: "bulgarian_split_squat",
            pool: ["bulgarian_split_squat", "walking_lunge", "step_up"],
            sets: 3, reps: "8/side", rest: "90s",
          },
        ],
      },
      {
        title: "Push + Pull",
        scheme: "Superset 4×8",
        prescriptions: [
          { exerciseId: "bench_press", sets: 4, reps: "8", rpe: 8, rest: "90s" },
          { exerciseId: "pullup", sets: 4, reps: "AMRAP", rpe: 9, rest: "90s" },
        ],
      },
    ],
  },
);

// ============================================================
// SURF PREP — surf-specific conditioning. Coach influences: Cris Mills
// (Surf Strength Coach), Kalyn Kolbe (mobility), XPT (breath +
// water), Andy Galpin (ordering + wave). Every session hits at
// least one of the four surf fatigue points: shoulders, triceps,
// neck, lateral hips. Foot-injury-safe: no running, no cutting,
// jumps ramp progressively.
// ============================================================
TEMPLATES.push(
  {
    id: "surf_paddle_push",
    category: "athlete",
    name: "Paddle Push",
    description: "Chest, shoulders, triceps, neck. Surf-specific push volume.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Incline Press",
        scheme: "4×8 — rest 90s",
        prescriptions: [
          {
            exerciseId: "incline_db_press",
            pool: ["incline_db_press", "incline_cable_fly", "landmine_chest_press"],
            sets: 4, reps: "8", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Chest Isolation",
        scheme: "3×12",
        prescriptions: [
          {
            exerciseId: "cable_fly",
            pool: ["cable_fly", "pec_deck", "dip_machine", "decline_db_press"],
            sets: 3, reps: "12", rpe: 9, rest: "60s",
          },
        ],
      },
      {
        title: "Shoulder Press",
        scheme: "4×8-10",
        prescriptions: [
          {
            exerciseId: "landmine_press",
            pool: ["landmine_press", "arnold_press", "overhead_press"],
            sets: 4, reps: "8-10", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Shoulder Isolation",
        scheme: "3×12-15",
        prescriptions: [
          {
            exerciseId: "cable_lateral_raise",
            pool: ["cable_lateral_raise", "lateral_raise", "machine_lateral_raise", "front_raise"],
            sets: 3, reps: "12-15", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Tricep — Long Head",
        scheme: "3×10-12",
        prescriptions: [
          {
            exerciseId: "overhead_tricep_extension",
            pool: ["overhead_tricep_extension", "cable_overhead_extension", "skullcrusher"],
            sets: 3, reps: "10-12", rpe: 8, rest: "60s",
          },
        ],
      },
      {
        title: "Tricep — Short Head",
        scheme: "3×12-15",
        prescriptions: [
          {
            exerciseId: "rope_pushdown",
            pool: ["rope_pushdown", "tricep_pushdown", "diamond_pushup", "tricep_kickback"],
            sets: 3, reps: "12-15", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Neck",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "neck_extension_hold", sets: 3, reps: "30-45s", rest: "30s" },
          { exerciseId: "banded_neck_4way", sets: 2, reps: "15s/direction", rest: "30s" },
        ],
      },
    ],
  },
  {
    id: "surf_paddle_pull",
    category: "athlete",
    name: "Paddle Pull",
    description: "Lat, rear delt, rotator cuff, grip, paddle-position endurance.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Vertical Pull (Paddle Position)",
        scheme: "4×8-10",
        prescriptions: [
          {
            exerciseId: "weighted_pullup",
            pool: ["weighted_pullup", "pullup", "neutral_grip_pulldown", "lat_pulldown"],
            sets: 4, reps: "8-10", rpe: 8, rest: "2 min",
          },
        ],
      },
      {
        title: "Horizontal Row",
        scheme: "4×10",
        prescriptions: [
          {
            exerciseId: "chest_supported_row",
            pool: ["chest_supported_row", "seal_row", "meadows_row", "t_bar_row"],
            sets: 4, reps: "10", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Single-Arm Row (Paddle Asymmetry)",
        scheme: "3×10/side",
        prescriptions: [
          {
            exerciseId: "db_row",
            pool: ["db_row", "kroc_row", "one_arm_lat_pulldown", "landmine_row"],
            sets: 3, reps: "10/side", rpe: 8, rest: "60s",
          },
        ],
      },
      {
        title: "Straight-Arm Pulldown",
        scheme: "3×15",
        prescriptions: [
          {
            exerciseId: "straight_arm_pulldown",
            pool: ["straight_arm_pulldown", "db_pullover"],
            sets: 3, reps: "15", rpe: 9, rest: "60s",
          },
        ],
      },
      {
        title: "Rear Delt + Rotator Cuff",
        scheme: "3×15",
        prescriptions: [
          {
            exerciseId: "face_pull",
            pool: ["face_pull", "reverse_pec_deck", "cable_rear_delt_fly", "high_cable_row"],
            sets: 3, reps: "15", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Grip + Forearm",
        scheme: "3×12",
        prescriptions: [
          {
            exerciseId: "hammer_curl",
            pool: ["hammer_curl", "reverse_curl", "cable_curl"],
            sets: 3, reps: "12", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Paddle-Position Endurance",
        scheme: "3×45s",
        prescriptions: [
          { exerciseId: "prone_back_extension_hold", sets: 3, reps: "45s", rest: "45s" },
        ],
      },
    ],
  },
  {
    id: "surf_legs",
    category: "athlete",
    name: "Surf Legs",
    description: "Unilateral, hip mobility, foot rehab. Bilateral load, no pivoting.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Foot + Ankle Rehab (Progressive)",
        scheme: "4 rounds — priority when fresh",
        prescriptions: [
          {
            exerciseId: "banded_peroneal_eversion",
            pool: ["banded_peroneal_eversion", "toe_yoga", "short_foot_drill"],
            sets: 3, reps: "15-20/side", rest: "30s",
          },
          {
            exerciseId: "heel_drop_eccentric",
            pool: ["heel_drop_eccentric", "calf_raise", "seated_calf_raise", "standing_calf_raise"],
            sets: 3, reps: "10", rest: "45s",
          },
          {
            exerciseId: "single_leg_balance_pad",
            pool: ["single_leg_balance_pad", "heel_toe_walks"],
            sets: 2, reps: "45s/side", rest: "30s",
          },
          {
            exerciseId: "single_leg_hop_stick",
            pool: ["single_leg_hop_stick", "lateral_hop_stick", "walk_jog_intervals"],
            sets: 3, reps: "5/side", rest: "60s",
          },
        ],
      },
      {
        title: "Bilateral Main (Quads)",
        scheme: "4×8-10",
        prescriptions: [
          {
            exerciseId: "leg_press",
            pool: ["leg_press", "hack_squat", "back_squat", "belt_squat"],
            sets: 4, reps: "8-10", rpe: 8, rest: "2 min",
          },
        ],
      },
      {
        title: "Unilateral Leg (Quads + Glute Med)",
        scheme: "3×8/side",
        prescriptions: [
          {
            exerciseId: "bulgarian_split_squat",
            pool: ["bulgarian_split_squat", "step_up", "single_leg_squat_goblet", "walking_lunge"],
            sets: 3, reps: "8/side", rpe: 8, rest: "75s",
          },
        ],
      },
      {
        title: "Hinge (Hamstrings + Glutes)",
        scheme: "3×10",
        prescriptions: [
          {
            exerciseId: "romanian_deadlift",
            pool: ["romanian_deadlift", "single_leg_rdl", "back_extension_45", "cable_pull_through"],
            sets: 3, reps: "10", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Hamstring Isolation",
        scheme: "3×12",
        prescriptions: [
          {
            exerciseId: "leg_curl",
            pool: ["leg_curl", "nordic_leg_curl", "single_leg_glute_bridge"],
            sets: 3, reps: "12", rpe: 9, rest: "60s",
          },
        ],
      },
      {
        title: "Glute Isolation",
        scheme: "3×12-15",
        prescriptions: [
          {
            exerciseId: "cable_kickback",
            pool: ["cable_kickback", "kas_glute_bridge", "single_leg_glute_bridge", "banded_glute_bridge"],
            sets: 3, reps: "12-15", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Balance (Under Fatigue)",
        scheme: "2 rounds — surf-stance stability",
        prescriptions: [
          {
            exerciseId: "single_leg_balance_pad",
            pool: ["single_leg_balance_pad", "single_leg_rdl_bw", "bosu_pop_up"],
            sets: 2, reps: "45s/side", rest: "30s",
          },
          { exerciseId: "turkish_getup", sets: 2, reps: "3/side", rest: "60s" },
        ],
      },
      {
        title: "Hip Mobility + Glute Med",
        scheme: "2 rounds",
        prescriptions: [
          { exerciseId: "cossack_squat", sets: 2, reps: "5/side" },
          { exerciseId: "hip_9090_transition", sets: 2, reps: "6 transitions" },
          { exerciseId: "lateral_band_walk", sets: 2, reps: "15/side" },
        ],
      },
      {
        title: "Grip + Core Carry",
        scheme: "3×40s",
        prescriptions: [
          { exerciseId: "farmer_march", sets: 3, reps: "40s", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "surf_pop_up_core",
    category: "athlete",
    name: "Pop-Up + Core",
    description: "The surf skill day. Pop-up practice + rotational power + anti-rotation core.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Pop-Up Practice",
        scheme: "5×5",
        note: "W1-2: no jump (slide the foot). W4-6: jump.",
        prescriptions: [
          {
            exerciseId: "pop_up_no_jump",
            pool: ["pop_up_no_jump", "pop_up"],
            sets: 5, reps: "5", rest: "60s",
          },
        ],
      },
      {
        title: "BOSU Pop-Up",
        scheme: "3×5",
        prescriptions: [
          { exerciseId: "bosu_pop_up", sets: 3, reps: "5", rest: "60s" },
        ],
      },
      {
        title: "Explosive Hinge",
        scheme: "4×10",
        prescriptions: [
          {
            exerciseId: "kb_swing",
            pool: ["kb_swing", "med_ball_slam"],
            sets: 4, reps: "10", rpe: 8, rest: "60s",
          },
        ],
      },
      {
        title: "Rotational Power",
        scheme: "3×10/side",
        prescriptions: [
          {
            exerciseId: "landmine_rotational_punch",
            pool: ["landmine_rotational_punch", "med_ball_rotational_throw"],
            sets: 3, reps: "10/side", rpe: 8, rest: "60s",
          },
        ],
      },
      {
        title: "Anti-Rotation + Rotation",
        scheme: "2 exercises × 3 sets",
        prescriptions: [
          { exerciseId: "pallof_press", sets: 3, reps: "12/side", rest: "45s" },
          { exerciseId: "side_plank_reach", sets: 3, reps: "8/side", rest: "45s" },
        ],
      },
    ],
  },
);

// ============================================================
// HYROX PREP — 6-week first-time block. Coach influences: Hunter McIntyre
// (Hyrox pedagogy), Nick Bare (hybrid athlete), Andy Galpin (block
// periodization: Accumulation → Intensification → Realization → Deload).
// Lumbar-aware: sled push introduced only W3 with upright-grip cue; W1-2
// use sled pull (upright, back-safe). RDL replaces deadlift in W1-2.
// ============================================================
TEMPLATES.push(
  // ---------- STRENGTH DAYS ----------
  {
    id: "hyrox_strength_pull",
    category: "hyrox",
    name: "Strength — Pull / Hinge",
    description: "Hinge day. Pulling anchors the sled-pull + row stations.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Main Hinge",
        scheme: "4×5-8",
        // Hinge pool defaults to lumbar-safe loader (back ext) → RDL →
        // Pull-through. Deadlift intentionally omitted; the spine guard also
        // enforces no 2-heavy-lift stacking.
        note: "Stop the set if bar speed drops noticeably — chase quality reps, not grinds.",
        prescriptions: [
          {
            exerciseId: "romanian_deadlift",
            pool: ["romanian_deadlift", "back_extension_45", "cable_pull_through", "rack_pull"],
            sets: 4, reps: "5-8", rpe: 7, rest: "2-3 min",
          },
        ],
      },
      {
        title: "Vertical Pull",
        scheme: "4×6-10",
        prescriptions: [
          {
            exerciseId: "weighted_pullup",
            pool: ["weighted_pullup", "pullup", "neutral_grip_pulldown"],
            sets: 4, reps: "6-10", rpe: 8, rest: "2 min",
          },
        ],
      },
      {
        title: "Horizontal Row",
        scheme: "4×10",
        prescriptions: [
          {
            exerciseId: "chest_supported_row",
            pool: ["chest_supported_row", "seal_row", "t_bar_row", "db_row"],
            sets: 4, reps: "10", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Farmer Carry",
        scheme: "4×40m",
        prescriptions: [
          { exerciseId: "farmer_carry", sets: 4, reps: "40m", rest: "60s" },
        ],
      },
      {
        title: "Rear Delt",
        scheme: "3×15",
        prescriptions: [
          {
            exerciseId: "face_pull",
            pool: ["face_pull", "reverse_pec_deck"],
            sets: 3, reps: "15", rpe: 9, rest: "45s",
          },
        ],
      },
      {
        title: "Arms — Finisher",
        scheme: "Superset — 3 rounds",
        // Aesthetic finisher. Biceps + triceps paired so you alternate stations
        // and keep the engine ticking. Keeps the "look great" side alive while
        // the rest of the block hunts Hyrox performance.
        prescriptions: [
          {
            exerciseId: "incline_db_curl",
            pool: ["incline_db_curl", "barbell_curl", "cable_curl", "hammer_curl"],
            sets: 3, reps: "10-12", rpe: 9, rest: "0s",
          },
          {
            exerciseId: "rope_pushdown",
            pool: ["rope_pushdown", "overhead_tricep_extension", "cable_overhead_extension"],
            sets: 3, reps: "12-15", rpe: 9, rest: "60s",
          },
        ],
      },
    ],
  },
  {
    id: "hyrox_strength_push",
    category: "hyrox",
    name: "Strength — Squat / Push",
    description: "Squat day. OHP + wallball for the ski-erg and wallball stations.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Main Squat",
        scheme: "4×5-8",
        // Back squat only (user doesn't do front squats); hack squat as the
        // machine-friendly alternative.
        note: "Stop the set if bar speed drops noticeably — chase quality reps, not grinds.",
        prescriptions: [
          {
            exerciseId: "back_squat",
            pool: ["back_squat", "hack_squat", "leg_press"],
            sets: 4, reps: "5-8", rpe: 7, rest: "2-3 min",
          },
        ],
      },
      {
        title: "Unilateral Leg",
        scheme: "3×8/side",
        prescriptions: [
          {
            exerciseId: "bulgarian_split_squat",
            pool: ["bulgarian_split_squat", "walking_lunge", "step_up"],
            sets: 3, reps: "8/side", rpe: 8, rest: "90s",
          },
        ],
      },
      {
        title: "Overhead Press",
        scheme: "4×6-8",
        prescriptions: [
          {
            exerciseId: "overhead_press",
            pool: ["overhead_press", "arnold_press", "landmine_press"],
            sets: 4, reps: "6-8", rpe: 8, rest: "2 min",
          },
        ],
      },
      {
        title: "Wallball",
        scheme: "3×20",
        prescriptions: [
          { exerciseId: "wallball", sets: 3, reps: "20", rest: "90s" },
        ],
      },
      {
        title: "Calves",
        scheme: "3×15",
        prescriptions: [
          { exerciseId: "calf_raise", sets: 3, reps: "15", rest: "45s" },
        ],
      },
      {
        title: "Shoulders + Chest — Finisher",
        scheme: "Superset — 3 rounds",
        // Side-delt + upper-chest pump. Side delts drive the "wide" look;
        // incline fly keeps chest tissue stimulated through the Hyrox block.
        prescriptions: [
          {
            exerciseId: "cable_lateral_raise",
            pool: ["cable_lateral_raise", "lateral_raise", "machine_lateral_raise"],
            sets: 3, reps: "12-15", rpe: 9, rest: "0s",
          },
          {
            exerciseId: "incline_cable_fly",
            pool: ["incline_cable_fly", "cable_fly", "incline_db_press", "pec_deck"],
            sets: 3, reps: "10-12", rpe: 9, rest: "60s",
          },
        ],
      },
    ],
  },

  // ---------- HYROX-SPECIFIC (phase-progressive) ----------
  {
    id: "hyrox_sim_intro",
    category: "hyrox",
    name: "Learn the Stations",
    description: "Short runs + stations. Technique focus.",
    influences: ["general"],
    blocks: [
      {
        title: "Movement Prep",
        scheme: "2 rounds",
        prescriptions: [
          { exerciseId: "kb_swing", sets: 2, reps: "15", rest: "60s" },
          { exerciseId: "goblet_squat_hold", sets: 2, reps: "30s", rest: "60s" },
        ],
      },
      {
        title: "Mini-Sim",
        scheme: "Circuit — 4 rounds, rest 2 min between rounds",
        prescriptions: [
          { exerciseId: "run", sets: 4, reps: "200m easy", rest: "0s" },
          { exerciseId: "ski_erg", sets: 4, reps: "150m", rest: "0s" },
          { exerciseId: "sled_pull", sets: 4, reps: "20m moderate", rest: "0s" },
          { exerciseId: "farmer_carry", sets: 4, reps: "30m", rest: "0s" },
          { exerciseId: "wallball", sets: 4, reps: "15 reps", rest: "2 min" },
        ],
      },
      {
        title: "Core Finish",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "plank", sets: 3, reps: "45s", rest: "30s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_race",
    category: "hyrox",
    name: "Race Simulation",
    description: "Full 400m runs + all 8 stations at race pace.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Race Sim",
        scheme: "Circuit — 8 rounds",
        prescriptions: [
          { exerciseId: "run", sets: 8, reps: "400m", rest: "0s" },
          { exerciseId: "ski_erg", sets: 1, reps: "500m", rest: "60s" },
          { exerciseId: "sled_push", sets: 1, reps: "25m moderate", rest: "60s" },
          { exerciseId: "sled_pull", sets: 1, reps: "25m", rest: "60s" },
          { exerciseId: "burpee_broad", sets: 1, reps: "40m", rest: "60s" },
          { exerciseId: "row_500", sets: 1, reps: "1000m", rest: "60s" },
          { exerciseId: "farmer_carry", sets: 1, reps: "200m", rest: "60s" },
          { exerciseId: "sandbag_lunge", sets: 1, reps: "100m", rest: "60s" },
          { exerciseId: "wallball", sets: 1, reps: "75 reps", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_light",
    category: "hyrox",
    name: "Light Skill",
    description: "Single round of each station, slow and clean.",
    influences: ["general"],
    blocks: [
      {
        title: "Single-Round Skill",
        scheme: "1 round of each station — slow + skillful",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "400m easy", rest: "60s" },
          { exerciseId: "ski_erg", sets: 1, reps: "250m", rest: "60s" },
          { exerciseId: "sled_pull", sets: 1, reps: "20m light", rest: "60s" },
          { exerciseId: "farmer_carry", sets: 1, reps: "60m", rest: "60s" },
          { exerciseId: "wallball", sets: 1, reps: "20", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_engine_easy",
    category: "hyrox",
    name: "Engine — Build",
    description: "Shorter intervals, longer rest. Aerobic development.",
    influences: ["general"],
    blocks: [
      {
        title: "Intervals",
        scheme: "6 rounds — rest 2 min",
        prescriptions: [
          { exerciseId: "run", sets: 6, reps: "400m moderate", rest: "2 min" },
        ],
      },
      {
        title: "Erg Finisher",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "ski_erg", sets: 3, reps: "200m", rest: "60s" },
          { exerciseId: "row_500", sets: 3, reps: "200m", rest: "60s" },
        ],
      },
    ],
  },

  // ---------- COMMERCIAL-GYM HYROX (no sled, no erg, no sandbag) ----------
  // Equivalent engine stimulus using one DB rack + skip rope + bodyweight.
  // Trains the same qualities as the race-equipped sim (compromised running,
  // mixed-modal fatigue, grip + hip hinge power) without needing to
  // monopolize a whole gym for 45 min.
  {
    id: "hyrox_sim_commercial_intro",
    category: "hyrox",
    name: "Learn (Commercial Gym)",
    description: "DBs + skip rope only. Short rounds, long rest. Learn transitions.",
    influences: ["general"],
    blocks: [
      {
        title: "Movement Prep",
        scheme: "2 rounds",
        prescriptions: [
          { exerciseId: "kb_swing", sets: 2, reps: "15", rest: "60s" },
          { exerciseId: "goblet_squat_hold", sets: 2, reps: "30s", rest: "60s" },
        ],
      },
      {
        title: "Mini-Sim",
        scheme: "Circuit — 3 rounds, rest 2 min between rounds",
        prescriptions: [
          { exerciseId: "jump_rope_continuous", sets: 3, reps: "60s", rest: "0s" },
          { exerciseId: "db_thruster", sets: 3, reps: "10", rest: "0s" },
          { exerciseId: "kb_swing", sets: 3, reps: "15", rest: "0s" },
          { exerciseId: "db_row", sets: 3, reps: "10/side", rest: "0s" },
          { exerciseId: "walking_lunge", sets: 3, reps: "16 steps", rest: "2 min" },
        ],
      },
      {
        title: "Core Finish",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "plank", sets: 3, reps: "45s", rest: "30s" },
        ],
      },
    ],
  },
  {
    // Compromised running with nothing but ground and a pair of dumbbells.
    //
    // hyrox_sim_commercial already covers a gym with no Hyrox kit, but it
    // swaps the runs for skipping — which is the wrong trade for a Hyrox
    // athlete whose limiter is the run and who has roads or a beach. This
    // keeps the running and substitutes only the machine stations:
    //   sled push  → loaded walking lunge (the closest free leg-drive cost)
    //   ski / row  → nothing; the runs carry the aerobic load instead
    //   wall ball  → DB thruster, same squat-to-overhead pattern
    //   sled pull  → DB row, the pulling pattern under fatigue
    // Burpee broad jump and farmer carry are kept as-is: they are race
    // movements that need no equipment at all, so there is no reason to
    // approximate them.
    id: "hyrox_sim_road",
    category: "hyrox",
    name: "Road Sim (No Machines)",
    description:
      "Compromised running with dumbbells only. Keeps the runs, substitutes the stations.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "800m easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "12", rest: "45s" },
        ],
      },
      {
        title: "Block 1 — Legs Under Fatigue",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "600m race pace", rest: "0s" },
          { exerciseId: "walking_lunge", sets: 3, reps: "40 steps loaded", rest: "90s" },
        ],
      },
      {
        title: "Block 2 — Push / Pull Under Fatigue",
        scheme: "3 rounds",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "600m race pace", rest: "0s" },
          { exerciseId: "db_thruster", sets: 3, reps: "15", rest: "0s" },
          { exerciseId: "db_row", sets: 3, reps: "12/side", rest: "90s" },
        ],
      },
      {
        title: "Block 3 — Race Movements",
        scheme: "2 rounds",
        prescriptions: [
          { exerciseId: "run", sets: 2, reps: "600m race pace", rest: "0s" },
          { exerciseId: "burpee_broad", sets: 2, reps: "40m", rest: "0s" },
          { exerciseId: "farmer_carry", sets: 2, reps: "100m heavy", rest: "90s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_commercial",
    category: "hyrox",
    name: "Race Pace (Commercial Gym)",
    description: "Full 6-station circuit using DBs + skip rope + bodyweight. Race pace.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "jump_rope_continuous", sets: 1, reps: "3 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Race Sim",
        scheme: "Circuit — 5 rounds",
        prescriptions: [
          { exerciseId: "jump_rope_continuous", sets: 5, reps: "90s", rest: "0s" },
          { exerciseId: "db_thruster", sets: 5, reps: "15", rest: "0s" },
          { exerciseId: "kb_swing", sets: 5, reps: "20", rest: "0s" },
          { exerciseId: "db_row", sets: 5, reps: "12/side", rest: "0s" },
          { exerciseId: "walking_lunge", sets: 5, reps: "20 steps", rest: "0s" },
          { exerciseId: "burpee", sets: 5, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Grip Finisher",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "farmer_carry", sets: 3, reps: "40m heavy", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_commercial_light",
    category: "hyrox",
    name: "Light Skill (Commercial Gym)",
    description: "Single round of each station, slow + clean. DBs + skip rope.",
    influences: ["general"],
    blocks: [
      {
        title: "Single-Round Skill",
        scheme: "1 round — slow + skillful",
        prescriptions: [
          { exerciseId: "jump_rope_continuous", sets: 1, reps: "3 min easy", rest: "60s" },
          { exerciseId: "db_thruster", sets: 1, reps: "12", rest: "60s" },
          { exerciseId: "kb_swing", sets: 1, reps: "15", rest: "60s" },
          { exerciseId: "db_row", sets: 1, reps: "10/side", rest: "60s" },
          { exerciseId: "walking_lunge", sets: 1, reps: "16 steps", rest: "60s" },
          { exerciseId: "farmer_carry", sets: 1, reps: "40m", rest: "60s" },
        ],
      },
    ],
  },

  // ---------- HYROX PAIRS (station blocks, shared-gym friendly) ----------
  // Same engine as a full race sim, same equipment, but reorganized so you
  // only hold ONE station at a time. Finish all your sets at Ski Erg, THEN
  // move to the sled area, THEN wall ball, etc. A gym-mate grabbing the sled
  // mid-session doesn't ruin anything — you weren't locked onto two.
  {
    id: "hyrox_sim_pairs_intro",
    category: "hyrox",
    name: "Learn (Station Blocks)",
    description: "Shorter runs + light stations, held one at a time. Learn transitions.",
    influences: ["general"],
    blocks: [
      {
        title: "Movement Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "4 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "12", rest: "60s" },
        ],
      },
      {
        title: "Block 1 — Ski Pairs",
        scheme: "3 rounds — hold the ski erg",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "200m easy", rest: "0s" },
          { exerciseId: "ski_erg", sets: 3, reps: "250m moderate", rest: "90s" },
        ],
      },
      {
        title: "Block 2 — Sled Pull Pairs",
        scheme: "3 rounds — hold the sled",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "200m easy", rest: "0s" },
          { exerciseId: "sled_pull", sets: 3, reps: "20m moderate", rest: "90s" },
        ],
      },
      {
        title: "Block 3 — Wall Ball Pairs",
        scheme: "2 rounds — hold the wall ball",
        prescriptions: [
          { exerciseId: "run", sets: 2, reps: "200m easy", rest: "0s" },
          { exerciseId: "wallball", sets: 2, reps: "12", rest: "90s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_pairs",
    category: "hyrox",
    name: "Race Pace (Station Blocks)",
    description: "Full equipment, held one at a time. Compromised running + 3 stations per session.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Block 1 — Ski Erg Pairs",
        scheme: "4 rounds — hold the ski erg",
        prescriptions: [
          { exerciseId: "run", sets: 4, reps: "400m race pace", rest: "0s" },
          { exerciseId: "ski_erg", sets: 4, reps: "500m hard", rest: "2 min" },
        ],
      },
      {
        title: "Block 2 — Sled Pairs",
        scheme: "4 rounds — hold the sled area",
        prescriptions: [
          { exerciseId: "run", sets: 4, reps: "400m race pace", rest: "0s" },
          { exerciseId: "sled_push", sets: 4, reps: "25m moderate", rest: "0s" },
          { exerciseId: "sled_pull", sets: 4, reps: "25m moderate", rest: "2 min" },
        ],
      },
      {
        title: "Block 3 — Wall Ball + Lunge Pairs",
        scheme: "3 rounds — hold wall-ball station",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "400m race pace", rest: "0s" },
          { exerciseId: "wallball", sets: 3, reps: "20", rest: "0s" },
          { exerciseId: "sandbag_lunge", sets: 3, reps: "30m", rest: "2 min" },
        ],
      },
      {
        // Burpee broad jump and row were missing from every paired sim, so
        // an athlete running this block never touched two of the race's
        // eight stations — and the burpee broad jump is the one that ends
        // people's races. They only appeared in hyrox_sim_race, which a
        // block whose week patterns failed to write never reaches.
        title: "Block 4 — Burpee + Row Pairs",
        scheme: "2 rounds — the two that get skipped",
        prescriptions: [
          { exerciseId: "run", sets: 2, reps: "400m race pace", rest: "0s" },
          { exerciseId: "burpee_broad", sets: 2, reps: "40m", rest: "0s" },
          { exerciseId: "row_500", sets: 2, reps: "500m", rest: "2 min" },
        ],
      },
      {
        title: "Finisher — Farmer Carry",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "farmer_carry", sets: 3, reps: "100m heavy", rest: "90s" },
        ],
      },
    ],
  },
  {
    // A full gym that happens to be missing a sled, a ski erg and a high
    // wall-ball target — the Punta del Este case.
    //
    // The substitutions, and what each one keeps:
    //   ski erg    → row. Same machine family, same trunk-and-pull cost, and
    //                it doubles as reps on a race station that was missing
    //                from every paired sim until recently.
    //   sled push  → heavy walking lunge. Not the friction, but the closest
    //                free version of continuous leg drive with no eccentric
    //                rest, and unilateral like the sled.
    //   sled pull  → barbell row for reps under fatigue. Hand-over-hand is
    //                lats, posterior chain and grip with no let-up; a heavy
    //                row is the nearest thing a normal gym has.
    //   wall ball  → DB thruster. A low target turns a wall ball into a
    //                different movement, so the thruster keeps the full
    //                squat-to-overhead instead of faking the throw.
    //
    // Burpee broad jump, sandbag lunge and farmer carry are the real thing
    // and stay as they are.
    id: "hyrox_sim_no_sled",
    category: "hyrox",
    name: "Race Pace (No Sled or Ski)",
    description:
      "Full gym without a sled, ski erg or high target. Row, lunge and thruster stand in.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "12", rest: "60s" },
        ],
      },
      {
        title: "Block 1 — Row Pairs",
        scheme: "3 rounds — the ski stand-in, and the row station itself",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "400m race pace", rest: "0s" },
          { exerciseId: "row_500", sets: 3, reps: "500m hard", rest: "2 min" },
        ],
      },
      {
        title: "Block 2 — Sled Stand-ins",
        scheme: "3 rounds — leg drive, then pull",
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "400m race pace", rest: "0s" },
          { exerciseId: "walking_lunge", sets: 3, reps: "40 steps heavy", rest: "0s" },
          { exerciseId: "barbell_row", sets: 3, reps: "12 heavy", rest: "2 min" },
        ],
      },
      {
        title: "Block 3 — Race Movements",
        scheme: "2 rounds — these need no substitute",
        prescriptions: [
          { exerciseId: "run", sets: 2, reps: "400m race pace", rest: "0s" },
          { exerciseId: "burpee_broad", sets: 2, reps: "40m", rest: "0s" },
          { exerciseId: "sandbag_lunge", sets: 2, reps: "30m", rest: "2 min" },
        ],
      },
      {
        title: "Block 4 — Thruster Pairs",
        scheme: "2 rounds — wall ball without the target",
        prescriptions: [
          { exerciseId: "run", sets: 2, reps: "400m race pace", rest: "0s" },
          { exerciseId: "db_thruster", sets: 2, reps: "20", rest: "2 min" },
        ],
      },
      {
        title: "Finisher — Farmer Carry",
        scheme: "2×",
        prescriptions: [
          { exerciseId: "farmer_carry", sets: 2, reps: "100m heavy", rest: "90s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_test",
    category: "hyrox",
    name: "Time Trial",
    description: "Peak-week benchmark. One honest effort, start-to-finish, timed.",
    influences: ["galpin", "general"],
    blocks: [
      {
        title: "Warmup",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "5 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "10", rest: "60s" },
        ],
      },
      {
        title: "Time Trial — Go Straight Through",
        scheme: "Do stations in order. Don't stop until you finish. Start a stopwatch.",
        // Peak-week benchmark. Hunter McIntyre: test one honest effort so you
        // know what Hyrox pace actually feels like before race day.
        // All rests are 0 by design — the point is one continuous effort —
        // and they're explicitly omitted so the UI doesn't show "rest 0s"
        // between every row. Stations are the shape; the clock is the test.
        note: "Log the finish time as a benchmark when done so next block has a target to beat.",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "1000m race pace" },
          { exerciseId: "ski_erg", sets: 1, reps: "500m hard" },
          { exerciseId: "sled_push", sets: 1, reps: "25m moderate" },
          { exerciseId: "sled_pull", sets: 1, reps: "25m" },
          { exerciseId: "run", sets: 1, reps: "1000m race pace" },
          { exerciseId: "wallball", sets: 1, reps: "50 reps" },
          { exerciseId: "run", sets: 1, reps: "1000m race pace" },
        ],
      },
      {
        title: "Cooldown",
        scheme: "5 min easy",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "5 min walk" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_short",
    category: "hyrox",
    name: "Short Sim (Mid-Week)",
    description: "25-min race-pace sim. Compromised running + 2 stations. Hunts your weakness.",
    influences: ["general"],
    blocks: [
      {
        title: "Race Prep",
        scheme: "1 round",
        prescriptions: [
          { exerciseId: "easy_bike", sets: 1, reps: "4 min easy" },
          { exerciseId: "kb_swing", sets: 2, reps: "10", rest: "45s" },
        ],
      },
      {
        title: "Short Sim — Pick 2 Stations",
        scheme: "3 rounds — rotate stations by week",
        // Short mid-week sim. Attacks compromised running + whichever 2
        // stations felt worst on Tuesday. Default pair = ski + sled, rotate.
        prescriptions: [
          { exerciseId: "run", sets: 3, reps: "400m race pace", rest: "0s" },
          { exerciseId: "ski_erg", sets: 3, reps: "500m hard", rest: "0s" },
          { exerciseId: "run", sets: 3, reps: "400m race pace", rest: "0s" },
          { exerciseId: "sled_push", sets: 3, reps: "25m moderate", rest: "2 min" },
        ],
      },
      {
        title: "Grip Finisher",
        scheme: "3×",
        prescriptions: [
          { exerciseId: "farmer_carry", sets: 3, reps: "60m heavy", rest: "60s" },
        ],
      },
    ],
  },
  {
    id: "hyrox_sim_pairs_light",
    category: "hyrox",
    name: "Light Skill (Station Blocks)",
    description: "One pair at each station, slow + clean.",
    influences: ["general"],
    blocks: [
      {
        title: "Single-Round Skill",
        scheme: "1 round of each pair — slow + skillful",
        prescriptions: [
          { exerciseId: "run", sets: 1, reps: "400m easy", rest: "60s" },
          { exerciseId: "ski_erg", sets: 1, reps: "300m easy", rest: "60s" },
          { exerciseId: "run", sets: 1, reps: "400m easy", rest: "60s" },
          { exerciseId: "sled_pull", sets: 1, reps: "25m light", rest: "60s" },
          { exerciseId: "run", sets: 1, reps: "400m easy", rest: "60s" },
          { exerciseId: "wallball", sets: 1, reps: "15", rest: "60s" },
        ],
      },
    ],
  },
);

export function templatesFor(category: Category): Template[] {
  return TEMPLATES.filter((t) => t.category === category);
}

export function findTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
