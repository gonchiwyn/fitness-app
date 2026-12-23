"use client";

import { use, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import BackLink from "@/components/BackLink";
import { format } from "date-fns";
import clsx from "clsx";
import { db, getProfile, saveProfile } from "@/lib/db";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { findSwapAlternatives, generateWorkout } from "@/lib/generator";
import { EXERCISES, getExercise } from "@/lib/data/exercises";
import { EYEBROW, MODAL_BACKDROP, MODAL_PANEL, STAT } from "@/lib/ui";
import { categoryColor } from "@/lib/categoryTheme";
import {
  HYROX_STATIONS,
  isLoadedStation,
  stationLoadHint,
} from "@/lib/data/hyroxStations";
import { maxesFromSession, type MaxUpdate } from "@/lib/progression";
import {
  BENCHMARK_META,
  CATEGORIES,
  CATEGORY_LABELS,
  CORE_FOCUS_LABELS,
  EQUIPMENT_PRESET_INCLUDES,
  getBlockPhase,
  parseDateOnly,
  EXERCISE_TO_BENCHMARK,
  TRACKED_LIFTS,
  type Category,
  type CoachInfluence,
  type CoreFocus,
  type EquipmentPreset,
  type LoggedBlock,
  type LoggedPrescription,
  type LoggedSet,
  type Profile,
  type Session,
  type SessionRating,
  type Workout,
  type WorkoutModifiers,
} from "@/lib/types";
import ModifierPanel from "@/components/ModifierPanel";
import TemplatePicker from "@/components/TemplatePicker";

const INFLUENCE_LABELS: Record<CoachInfluence, string> = {
  galpin: "Galpin",
  attia: "Attia",
  huberman: "Huberman",
  patrick: "Patrick",
  hemsworth: "Hemsworth",
  general: "Foundational",
};

// Which exercise ids trigger the top-set RPE+weight capture on their card.
// Mirror of TRACKED_LIFTS — kept as a Set for O(1) lookup in the render loop.
const TRACKED_LIFT_IDS = new Set<string>(TRACKED_LIFTS.map((l) => l.id));

// Aerobic-cardio exercise ids. A block made exclusively of these is a cardio
// block regardless of session category — a 20-min easy bike inside a Recovery
// session shouldn't display "3 rounds done." Covers run, cycling, rowing,
// skiing, swimming; deliberately excludes sled push/pull (strength-endurance).
const CARDIO_EXERCISE_IDS = new Set<string>([
  "run", "sprint",
  "easy_bike", "bike_erg",
  "easy_row", "row_500", "row_2k",
  "ski_erg",
  "swim", "swim_easy",
]);

function isCardioShapedBlock(block: LoggedBlock): boolean {
  if (block.prescriptions.length === 0) return false;
  return block.prescriptions.every((p) => CARDIO_EXERCISE_IDS.has(p.exerciseId));
}

/**
 * One continuous cardio effort — "Easy Bike, 20 min" — as opposed to a
 * cardio-only CIRCUIT like 3 rounds of 400m run into a 500m row.
 *
 * The rounds adjuster is hidden for the former, where "3 rounds done" would
 * be nonsense. It was hiding for the latter too, which left a multi-round
 * circuit as the one kind of block whose rounds you couldn't correct when
 * you cut it short — exactly the thing the adjuster exists for.
 */
function isSingleEffortCardio(block: LoggedBlock): boolean {
  return (
    isCardioShapedBlock(block) &&
    block.prescriptions.every((p) => (p.prescribedSets ?? 1) <= 1)
  );
}

// Block "mode" inferred from scheme string — drives visual grouping
type BlockMode = "superset" | "circuit" | "amrap" | "emom" | "for_time" | "straight";

function detectBlockMode(scheme: string | undefined, prescriptionCount: number): BlockMode {
  const s = (scheme ?? "").toLowerCase();
  if (s.includes("superset")) return "superset";
  if (s.includes("emom")) return "emom";
  if (s.includes("amrap")) return "amrap";
  // "for time", "time trial", or any mention of a stopwatch / "go straight
  // through" means this is a one-round continuous effort — never a counted
  // rounds pattern. The rounds adjuster is explicitly hidden for this mode.
  if (
    s.includes("for time") ||
    s.includes("time trial") ||
    s.includes("stopwatch") ||
    s.includes("straight through") ||
    s.includes("one continuous")
  ) return "for_time";
  if (s.includes("circuit") || s.includes("giant set") || (s.includes("round") && prescriptionCount > 1)) return "circuit";
  return "straight";
}

const MODE_LABELS: Record<BlockMode, string> = {
  superset: "SUPERSET",
  circuit: "CIRCUIT",
  amrap: "AMRAP",
  emom: "EMOM",
  for_time: "FOR TIME",
  straight: "STRAIGHT SETS",
};

// Parse a rest string like "2 min", "90s", "0s", "2-3 min" into seconds.
// Used to compare rests inside a block and pick the one that represents the
// "end-of-round" break. Returns 0 for falsy / unparseable input.
function parseRestSeconds(rest: string | undefined): number {
  if (!rest) return 0;
  const r = rest.toLowerCase();
  const minMatch = r.match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*min/);
  if (minMatch) {
    const a = parseFloat(minMatch[1]);
    const b = minMatch[2] ? parseFloat(minMatch[2]) : a;
    return ((a + b) / 2) * 60;
  }
  const secMatch = r.match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*s/);
  if (secMatch) {
    const a = parseFloat(secMatch[1]);
    const b = secMatch[2] ? parseFloat(secMatch[2]) : a;
    return (a + b) / 2;
  }
  return 0;
}

// Zero-rest means "go straight into the next thing" — showing a "rest 0s"
// stat on the card implies a pause that doesn't exist. Hide it.
function isZeroRest(rest: string | undefined): boolean {
  return parseRestSeconds(rest) === 0;
}

// The "round rest" for a block — the pause between rounds (or sets of the one
// exercise). In a circuit/superset the templates encode this on the LAST
// prescription's `rest` field (the preceding exercises have 0s "go straight in"
// rests). For a straight single-exercise block that same rest field is the
// between-sets rest. Picking the largest rest in the block captures both
// patterns correctly; first-prescription-only gave the wrong answer for sims.
function roundRestForBlock(block: LoggedBlock): string | undefined {
  if (block.prescriptions.length === 0) return undefined;
  let bestRest: string | undefined;
  let bestSec = 0;
  for (const p of block.prescriptions) {
    const sec = parseRestSeconds(p.rest);
    if (sec > bestSec) {
      bestSec = sec;
      bestRest = p.rest;
    }
  }
  return bestRest;
}

