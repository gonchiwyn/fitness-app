/**
 * Hyrox station reference — the race standard each station is measured
 * against, and what actually makes it hard.
 *
 * Why this exists: the sim templates prescribe "25m moderate" and nothing
 * else. With no target to aim at, you pick a load by feel, and by feel
 * everyone picks light — a 32 kg wheeled sled against a 152 kg sled on turf
 * reads as "I handled the sled fine" when the station was never trained.
 *
 * Loads are Men's Open, the division being trained for. `hardPart` is the
 * thing a gym substitution usually loses: wheels remove the sled's friction,
 * dumbbells at your sides remove the sandbag's trunk compression. Getting
 * those wrong matters more than the kilos.
 */

export type HyroxStation = {
  label: string;
  /** Race load in kg. Absent for stations that aren't load-based. */
  raceLoadKg?: number;
  /** How the race load is expressed, when "kg" alone would mislead. */
  loadNote?: string;
  /** Race distance or rep count. */
  raceVolume: string;
  /** What a gym version most often gets wrong. */
  hardPart?: string;
  /**
   * Sensible jump when progressing this station. A sled climbing 2.5 kg a
   * week — the barbell step — would need a year to reach race load, so these
   * are sized to the station, not to a plate tree.
   */
  stepKg: number;
};

export const HYROX_STATIONS: Record<string, HyroxStation> = {
  ski_erg: {
    label: "Ski erg",
    raceVolume: "1000 m",
    stepKg: 0,
  },
  sled_push: {
    label: "Sled push",
    raceLoadKg: 152,
    loadNote: "total sled weight, on turf",
    raceVolume: "50 m",
    hardPart:
      "Friction. A sled on wheels is a different exercise — if that's all you have, load it far heavier to get near the same resistance.",
    stepKg: 20,
  },
  sled_pull: {
    label: "Sled pull",
    raceLoadKg: 103,
    loadNote: "total sled weight, on turf",
    raceVolume: "50 m",
    hardPart:
      "Hand-over-hand under tension with no rest for the posterior chain. Wheels remove most of it.",
    stepKg: 15,
  },
  burpee_broad: {
    label: "Burpee broad jump",
    raceVolume: "80 m",
    hardPart: "Bodyweight only — the cost is the chest-to-floor and the jump distance.",
    stepKg: 0,
  },
  row_500: {
    label: "Row",
    raceVolume: "1000 m",
    stepKg: 0,
  },
  farmer_carry: {
    label: "Farmer carry",
    raceLoadKg: 24,
    loadNote: "per hand",
    raceVolume: "200 m",
    hardPart: "Grip over distance. Kettlebells hang differently from dumbbells.",
    stepKg: 4,
  },
  sandbag_lunge: {
    label: "Sandbag lunge",
    raceLoadKg: 20,
    loadNote: "sandbag, across the shoulders",
    raceVolume: "100 m",
    hardPart:
      "Where the weight sits. On the shoulders it compresses the trunk and wrecks your breathing; dumbbells at your sides don't, whatever they weigh.",
    stepKg: 5,
  },
  wallball: {
    label: "Wall balls",
    raceLoadKg: 6,
    loadNote: "to a 3 m target",
    raceVolume: "100 reps",
    hardPart: "Target height. A low target turns it into a different movement.",
    stepKg: 1,
  },
};

export function isHyroxStation(exerciseId: string): boolean {
  return exerciseId in HYROX_STATIONS;
}

/** Loaded stations only — the ones where recording a weight means something. */
export function isLoadedStation(exerciseId: string): boolean {
  return (HYROX_STATIONS[exerciseId]?.raceLoadKg ?? 0) > 0;
}

const LB_PER_KG = 2.2046;

export function toDisplay(kg: number, units: "kg" | "lb"): string {
  if (units === "kg") return `${Math.round(kg)}kg`;
  return `${Math.round(kg * LB_PER_KG)}lb`;
}

/**
 * This week's load call for a station: what to use, and where that sits
 * against the race.
 *
 * Progression is driven by what was actually logged, not by a percentage of
 * the race standard — a sled's resistance depends so heavily on surface that
 * "60% of 152 kg" is meaningless across two different gyms. The standard is
 * shown as context so the gap is visible, which is the part that was missing.
 */
export function stationLoadHint(
  exerciseId: string,
  lastKg: number | undefined,
  lastRpe: number | undefined,
  units: "kg" | "lb"
): { target?: number; advice: string; context: string } | null {
  const s = HYROX_STATIONS[exerciseId];
  if (!s || !s.raceLoadKg) return null;

  const race = `Race: ${toDisplay(s.raceLoadKg, units)}${s.loadNote ? ` ${s.loadNote}` : ""}`;

  if (!lastKg) {
    return {
      advice: `No load recorded yet. Note what you use and this starts tracking.`,
      context: race,
    };
  }

  const pct = Math.round((lastKg / s.raceLoadKg) * 100);
  const context = `${race} — you're at ${pct}%`;

  // At or past race load: stop chasing weight, chase the race's distance.
  if (pct >= 100) {
    return {
      target: lastKg,
      advice: `At race load. Hold it and build the distance toward ${s.raceVolume}.`,
      context,
    };
  }
  // No RPE recorded — can't tell whether the last load was easy or brutal.
  if (!lastRpe) {
    return {
      target: lastKg,
      advice: `Last: ${toDisplay(lastKg, units)}. Add an RPE and this starts recommending.`,
      context,
    };
  }
  if (lastRpe <= 7) {
    const next = Math.min(s.raceLoadKg, lastKg + s.stepKg);
    return {
      target: next,
      advice: `Last was RPE ${lastRpe} — go to ${toDisplay(next, units)}`,
      context,
    };
  }
  if (lastRpe === 8) {
    return { target: lastKg, advice: `Last was RPE 8 — hold ${toDisplay(lastKg, units)}`, context };
  }
  const next = Math.max(0, lastKg - s.stepKg);
  return {
    target: next,
    advice: `Last was RPE ${lastRpe} — back off to ${toDisplay(next, units)}`,
    context,
  };
}