// Rebuild the block scheme header from the actual prescriptions so it can't
// drift from the individual set×rep rows. Keeps the "SUPERSET"/"CIRCUIT"
// qualifier if the template had one. Rest label reflects whether the block
// groups exercises (between rounds) or is a single lift (between sets).
function computeSchemeHeader(block: LoggedBlock): string {
  const staticScheme = (block as { scheme?: string }).scheme ?? "";
  const qualifiers = [
    { key: "superset", label: "Superset" },
    { key: "circuit", label: "Circuit" },
    { key: "amrap", label: "AMRAP" },
    { key: "emom", label: "EMOM" },
    { key: "for time", label: "For Time" },
  ];
  const q = qualifiers.find((x) => staticScheme.toLowerCase().includes(x.key));
  // The block header's SUPERSET / CIRCUIT / etc. badge is rendered as its
  // own pill in the JSX — don't also prepend the word to the scheme text or
  // we end up with "SUPERSETSuperset · 3 rounds: …". `q` is still needed
  // below as a signal for isGroupedScheme.
  const prefix = "";

  const rest = roundRestForBlock(block);
  // Grouped (>1 exercise and some grouping scheme): put the "between rounds"
  // rest in the header so the user knows it marks a full-round boundary (the
  // connector lines between cards show the within-round transitions).
  // Single exercise: rest is already shown on the card with "between sets",
  // so don't repeat it here. Straight-sets with multiple exercises in order:
  // rest is per-exercise, also shown on the card.
  const isGroupedScheme =
    staticScheme.toLowerCase().includes("round") ||
    !!q;
  const multi = block.prescriptions.length > 1;
  // "Between rounds" only makes sense when there IS more than one round —
  // otherwise it's a single-round block where the rest sits between each
  // movement (and the connectors already show that). Also skip it when
  // every exercise has the same non-zero rest — the connectors already
  // say it on every transition, so the header would just double-count.
  const firstSets = block.prescriptions[0]?.prescribedSets ?? 1;
  const multipleRounds = firstSets > 1;
  const allRestsIdentical = block.prescriptions.every(
    (p) => p.rest === block.prescriptions[0]?.rest
  );
  const restSuffix =
    rest && multi && isGroupedScheme && multipleRounds && !allRestsIdentical
      ? ` — rest ${rest} between rounds`
      : "";

  if (block.prescriptions.length === 0) return staticScheme;
  // If all prescriptions share the same sets and reps, use a single summary.
  const first = block.prescriptions[0];
  const allSame = block.prescriptions.every(
    (p) => p.prescribedSets === first.prescribedSets && p.prescribedReps === first.prescribedReps
  );
  if (allSame) {
    // Cardio-shaped blocks are duration-based — "1 × 20 min Z2" reads weird
    // when the "1" is implicit. Drop the sets prefix entirely in that case.
    if (isCardioShapedBlock(block) && first.prescribedSets === 1) {
      return `${prefix}${first.prescribedReps}${restSuffix}`;
    }
    return `${prefix}${first.prescribedSets} × ${first.prescribedReps}${restSuffix}`;
  }
  // Multi-exercise block with varying reps. Two shapes:
  //  - Grouped (circuit / superset / "N rounds of" scheme): the shared sets
  //    number is a round count — show as "N rounds: A → B → C" so the
  //    sequence reads as a flow.
  //  - Sequential (DO IN ORDER, no grouping scheme): each exercise has its
  //    own sets/reps and the user does them to completion one after the
  //    other — the block header would just invent a summary, so stay quiet
  //    and let each card speak for itself.
  const reps = block.prescriptions.map((p) => String(p.prescribedReps));
  const sets = block.prescriptions.map((p) => p.prescribedSets);
  if (isGroupedScheme) {
    const setsSummary = sets.every((s) => s === sets[0]) ? `${sets[0]}` : `${Math.min(...sets)}-${Math.max(...sets)}`;
    const roundsWord = sets[0] === 1 ? "round" : "rounds";
    return `${prefix}${setsSummary} ${roundsWord}: ${reps.join(" → ")}${restSuffix}`;
  }
  // Sequential: just the qualifier prefix (if any), nothing else. The
  // "DO IN ORDER" badge the UI adds + each card's own sets×reps is enough.
  return prefix.replace(/\s*·\s*$/, "");
}

export default function WorkoutForCategory({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const lockedTemplateId = searchParams.get("template") ?? undefined;
  // Optional ?date=YYYY-MM-DD — when navigating from a preview / past day,
  // we build (or open) the session for THAT date, not today's.
  const dateParam = searchParams.get("date") ?? undefined;

  const cat = category as Category;
  const validCat = (CATEGORIES as readonly string[]).includes(cat);

  // Sport is a log-only category — nothing to generate. Bounce to the picker
  // (which opens the SportLogModal on the /workout index).
  useEffect(() => {
    if (cat === "sport") router.replace("/workout");
  }, [cat, router]);

  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [corePickerOpen, setCorePickerOpen] = useState(false);
  // When true, all collapsible blocks force expand — used for Print/PDF export
  const [printExpandAll, setPrintExpandAll] = useState(false);
  // Strength estimates moved by finishing this session, shown once.
  const [maxUpdates, setMaxUpdates] = useState<MaxUpdate[]>([]);

  useEffect(() => {
    if (!validCat) return;
    (async () => {
      // Target date defaults to today; overridden by ?date= when navigating
      // from a preview / past-day tap so the same session appears each time.
      const targetDateStr = dateParam ?? format(new Date(), "yyyy-MM-dd");
      const targetDate = new Date(targetDateStr + "T00:00:00");
      const p = await getProfile();
      setProfile(p);

      // Prefer finished sessions over drafts so a Home "I did this ✓"
      // (retroactive session with finishedAt set) wins over any leftover
      // draft the workout builder may have created earlier.
      const candidates = await db.sessions
        .where("date")
        .equals(targetDateStr)
        .filter(
          (s) => s.category === cat && (!lockedTemplateId || s.workoutId.includes(lockedTemplateId))
        )
        .toArray();
      const existing =
        candidates.find((s) => s.finishedAt) ??
        candidates.find((s) => s.startedAt) ??
        candidates[0];

      if (existing) {
        setSession(existing);
        setLoading(false);
        return;
      }

      const initialModifiers: WorkoutModifiers = lockedTemplateId
        ? { templateId: lockedTemplateId }
        : {};
      // Pass targetDate as the seed so the workout for that day is stable
      // (won't regenerate to something different next time it's opened).
      const workout = await generateWorkout(cat, p, targetDate, initialModifiers);
      const fresh = workoutToSession(workout);
      const id = await db.sessions.add(fresh);
      setSession({ ...fresh, id });
      setLoading(false);
    })();
  }, [cat, validCat, lockedTemplateId, dateParam]);

  if (!validCat) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 text-center">
        <p className="text-text-muted">Unknown category.</p>
        <Link href="/workout" className="text-accent mt-3 inline-block">← Back</Link>
      </div>
    );
  }

  if (loading || !session || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 text-center text-text-muted">
        Building your session…
      </div>
    );
  }

  const update = async (mutator: (s: Session) => Session) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = mutator(prev);
      if (next.id !== undefined) db.sessions.put(next);
      return next;
    });
  };

  const discard = async () => {
    if (!session.id) return;
    if (!confirm("Discard this preview? It won't show in your history.")) return;
    await db.sessions.delete(session.id);
    router.push("/");
  };

  // Rebuild this session's blocks from the current templates. Used when the
  // template library or coaching logic has been updated and the user wants
  // the newer version without losing their date/category slot.
  const regenerate = async () => {
    if (!session.id) return;
    if (session.startedAt) return; // safety: don't regenerate an in-progress session
    if (!confirm("Regenerate this workout from the latest templates?")) return;
    await db.sessions.delete(session.id);
    // Reload — the page will generate a fresh session on mount
    window.location.reload();
  };

  const finish = async () => {
    if (!session.id) return;
    const now = Date.now();
    // Stamp block name at finish time so the history calendar can group
    // consecutive days inside the same block into one continuous stripe.
    const next = {
      ...session,
      startedAt: session.startedAt ?? now,
      finishedAt: now,
      focusName: session.focusName ?? profile.currentFocus?.name,
    };
    setSession(next);
    await db.sessions.put(next);

    // Feed any logged top sets back into the stored strength estimates, so
    // next week's weight targets move with the athlete instead of staying
    // pinned to whatever was typed during onboarding. Surfaced, not silent —
    // these numbers drive what the app tells you to lift.
    const { maxes, updates } = maxesFromSession(next, profile);
    if (updates.length > 0) {
      await saveProfile({ maxes });
      setProfile({ ...profile, maxes });
      setMaxUpdates(updates);
    }
    // Stay on the page — the rating prompt shows in place of the button
  };

  // Accidental tap on "I did this ✓" shouldn't be a one-way door. Clearing
  // finishedAt + rating returns the session to the in-progress state with
  // every logged set still intact.
  const unfinish = async () => {
    if (!session.id) return;
    if (!confirm("Mark this workout as not done? Your logged sets stay.")) return;
    const next: Session = { ...session, finishedAt: undefined, rating: undefined };
    setSession(next);
    await db.sessions.put(next);
  };

  const rateAndGoHome = async (rating: SessionRating) => {
    if (!session.id) return;
    const next = { ...session, rating };
    setSession(next);
    await db.sessions.put(next);
    router.push("/");
  };

  const regenerateWithModifiers = async (modifiers: WorkoutModifiers) => {
    if (!session.id) return;
    if (session.finishedAt) {
      if (!confirm("Regenerate this workout? The completion mark will be lost.")) {
        return;
      }
    }
    await db.sessions.delete(session.id);
    setLoading(true);
    const seed = new Date();
    seed.setMilliseconds(seed.getMilliseconds() + Math.floor(Math.random() * 1000));
    const workout = await generateWorkout(cat, profile, seed, modifiers);
    workout.id = `${workout.id}-${Date.now()}`;
    const fresh = workoutToSession(workout);
    const id = await db.sessions.add(fresh);
    setSession({ ...fresh, id });
    setLoading(false);
  };

  // "Not today" — drop this specific exercise from THIS session only. The
  // template stays intact for future days; we just don't do it now (tender
  // joint, tired, whatever the reason).
  const skipExercise = (blockIdx: number, prescIdx: number) => {
    update((s) => {
      const blocks = [...s.blocks];
      const block = { ...blocks[blockIdx] };
      block.prescriptions = block.prescriptions.filter((_, i) => i !== prescIdx);
      // Drop blocks that end up empty so the UI doesn't render a stub.
      blocks[blockIdx] = block;
      return { ...s, blocks: blocks.filter((b) => b.prescriptions.length > 0) };
    });
  };

  const swapExercise = (blockIdx: number, prescIdx: number, newExerciseId: string) => {
    update((s) => {
      const blocks = [...s.blocks];
      const block = { ...blocks[blockIdx] };
      const prescriptions = [...block.prescriptions];
      const old = prescriptions[prescIdx];
      prescriptions[prescIdx] = {
        ...old,
        exerciseId: newExerciseId,
        loadHint: undefined,
        sets: old.sets.map((set) => ({ ...set, completed: false })),
        notes: old.notes,
      };
      block.prescriptions = prescriptions;
      blocks[blockIdx] = block;
      return { ...s, blocks };
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-5 py-5 space-y-5">
      {/* HEADER */}
      <header className="space-y-4 no-print">
        <div className="flex items-center justify-between">
          <BackLink fallback="/" className="text-text-dim text-sm" />
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setPrintExpandAll(true);
                // Give React one frame to render all blocks expanded before printing
                setTimeout(() => {
                  window.print();
                  setPrintExpandAll(false);
                }, 100);
              }}
              className="text-xs text-text-dim hover:text-text-muted px-3 py-1.5 rounded-lg border border-border"
              aria-label="Print or save as PDF"
              title="Print or save as PDF"
            >
              ⤓ Print
            </button>
            <button
              onClick={() => setPickerOpen(true)}
              className="text-xs text-text-dim hover:text-text-muted px-3 py-1.5 rounded-lg border border-border"
            >
              ⇄ Change
            </button>
          </div>
        </div>

        {/* Category, date and duration were three stacked lines around a
            32px title — close to 150px of masthead before any training
            content. Folded into one eyebrow above the name. */}
        <div>
          <div className={clsx(EYEBROW, "flex items-center gap-1.5")}>
            <span style={{ color: categoryColor(cat).solid }}>
              {CATEGORY_LABELS[cat]}
            </span>
            <span>·</span>
            <span>{format(parseDateOnly(session.date), "EEE MMM d")}</span>
            {session.modifiers?.timeMinutes ? (
              <>
                <span>·</span>
                <span>{session.modifiers.timeMinutes} min</span>
              </>
            ) : null}
            {session.finishedAt && (
              <span className="text-success">· Done</span>
            )}
          </div>
          <h1 className="text-[1.75rem] font-extrabold mt-2 leading-[1.05] tracking-[-0.035em] text-text">
            {session.name.split(" — ")[1] ?? session.name}
          </h1>
        </div>

      </header>

      {/* Today's shape — one compact strip collapsing cycle + adjust + philosophy.
          Previously three stacked blocks of meta before the first exercise. */}
      {(() => {
        const focus = profile.currentFocus;
        // Phase/week are relative to the SESSION'S date, not today — opening
        // tomorrow's planned workout shouldn't say "Week 5" if tomorrow is
        // the first day of Week 6 (and a deload). Falls back to today for
        // dateless sessions so the live block hero still works.
        const asOf = session.date ? parseDateOnly(session.date) : new Date();
        const livePhase =
          focus?.startedAt && focus.durationWeeks
            ? getBlockPhase(focus.startedAt, focus.durationWeeks, asOf)
            : session.phase;
        const totalWeeks = focus?.durationWeeks ?? 4;
        return (
          <TodayShapeStrip
            phase={livePhase}
            totalWeeks={totalWeeks}
            philosophy={session.philosophy}
            influences={session.influences}
            modifiers={session.modifiers ?? {}}
            defaultEquipment={profile.defaultEquipment}
            onApply={regenerateWithModifiers}
          />
        );
      })()}

      {/* Cardio modality picker — Z2 doesn't care which modality you choose,
          but your body does. Pick run / bike / row / ski-erg and all cardio
          exercises in the session swap to match. */}
      {cat === "cardio" && (
        <CardioModalityPicker
          session={session}
          onPick={(exerciseId) => {
            update((s) => ({
              ...s,
              blocks: s.blocks.map((b) => ({
                ...b,
                prescriptions: b.prescriptions.map((p) =>
                  CARDIO_SWAPPABLE.has(p.exerciseId) ? { ...p, exerciseId } : p
                ),
              })),
            }));
          }}
        />
      )}

      {/* BLOCKS */}
      <div className="space-y-4">
        {(() => {
          // Every exercise already in the workout — swap alternatives filter against this
          const usedInSession = new Set<string>();
          for (const b of session.blocks) {
            for (const p of b.prescriptions) usedInSession.add(p.exerciseId);
          }
          return session.blocks.map((block, bi) => (
            <BlockCard
              key={bi}
              block={block}
              units={profile.units}
              category={cat}
              availableEquipment={resolveEquipmentForUI(session.modifiers, profile.defaultEquipment)}
              usedInSession={usedInSession}
              forceExpanded={printExpandAll}
              onChangeCoreFocus={() => setCorePickerOpen(true)}
              onUpdate={(updated) =>
                update((s) => {
                  const blocks = [...s.blocks];
                  blocks[bi] = updated;
                  return { ...s, blocks };
                })
              }
              onSwap={(pi, newId) => swapExercise(bi, pi, newId)}
              onSkip={(pi) => skipExercise(bi, pi)}
            />
          ));
        })()}
      </div>

      {pickerOpen && (
        <TemplatePicker
          category={cat}
          currentTemplateId={session.modifiers?.templateId}
          onPickRandom={() => {
            setPickerOpen(false);
            regenerateWithModifiers({ ...(session.modifiers ?? {}), templateId: undefined });
          }}
          onPickTemplate={(id) => {
            setPickerOpen(false);
            regenerateWithModifiers({ ...(session.modifiers ?? {}), templateId: id });
          }}
          onClose={() => setPickerOpen(false)}
          switchCategoryHref="/plan"
        />
      )}

      {corePickerOpen && (
        <CoreFocusPicker
          current={profile.coreFocus ?? "protection"}
          onPick={async (focus) => {
            setCorePickerOpen(false);
            // Session-only override — regenerate with the new core focus but
            // do NOT save to profile. Next session picks up the default again.
            regenerateWithModifiers({
              ...(session.modifiers ?? {}),
              coreFocus: focus,
            });
          }}
          onClose={() => setCorePickerOpen(false)}
        />
      )}

      {/* PRIMARY CTA — one button. Done, then rate, or discard. */}
      <div className="pt-4 no-print space-y-3">
        {/* What finishing this session changed about your strength estimates.
            These drive every future weight target, so they get said out loud
            rather than updated behind your back. */}
        {maxUpdates.length > 0 && (
          <div className="rounded-2xl bg-bg-card p-4 space-y-2">
            <div className={EYEBROW}>Strength estimate updated</div>
            {maxUpdates.map((u) => (
              <div
                key={u.lift}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="text-text-muted">{u.label}</span>
                <span className={clsx(STAT, "text-[15px] text-text")}>
                  {u.fromOneRm > 0 && (
                    <span className="text-text-dim font-normal">
                      {u.fromOneRm} →{" "}
                    </span>
                  )}
                  {u.toOneRm} {profile.units}
                </span>
              </div>
            ))}
            <p className="text-[11px] text-text-dim leading-relaxed pt-1">
              Estimated 1RM, from your top set and how hard it felt. Future
              weight targets follow this.
            </p>
          </div>
        )}
        {session.finishedAt && !session.rating ? (
          <>
            {/* Single toggle button — tap to undo. Replaces the old static
                "Marked done" banner + separate undo link. Same visual weight
                as "I did this ✓" so the done/not-done states feel like one
                button in two colors. */}
            <button
              onClick={unfinish}
              className="w-full bg-success/15 border border-success/40 text-success text-center font-semibold py-4 rounded-full hover:bg-success/25 transition-colors"
            >
              ✓ Done — tap to undo
            </button>
            <div>
              <div className="text-xs tracking-normal text-text-dim font-semibold text-center mb-2">
                How did it feel?
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["easy", "normal", "hard"] as SessionRating[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => rateAndGoHome(r)}
                    className="py-4 rounded-xl border border-border bg-bg-card hover:border-accent/60 hover:bg-accent/10 transition-colors text-center"
                  >
                    <div className="text-base font-bold capitalize">{r}</div>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-text-dim text-center mt-2">
                Feeds next week&apos;s intensity — one tap, done.
              </p>
            </div>
          </>
        ) : session.finishedAt ? (
          <>
            {/* Same toggle — now carries the rating in the label. Tap to undo. */}
            <button
              onClick={unfinish}
              className="w-full bg-success/15 border border-success/40 text-success text-center font-semibold py-4 rounded-full text-base hover:bg-success/25 transition-colors"
            >
              ✓ Done · rated {session.rating} — tap to undo
            </button>
            <button
              onClick={() => router.push("/")}
              className="w-full text-text-dim text-xs py-2 tracking-normal font-medium hover:text-text transition-colors"
            >
              Back to home
            </button>
          </>
        ) : (
          <>
            {category === "cardio" && (
              <KmInput
                value={session.actualKm}
                onChange={(v) => {
                  const next = { ...session, actualKm: v };
                  setSession(next);
                  if (session.id !== undefined) db.sessions.put(next);
                }}
              />
            )}
            <button
              onClick={finish}
              className="w-full bg-action text-action-text font-semibold py-4 rounded-full text-base tracking-tight hover:opacity-90 transition-colors"
            >
              I did this ✓
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={regenerate}
                className="text-text-muted text-xs py-2.5 border border-border-strong/40 rounded-full hover:border-text-dim hover:text-text transition-colors tracking-normal font-medium"
              >
                ↻ Regenerate
              </button>
              <button
                onClick={discard}
                className="text-text-dim text-xs py-2.5 border border-transparent hover:text-danger tracking-normal font-medium transition-colors"
              >
                Discard
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Compact meta strip replacing cycle card + philosophy card + full-width
// ModifierPanel. Three signals on one line (phase, influence, equipment+
// intensity summary); tap the middle button to open the full modifier
// sheet when you actually want to change something.
function TodayShapeStrip({
  phase,
  totalWeeks,
  philosophy,
  influences,
  modifiers,
  defaultEquipment,
  onApply,
}: {
  phase?: { weekInCycle: number; label: string; description: string } | null;
  totalWeeks: number;
  philosophy?: string;
  influences?: CoachInfluence[];
  modifiers: WorkoutModifiers;
  defaultEquipment?: EquipmentPreset;
  onApply: (m: WorkoutModifiers) => Promise<void> | void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [phaseOpen, setPhaseOpen] = useState(false);
  return (
    <section className="no-print space-y-3">
      {/* One line, not a card. The phase description is the same sentence
          every session of a phase — worth reading once, not six times a week
          at the top of every workout, which is what a three-line bordered
          card above the first exercise amounted to. It's one tap away. */}
      {phase && (
        <button
          onClick={() => setPhaseOpen((v) => !v)}
          className="w-full text-left"
        >
          <span className={clsx(EYEBROW, "inline-flex items-center gap-1.5")}>
            <span>
              Week {phase.weekInCycle}/{totalWeeks}
            </span>
            <span>·</span>
            <span className="text-accent">{phase.label}</span>
            <span className="text-text-dim">{phaseOpen ? "▴" : "▾"}</span>
          </span>
          {phaseOpen && (
            <p className="text-[12px] text-text-muted leading-relaxed mt-2">
              {phase.description}
            </p>
          )}
        </button>
      )}
      {philosophy && (
        <p className="text-[12px] text-text-dim leading-relaxed italic">
          {influences && influences.length > 0
            ? `${influences.map((c) => INFLUENCE_LABELS[c]).join(" + ")} — `
            : ""}
          {philosophy}
        </p>
      )}
      {/* Single quiet affordance — Time / Equipment / Rehab live inside the
          expander. Most sessions don't need it; the user shouldn't see a
          dropdown on every open. */}
      <button
        onClick={() => setExpanded((x) => !x)}
        className="text-[12px] tracking-normal text-text-dim hover:text-text font-medium transition-colors"
      >
        ⚙ Adjust session {expanded ? "▴" : "▾"}
      </button>
      {expanded && (
        <ModifierPanel
          initial={modifiers}
          defaultEquipment={defaultEquipment}
          onApply={async (m) => {
            await onApply(m);
            setExpanded(false);
          }}
        />
      )}
    </section>
  );
}

// Quick km capture on cardio-session finish. Optional — most prescriptions
// are time-based ("45 min Z2") so we can't infer distance from the plan.
// What the user types here feeds the Profile page's km counter directly.
function KmInput({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");
  return (
    <div className="flex items-center justify-between gap-3 bg-bg-card rounded-xl px-4 py-3">
      <div>
        <div className="text-[10px] tracking-normal text-text-dim font-semibold">
          Distance covered
        </div>
        <div className="text-xs text-text-muted mt-0.5">Optional — feeds your stats.</div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <input
          type="number"
          inputMode="decimal"
          step="0.1"
          min="0"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) && parsed > 0 ? parsed : undefined);
          }}
          placeholder="—"
          className="w-16 h-10 rounded-lg bg-bg-elevated px-2 text-right font-bold tabular-nums"
        />
        <span className="text-sm text-text-dim">km</span>
      </div>
    </div>
  );
}

function resolveEquipmentForUI(
  modifiers: WorkoutModifiers | undefined,
  defaultEq: EquipmentPreset | undefined
): Set<string> {
  if (modifiers?.equipmentAvailable && modifiers.equipmentAvailable.length > 0) {
    return new Set(modifiers.equipmentAvailable);
  }
  const preset = modifiers?.equipmentPreset ?? defaultEq ?? "full_gym";
  return new Set(EQUIPMENT_PRESET_INCLUDES[preset]);
}

function BlockCard({
  block,
  units,
  category,
  availableEquipment,
  usedInSession,
  forceExpanded,
  onChangeCoreFocus,
  onUpdate,
  onSwap,
  onSkip,
}: {
  block: LoggedBlock;
  units: "kg" | "lb";
  category: Category;
  availableEquipment: Set<string>;
  usedInSession: Set<string>;
  forceExpanded: boolean;
  onChangeCoreFocus: () => void;
  onUpdate: (b: LoggedBlock) => void;
  onSwap: (prescIdx: number, newExerciseId: string) => void;
  onSkip: (prescIdx: number) => void;
}) {
  const isWarmup = block.title === "Warmup";
  const isCooldown = block.title === "Cooldown";
  const isCore = block.title === "Core";

  // Collapse warmup/cooldown by default; main + core open. Print force-expands all.
  const [collapsed, setCollapsed] = useState(isWarmup || isCooldown);
  const effectivelyCollapsed = collapsed && !forceExpanded;

  // Block scheme detection (only used for visible grouping label)
  // Compute the scheme header from the actual prescriptions instead of the
  // static template string — block bias / week rotation / phase change the
  // sets and reps and the old "3×12-15" summary drifts out of sync.
  const scheme = computeSchemeHeader(block);
  // Detect from the ORIGINAL template scheme — the rebuilt header above has
  // stripped the "Superset"/"Circuit" qualifier, so running detectBlockMode
  // on it would misclassify a superset-with-rounds as a circuit.
  const mode = detectBlockMode((block as { scheme?: string }).scheme, block.prescriptions.length);
  const isGrouped = mode !== "straight" && block.prescriptions.length > 1;
  // Multiple straight-set exercises in one block → clarify they're sequential,
  // not paired. Showing "DO IN ORDER" removes the ambiguity with supersets.
  // Suppress on warmup/cooldown — those are always sequential by nature and
  // the badge adds noise there.
  const isSequential =
    mode === "straight" &&
    block.prescriptions.length > 1 &&
    !isWarmup &&
    !isCooldown;

  // A split template is one exercise per block, so the block wrapper was pure
  // overhead: a title, a scheme line that repeats the exercise's own sets ×
  // reps, a collapse chevron for a single row, and a sets counter — roughly
  // 200px of chrome around 40px of content, stacked seven times. When there's
  // only one exercise the block header has nothing to say that the exercise
  // row doesn't, so it goes away and the block's role name becomes the
  // eyebrow on the sets counter.
  const isSingle =
    block.prescriptions.length === 1 && !isWarmup && !isCooldown && !isCore;

  if (isSingle) {
    const p = block.prescriptions[0];
    // "Main Compound (Horizontal)" overflows a 10px tracked eyebrow sharing
    // its row with the counter, and the parenthetical is already answered by
    // the exercise name directly underneath it.
    const roleLabel = block.title.replace(/\s*\([^)]*\)\s*$/, "");
    const showAdjuster =
      category !== "cardio" &&
      !isSingleEffortCardio(block) &&
      mode !== "for_time" &&
      mode !== "amrap";
    return (
      <section className="bg-bg-card rounded-2xl px-4 py-3 print-block">
        {showAdjuster ? (
          <BlockRoundsAdjuster
            block={block}
            isGrouped={false}
            titleOverride={roleLabel}
            flush
            onUpdate={onUpdate}
          />
        ) : (
          <div className={clsx(EYEBROW, "truncate")}>{roleLabel}</div>
        )}
        {block.note && (
          <div className="text-xs text-text-muted leading-relaxed mt-2">
            {block.note}
          </div>
        )}
        <div className="mt-1">
          <ExerciseCard
            prescription={p}
            blockMode={mode}
            position={0}
            totalInGroup={1}
            isWarmup={false}
            isCooldown={false}
            isCore={false}
            category={category}
            units={units}
            durationOnly={isCardioShapedBlock(block) && p.prescribedSets === 1}
            forceExpanded={forceExpanded}
            availableEquipment={availableEquipment}
            usedInSession={usedInSession}
            onSwap={(newId) => onSwap(0, newId)}
            onSkip={() => onSkip(0)}
            onUpdate={(nextPresc) =>
              onUpdate({ ...block, prescriptions: [nextPresc] })
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section className="bg-bg-card rounded-2xl overflow-hidden print-block">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="w-full px-4 py-3 flex items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-xs tracking-normal text-text-dim font-bold flex items-center gap-2">
              <span>{block.title}</span>
              {isCore && (
                <span
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChangeCoreFocus();
                  }}
                  className="text-[10px] normal-case tracking-normal text-accent hover:underline no-print"
                >
                  Change
                </span>
              )}
            </div>
            {(scheme || isGrouped || isSequential) && (
              <div className={clsx(
                "text-sm font-semibold mt-1",
                isGrouped ? "text-accent" : "text-text"
              )}>
                {isGrouped && (
                  <span className="text-[10px] tracking-widest font-bold mr-2 bg-accent/15 text-accent px-1.5 py-0.5 rounded">
                    {MODE_LABELS[mode]}
                  </span>
                )}
                {isSequential && (
                  <span className="text-[10px] tracking-widest font-bold mr-2 bg-text-dim/15 text-text-muted px-1.5 py-0.5 rounded">
                    DO IN ORDER
                  </span>
                )}
                {scheme}
              </div>
            )}
          </div>
        </div>
        <svg
          className={clsx("w-5 h-5 text-text-dim transition-transform shrink-0 ml-2 no-print", !effectivelyCollapsed && "rotate-180")}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {!effectivelyCollapsed && (
        <div className="border-t border-border/50">
          {block.note && (
            /benchmark/i.test(block.note) ? (
              <Link
                href="/benchmarks"
                className="mx-4 mt-3 flex items-center justify-between gap-3 border border-accent/40 bg-text/[0.03] rounded-xl px-3.5 py-2.5 text-xs text-text leading-relaxed hover:border-accent transition-colors"
              >
                <span>{block.note}</span>
                <span className="text-[11px] tracking-normal text-accent font-medium shrink-0">
                  Log →
                </span>
              </Link>
            ) : (
              <div className="px-4 pt-3 text-xs text-text-muted leading-relaxed">
                {block.note}
              </div>
            )
          )}

          {/* Actual-rounds adjuster — lets the user record "I did 3 instead of
              4" without digging into set-level logging. Hidden on warmup /
              cooldown, on the cardio category (handled by modality + km input),
              AND on any block that's itself cardio-shaped — an "Easy Bike
              20 min" block inside a Recovery or Stretching session shouldn't
              show "3 rounds done." */}
          {!isWarmup && !isCooldown && category !== "cardio" && block.prescriptions.length > 0 && !isSingleEffortCardio(block) && mode !== "for_time" && mode !== "amrap" && (
            <BlockRoundsAdjuster
              block={block}
              isGrouped={isGrouped}
              onUpdate={onUpdate}
            />
          )}
          {/* For-Time blocks show the time-trial semantics instead of a
              rounds counter. The point isn't how many rounds you did — it's
              the stopwatch. */}
          {/* "Start a stopwatch" used to sit here as accent-coloured text
              that looked like a button and did nothing — the app has no
              timer. Stating the format is honest; implying a control that
              doesn't exist isn't. */}
          {mode === "for_time" && !isWarmup && !isCooldown && (
            <div className="px-4 pt-3">
              <span className={EYEBROW}>One round · for time</span>
            </div>
          )}

          <div className={clsx(
            "px-4 py-4 space-y-3",
            isGrouped && "relative"
          )}>
            {isGrouped && (
              <div
                className="absolute left-2 top-4 bottom-4 w-0.5 bg-accent/40 rounded"
                aria-hidden
              />
            )}

            {block.prescriptions.map((p, pi) => {
              const isLast = pi === block.prescriptions.length - 1;
              // Grouped (circuit/superset/etc.): show the per-transition rest
              // so the user knows whether to go straight into the next move
              // or pause. Sequential (DO IN ORDER) is independent exercises
              // done to completion — no connector needed; each card speaks
              // for itself with its own sets×reps×rest.
              const showConnector =
                !isWarmup && !isCooldown && !isLast && isGrouped;
              const restSec = parseRestSeconds(p.rest);
              const connectorLabel =
                restSec === 0 ? "↓ straight into" : `↓ rest ${p.rest}`;
              return (
                <div key={pi} className={clsx(isGrouped && "pl-0")}>
                  <ExerciseCard
                    prescription={p}
                    blockMode={mode}
                    position={pi}
                    totalInGroup={block.prescriptions.length}
                    isWarmup={isWarmup}
                    isCooldown={isCooldown}
                    isCore={isCore}
                    category={category}
                    units={units}
                    // Hide the per-card rest Stat when a grouped block puts
                    // rest on the between-exercise connector (circuit style).
                    // For DO IN ORDER (sequential) the card's rest IS the
                    // between-sets rest the user needs to see per exercise.
                    hideRestStat={isGrouped}
                    // Only in true grouped blocks (circuit/superset/AMRAP/
                    // EMOM/For Time) is prescribedSets a shared round count.
                    // In DO IN ORDER sequential blocks it's a real per-
                    // exercise set count — keep "N × reps" visible there.
                    hideSetsCount={isGrouped}
                    // Cardio-shaped single-set duration blocks ("Easy Bike
                    // 1 × 20 min Z2") should read as "20 min Z2 · duration"
                    // instead of the strength-coded "SETS × REPS".
                    durationOnly={isCardioShapedBlock(block) && p.prescribedSets === 1}
                    forceExpanded={forceExpanded}
                    availableEquipment={availableEquipment}
                    usedInSession={usedInSession}
                    onSwap={(newId) => onSwap(pi, newId)}
                    onSkip={() => onSkip(pi)}
                    onUpdate={(nextPresc) => {
                      const next = { ...block, prescriptions: [...block.prescriptions] };
                      next.prescriptions[pi] = nextPresc;
                      onUpdate(next);
                    }}
                  />
                  {showConnector && (
                    <div className={clsx(
                      "mt-2 mb-1 text-[10px] tracking-normal font-semibold",
                      restSec === 0 ? "text-text-dim" : "text-accent",
                      isGrouped && "pl-5"
                    )}>
                      {connectorLabel}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

// Inline adjuster that lets the user record how many rounds/sets they
// actually did on this block. Writes back to prescribedSets on every
// prescription in sync so History reflects reality, not the plan.
// IDs of cardio exercises that are interchangeable modalities — swap one for
// another on a Z2/long-run day and nothing else needs to change. Run / Bike /
// Row / Ski-erg cover 95% of the Z2 toolbox.
const CARDIO_SWAPPABLE = new Set<string>([
  "run", "easy_bike", "bike_erg", "easy_row", "row_500", "ski_erg",
]);
const CARDIO_OPTIONS: { id: string; label: string }[] = [
  { id: "run",       label: "Run" },
  { id: "easy_bike", label: "Bike" },
  { id: "easy_row",  label: "Row" },
  { id: "ski_erg",   label: "Ski-erg" },
];

function CardioModalityPicker({
  session,
  onPick,
}: {
  session: Session;
  onPick: (exerciseId: string) => void;
}) {
  // Current modality = the first swappable exercise found in the session.
  let current = "run";
  outer: for (const b of session.blocks) {
    for (const p of b.prescriptions) {
      if (CARDIO_SWAPPABLE.has(p.exerciseId)) {
        current = p.exerciseId === "row_500" ? "easy_row"
                : p.exerciseId === "bike_erg" ? "easy_bike"
                : p.exerciseId;
        break outer;
      }
    }
  }
  return (
    <div className="no-print bg-bg-card rounded-xl p-3 space-y-2">
      <div className="text-[10px] tracking-normal text-text-dim font-semibold">
        Modality
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {CARDIO_OPTIONS.map((opt) => {
          const active = opt.id === current;
          return (
            <button
              key={opt.id}
              onClick={() => onPick(opt.id)}
              className={clsx(
                "h-10 rounded-full border text-xs font-medium transition-colors",
                active
                  ? "bg-text/5 border-accent/60 text-text"
                  : "bg-transparent border-border-strong/40 text-text-muted hover:border-text-dim"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Autoreg helper: picks the next working-weight from the last RPE value.
// Menno/Autoregulation logic — if the last top set was 6–7, you had reserve,
// bump up. 8 is the target; hold the load. 9–10 was a grinder; back off.
function autoregNudge(prevWeight: number | undefined, prevRpe: number | undefined, step: number): {
  advice: string;
  suggestion?: number;
} {
  if (!prevWeight || !prevRpe) return { advice: "" };
  if (prevRpe <= 7) {
    return { advice: `Last was RPE ${prevRpe} — try +${step}`, suggestion: prevWeight + step };
  }
  if (prevRpe === 8) {
    return { advice: `Last was RPE 8 — hold the load`, suggestion: prevWeight };
  }
  return { advice: `Last was RPE ${prevRpe} — back off ~${step}`, suggestion: Math.max(0, prevWeight - step) };
}

// Inline autoregulation for compound lifts. Shows previous top set + RPE,
// gives a weight suggestion, lets the user record today's number. Saves back
// to the LoggedPrescription's actualRpe / actualTopSetWeight. Loads the last
// finished session that contains the same exerciseId — one fetch per card.
function TopSetAutoreg({
  prescription,
  units,
  onUpdate,
}: {
  prescription: LoggedPrescription;
  units: "kg" | "lb";
  onUpdate: (next: LoggedPrescription) => void;
}) {
  const [prev, setPrev] = useState<{ weight?: number; rpe?: number; date: string } | null>(null);
  const [weight, setWeight] = useState<string>(
    prescription.actualTopSetWeight !== undefined ? String(prescription.actualTopSetWeight) : ""
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await db.sessions.toArray();
      // Newest finished session that holds the same exerciseId with an
      // actual rating or weight written down. Keeps the nudge current.
      const candidates = all
        .filter((s) => s.finishedAt)
        .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
      for (const s of candidates) {
        for (const b of s.blocks ?? []) {
          for (const p of b.prescriptions ?? []) {
            if (p.exerciseId !== prescription.exerciseId) continue;
            if (p.actualTopSetWeight === undefined && p.actualRpe === undefined) continue;
            if (cancelled) return;
            setPrev({ weight: p.actualTopSetWeight, rpe: p.actualRpe, date: s.date });
            return;
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [prescription.exerciseId]);

  // A Hyrox station is judged against the race standard, not against a 1RM,
  // and it climbs in station-sized jumps — a sled creeping up 2.5 kg a week
  // would need a year to reach race load.
  const station = HYROX_STATIONS[prescription.exerciseId];
  const stationHint = station
    ? stationLoadHint(prescription.exerciseId, prev?.weight, prev?.rpe, units)
    : null;
  const step = units === "kg" ? 2.5 : 5;
  const nudge = stationHint
    ? { advice: stationHint.advice, suggestion: stationHint.target }
    : autoregNudge(prev?.weight, prev?.rpe, step);
  const saveWeight = (raw: string) => {
    setWeight(raw);
    const num = raw === "" ? undefined : Number(raw);
    onUpdate({ ...prescription, actualTopSetWeight: Number.isFinite(num) ? num : undefined });
  };
  const pickRpe = (rpe: number) => {
    const nextRpe = prescription.actualRpe === rpe ? undefined : rpe;
    onUpdate({ ...prescription, actualRpe: nextRpe });
  };

  return (
    <div className="mt-2 mb-2 p-3 bg-bg rounded-lg border border-border/60 space-y-2 no-print">
      <div className="flex items-center justify-between gap-2">
        <div className={EYEBROW}>
          {station ? "Load used" : "Top set — autoreg"}
        </div>
        {prev ? (
          <div className="text-[10px] text-text-dim">
            Last: {prev.weight ? `${prev.weight}${units}` : "—"}
            {prev.rpe ? ` · RPE ${prev.rpe}` : ""}
          </div>
        ) : (
          <div className="text-[10px] text-text-dim">First time logging</div>
        )}
      </div>

      {nudge.advice && (
        <div className="text-[11px] text-accent">
          {nudge.advice}
          {/* The station hint already names its target inside the advice;
              appending it again would read "go to 52kg → try 52kg". */}
          {!stationHint && nudge.suggestion !== undefined && ` → try ${nudge.suggestion}${units}`}
        </div>
      )}

      {/* Where this load sits against the race. The whole point: "70lb" means
          nothing on its own, "21% of race load" is a decision. */}
      {stationHint && (
        <div className="text-[11px] text-text-dim">{stationHint.context}</div>
      )}
      {station?.hardPart && (
        <div className="text-[11px] text-text-muted leading-relaxed">
          {station.hardPart}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          value={weight}
          onChange={(e) => saveWeight(e.target.value)}
          placeholder={nudge.suggestion !== undefined ? String(nudge.suggestion) : units}
          className="flex-1 h-10 px-3 bg-bg-card border border-border rounded-lg text-center tabular-nums focus:outline-none focus:border-accent"
        />
        <span className="text-xs text-text-muted">{units}</span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {[6, 7, 8, 9, 10].map((r) => {
          const active = prescription.actualRpe === r;
          return (
            <button
              key={r}
              onClick={() => pickRpe(r)}
              className={clsx(
                "h-9 rounded-full border text-xs font-medium transition-colors",
                active
                  ? "bg-text/5 border-accent/60 text-text"
                  : "bg-transparent border-border-strong/40 text-text-muted hover:border-text-dim"
              )}
            >
              RPE {r}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Per-block stopwatch split for hyrox sim sessions. Each block owns its own
// timer: tap Start to anchor, Done to stamp its split. Cumulative total
// across prior recorded blocks is shown alongside. Letting athletes see
// station splits turns a 25-min sim into a measurable thing — pace-feedback
// is the point.
function BlockRoundsAdjuster({
  block,
  isGrouped,
  // A single-exercise block has no separate header, so the adjuster carries
  // the block's role name ("Main Compound") on its left instead of the
  // generic "Sets done", and sits flush rather than inset.
  titleOverride,
  flush,
  onUpdate,
}: {
  block: LoggedBlock;
  isGrouped: boolean;
  titleOverride?: string;
  flush?: boolean;
  onUpdate: (b: LoggedBlock) => void;
}) {
  // All prescriptions in a block usually share the same set count. Pick the
  // first as the display source; the adjust delta applies to all of them.
  const current = block.prescriptions[0]?.prescribedSets ?? 1;
  const label = titleOverride ?? (isGrouped ? "Rounds done" : "Sets done");
  const bump = (delta: number) => {
    const next = Math.max(1, Math.min(10, current + delta));
    if (next === current) return;
    const nextPrescriptions = block.prescriptions.map((p) => ({
      ...p,
      prescribedSets: Math.max(1, p.prescribedSets + delta),
    }));
    onUpdate({ ...block, prescriptions: nextPrescriptions });
  };
  return (
    <div
      className={clsx(
        "flex items-center justify-between gap-3 no-print",
        flush ? "" : "px-4 pt-3"
      )}
    >
      <div className={clsx(EYEBROW, "truncate")}>{label}</div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => bump(-1)}
          disabled={current <= 1}
          className="w-8 h-8 rounded-lg border border-border text-text-muted hover:border-accent/40 disabled:opacity-30 disabled:hover:border-border font-semibold"
          aria-label="Decrease"
        >
          −
        </button>
        <div className="min-w-[2rem] text-center text-sm font-bold tabular-nums">
          {current}
        </div>
        <button
          onClick={() => bump(1)}
          disabled={current >= 10}
          className="w-8 h-8 rounded-lg border border-border text-text-muted hover:border-accent/40 disabled:opacity-30 disabled:hover:border-border font-semibold"
          aria-label="Increase"
        >
          +
        </button>
      </div>
    </div>
  );
}

function ExerciseCard({
  prescription,
  blockMode,
  position,
  totalInGroup,
  isWarmup,
  isCooldown,
  category,
  units,
  hideRestStat,
  hideSetsCount,
  durationOnly,
  forceExpanded,
  availableEquipment,
  usedInSession,
  onSwap,
  onSkip,
  onUpdate,
}: {
  prescription: LoggedPrescription;
  blockMode: BlockMode;
  position: number;
  totalInGroup: number;
  isWarmup: boolean;
  isCooldown: boolean;
  isCore: boolean;
  category: Category;
  units: "kg" | "lb";
  // When true, suppress the per-exercise "rest" Stat — a grouped block
  // shows the rest on the between-exercise connector and in the block
  // header, so duplicating it on the card is noise.
  hideRestStat?: boolean;
  // When true, the prescription's "sets" value is a round count shared
  // across the whole block, not a per-exercise set count. Show reps only.
  hideSetsCount?: boolean;
  // When true, the card is a cardio-duration single-set block ("Easy Bike
  // 20 min Z2"). The big stat is just the reps with a DURATION label —
  // no "1 ×" prefix, no sets×reps microcopy.
  durationOnly?: boolean;
  // Print force-expands every exercise — a printed sheet has no taps.
  forceExpanded?: boolean;
  availableEquipment: Set<string>;
  usedInSession: Set<string>;
  onSwap: (newExerciseId: string) => void;
  onSkip: () => void;
  onUpdate: (next: LoggedPrescription) => void;
}) {
  // Collapsed by default. A session is a reference sheet you scan first and
  // drill into second — but every exercise rendered its full detail at once
  // (big stat row, autoreg panel, notes, cues, how-to, swap buttons), so a
  // seven-exercise push day was roughly 3000px of scroll and you could never
  // see what the session actually was. Collapsed, the whole thing fits on
  // one screen; the detail is one tap away and nothing was removed.
  const [open, setOpen] = useState(false);
  const expanded = open || forceExpanded;
  const [showSwaps, setShowSwaps] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showBenchmarkLog, setShowBenchmarkLog] = useState(false);
  const [benchmarkValue, setBenchmarkValue] = useState("");
  const [benchmarkSaved, setBenchmarkSaved] = useState(false);

  const exercise = getExercise(prescription.exerciseId);
  // Test-category exercises may map to a benchmark for inline logging
  const benchmarkType =
    category === "test" ? EXERCISE_TO_BENCHMARK[prescription.exerciseId] : undefined;

  const saveBenchmark = async () => {
    if (!benchmarkType) return;
    const num = parseFloat(benchmarkValue);
    if (!Number.isFinite(num) || num <= 0) return;
    const today = format(new Date(), "yyyy-MM-dd");
    await db.benchmarks.add({ date: today, type: benchmarkType, value: num });
    setBenchmarkSaved(true);
    setShowBenchmarkLog(false);
    setBenchmarkValue("");
    setTimeout(() => setBenchmarkSaved(false), 3000);
  };

  const swapIds = findSwapAlternatives(
    prescription.exerciseId,
    availableEquipment as Set<never>,
    4,
    usedInSession,
    category
  );

  // Position labels. Supersets: A1, A2. Circuits/AMRAP/etc.: 1., 2.
  // Also label straight sets when there are multiple exercises in one block —
  // otherwise two exercise cards back-to-back look like a superset but aren't.
  // "1." / "2." makes it obvious these are sequential, not paired.
  const isGrouped = blockMode !== "straight" && totalInGroup > 1;
  const isSequential = blockMode === "straight" && totalInGroup > 1;
  const letter = isGrouped && blockMode === "superset"
    ? `A${position + 1}`
    : isGrouped || isSequential
    ? `${position + 1}.`
    : null;

  // What the collapsed row shows on the right — the thing you actually came
  // to read. The three Stat blocks at text-2xl were the single biggest space
  // consumer on the page; condensed here to one line of prescription plus a
  // quiet line of RPE/rest underneath.
  const prescriptionText =
    durationOnly || hideSetsCount
      ? String(prescription.prescribedReps)
      : `${prescription.prescribedSets} × ${prescription.prescribedReps}`;
  const metaBits = [
    prescription.rpe !== undefined ? `RPE ${prescription.rpe}` : null,
    prescription.rest && !hideRestStat && !isZeroRest(prescription.rest)
      ? `rest ${prescription.rest}`
      : null,
    durationOnly ? "duration" : hideSetsCount ? "per round" : null,
  ].filter(Boolean);

  return (
    <div className={clsx(isGrouped && "pl-5")}>
      {/* Collapsed row — name, prescription, and the load nudge if there is
          one. Everything else waits behind the tap. */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left flex items-start gap-3 py-1.5"
        aria-expanded={expanded}
      >
        {letter && (
          <span className="text-accent font-bold text-sm tabular-nums shrink-0 pt-0.5">
            {letter}
          </span>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[15px] font-bold leading-snug text-text truncate">
              {exercise.name}
            </span>
            <span className={clsx(STAT, "text-[15px] text-text shrink-0")}>
              {prescriptionText}
            </span>
          </div>
          {metaBits.length > 0 && (
            <div className={clsx(EYEBROW, "mt-1.5")}>{metaBits.join(" · ")}</div>
          )}
          {/* The load nudge stays visible collapsed — "last time 60kg @ 7,
              try 62.5" is the most actionable line on the card, and hiding
              it behind a tap would mean nobody sees it. */}
          {prescription.loadHint && (
            <div className="text-xs text-accent font-medium mt-1.5">
              {prescription.loadHint}
            </div>
          )}
        </div>
        <svg
          className={clsx(
            "w-4 h-4 text-text-dim shrink-0 mt-1 transition-transform no-print",
            expanded && "rotate-180"
          )}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="pb-1">
          {/* Top-set autoregulation: only on the tracked compound lifts, only
              outside warmup/cooldown. Lets the user log today's top set. */}
          {/* Loaded Hyrox stations get the same recorder as the tracked lifts.
              Without it there was nowhere to put "I pushed the sled with
              70lb", so the app could never tell you whether that was a fifth
              of race load or most of it. */}
          {!isWarmup &&
            !isCooldown &&
            (TRACKED_LIFT_IDS.has(prescription.exerciseId) ||
              isLoadedStation(prescription.exerciseId)) && (
            <TopSetAutoreg
              prescription={prescription}
              units={units}
              onUpdate={onUpdate}
            />
          )}

          {/* Prescription notes */}
          {prescription.prescriptionNotes && (
            <div className="text-xs text-text-muted italic mb-1.5">
              {prescription.prescriptionNotes}
            </div>
          )}

          {/* Form cues */}
          {exercise.cues && exercise.cues.length > 0 && (
            <div className="text-xs text-text-dim leading-snug">
              {exercise.cues.join(" · ")}
            </div>
          )}

          {/* How-to expandable for complex movements */}
          {exercise.howTo && (
            <div className="mt-2">
              <button
                onClick={() => setShowHowTo((s) => !s)}
                className="text-[11px] text-accent hover:underline"
              >
                {showHowTo ? "Hide" : "How to →"}
              </button>
              {showHowTo && (
                <p className="text-xs text-text-muted leading-relaxed mt-2 bg-bg-elevated rounded-xl p-3">
                  {exercise.howTo}
                </p>
              )}
            </div>
          )}

          {/* Swap / skip moved out of the title row — they were competing for
              width with the exercise name on a 375px screen. */}
          {!isWarmup && !isCooldown && (
            <div className="flex items-center gap-2 mt-3 no-print">
              {swapIds.length > 0 && (
                <button
                  onClick={() => setShowSwaps((s) => !s)}
                  className="text-[11px] text-text-muted hover:text-text px-3 py-1.5 rounded-full border border-border-strong transition-colors"
                >
                  ⇄ Swap
                </button>
              )}
              <button
                onClick={() => {
                  if (confirm(`Skip ${getExercise(prescription.exerciseId).name} today?`)) {
                    onSkip();
                  }
                }}
                className="text-[11px] text-text-muted hover:text-text px-3 py-1.5 rounded-full border border-border-strong transition-colors"
              >
                Not today
              </button>
            </div>
          )}

      {/* Inline benchmark log — only for Test-category exercises with a mapping */}
      {benchmarkType && (
        <div className="mt-3 no-print">
          {benchmarkSaved ? (
            <div className="text-xs text-success bg-success/10 border border-success/30 rounded-lg px-3 py-2">
              ✓ Saved to Benchmarks
            </div>
          ) : !showBenchmarkLog ? (
            <button
              onClick={() => setShowBenchmarkLog(true)}
              className="text-[11px] text-accent border border-accent/40 rounded-lg px-3 py-1.5 hover:bg-accent/10"
            >
              Log result →
            </button>
          ) : (
            <div className="p-3 bg-bg-card rounded-lg space-y-2">
              <div className="text-[10px] tracking-normal text-text-dim font-semibold">
                Log to Benchmarks · {BENCHMARK_META[benchmarkType].label}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  autoFocus
                  value={benchmarkValue}
                  onChange={(e) => setBenchmarkValue(e.target.value)}
                  placeholder="Value"
                  className="flex-1 h-10 px-3 bg-transparent border border-border-strong/40 rounded-full text-center tabular-nums text-sm focus:outline-none focus:border-accent/60 placeholder:text-text-dim"
                />
                <span className="text-[11px] tracking-normal text-text-dim font-medium">
                  {BENCHMARK_META[benchmarkType].unit}
                </span>
                <button
                  onClick={saveBenchmark}
                  disabled={!benchmarkValue}
                  className="h-10 px-5 rounded-full bg-action text-action-text font-semibold text-sm disabled:bg-transparent disabled:border disabled:border-border-strong/40 disabled:text-text-dim hover:opacity-90 transition-colors"
                >
                  Save
                </button>
                <button
                  onClick={() => {
                    setShowBenchmarkLog(false);
                    setBenchmarkValue("");
                  }}
                  className="h-10 px-3 rounded-lg text-text-dim text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

          {/* Swap UI */}
          {showSwaps && (
            <div className="mt-3 p-3 bg-bg-elevated rounded-xl space-y-1 no-print">
              <div className={EYEBROW}>
                Alternatives — same pattern, your equipment
              </div>
              {swapIds.map((id) => {
                const ex = EXERCISES.find((e) => e.id === id);
                if (!ex) return null;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      onSwap(id);
                      setShowSwaps(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg-card text-sm flex items-center justify-between transition-colors"
                  >
                    <span>{ex.name}</span>
                    <span className="text-[10px] text-text-dim">{ex.equipment[0]}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CoreFocusPicker({
  current,
  onPick,
  onClose,
}: {
  current: CoreFocus;
  onPick: (focus: CoreFocus) => void;
  onClose: () => void;
}) {
  useBodyScrollLock(true);
  const options: CoreFocus[] = ["off", "protection", "aesthetic", "both"];
  return (
    <div
      className={MODAL_BACKDROP}
      onClick={onClose}
    >
      <div
        className={MODAL_PANEL}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="text-[11px] tracking-normal text-text-dim font-medium">
              Today
            </div>
            <h3 className="text-xl font-bold tracking-[-0.025em] text-text mt-1.5">Core focus</h3>
          </div>
          <button onClick={onClose} className="text-text-dim text-2xl leading-none hover:text-text" aria-label="Close">×</button>
        </div>
        <p className="text-sm text-text-muted mb-4">
          Auto-injects a Core block at the end of every workout (Stretching / Recovery / Cardio excluded).
        </p>
        <div className="space-y-1.5">
          {options.map((c) => (
            <button
              key={c}
              onClick={() => onPick(c)}
              className={clsx(
                "w-full text-left p-3 rounded-xl border transition-colors",
                c === current
                  ? "bg-accent/10 border-accent/40"
                  : "bg-bg-card border-border hover:border-accent/40"
              )}
            >
              <div className="font-medium">{CORE_FOCUS_LABELS[c]}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function workoutToSession(w: Workout): Session {
  return {
    workoutId: w.id,
    category: w.category,
    name: w.name,
    date: w.date,
    createdAt: Date.now(),
    philosophy: w.philosophy,
    influences: w.influences,
    modifiers: w.modifiers,
    phase: w.phase,
    estimatedDurationMin: w.estimatedDurationMin,
    blocks: w.blocks.map((b) => ({
      title: b.title,
      scheme: b.scheme,
      note: b.note,
      prescriptions: b.prescriptions.map<LoggedPrescription>((p) => ({
        exerciseId: p.exerciseId,
        prescribedSets: p.sets,
        prescribedReps: p.reps,
        rpe: p.rpe,
        rest: p.rest,
        loadHint: p.loadHint,
        prescriptionNotes: p.notes,
        sets: emptySets(p.sets),
      })),
    })),
  };
}

function emptySets(n: number): LoggedSet[] {
  return Array.from({ length: n }, () => ({ completed: false }));
}
