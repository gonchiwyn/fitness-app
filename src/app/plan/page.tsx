"use client";

import { EYEBROW, MODAL_BACKDROP, MODAL_PANEL, STAT } from "@/lib/ui";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { addDays, differenceInCalendarDays, differenceInCalendarWeeks, format, startOfWeek } from "date-fns";
import DayPreviewModal from "@/components/DayPreviewModal";
import QuickLogModal from "@/components/QuickLogModal";
import {
  archiveCurrentFocus,
  clearWeekOverridesFrom,
  db,
  getProfile,
  getWeekDaysFor,
  getWeeklyPlan,
  pauseFocusBlock,
  resumeFocusBlock,
  saveProfile,
  saveWeeklyPlan,
  saveWeekOverride,
} from "@/lib/db";
import { templatesFor } from "@/lib/data/templates";
import { BLOCK_PRESETS, PRESET_GROUPS, presetByFocusName, visiblePresets, type BlockPreset } from "@/lib/data/presets";
import { categoryColor } from "@/lib/categoryTheme";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import {
  CATEGORIES,
  CATEGORY_BLURBS,
  CATEGORY_LABELS,
  DAY_LABELS_LONG,
  dateToPlanIndex,
  blockWeekNumber,
  effectiveFocusToday,
  isBlockComplete,
  parseDateOnly,
  phaseLabelForWeek,
  suggestedBlockStart,
  type BlockStartWhen,
  type Category,
  type PlannedDay,
  type Profile,
  type Session,
  type WeeklyPlan,
} from "@/lib/types";

// Parse a yyyy-MM-dd as the user's local midnight (not UTC). Keeps weekday
// math honest regardless of timezone offset.
function parseLocalDate(s: string): Date {
  return new Date(s + "T00:00:00");
}

// Days a user can actually train. Used to render the frequency chips and
// to map a chosen frequency to a weekday distribution (Mon=0 ... Sun=6).
const FREQUENCY_OPTIONS = [3, 4, 5, 6] as const;

// Weekday slots per frequency. First training session lands on Mon; others
// spread so training days aren't bunched back-to-back when possible.
const WEEKDAY_SLOTS: Record<number, number[]> = {
  3: [0, 2, 4],              // M W F
  4: [0, 1, 3, 4],           // M T Th F
  5: [0, 1, 2, 3, 4],        // M T W Th F
  6: [0, 1, 2, 3, 4, 5],     // M T W Th F Sa
};

// Transform a preset's priority-ordered day list (e.g. [Push, Pull, Legs, Cardio, Hyp, Cardio])
// into a 7-slot weekly plan (Mon-Sun) using only the top `frequency` sessions.
// Priority = position in the preset.days array (index 0 is most important).
function patternForFrequency(presetDays: PlannedDay[], frequency: number): PlannedDay[] {
  const sessions = presetDays.filter((d): d is NonNullable<PlannedDay> => d !== null);
  const take = Math.min(frequency, sessions.length);
  const chosen = sessions.slice(0, take);
  const slots = WEEKDAY_SLOTS[frequency] ?? WEEKDAY_SLOTS[5];
  const week: PlannedDay[] = [null, null, null, null, null, null, null];
  slots.slice(0, chosen.length).forEach((weekdayIdx, i) => {
    week[weekdayIdx] = chosen[i];
  });
  return week;
}

// Default export wraps the real page in a Suspense boundary because
// PlanPageInner reads `?pick=1` via useSearchParams. Next 16 prerenders
// this route to static HTML; useSearchParams needs a Suspense parent so
// only the part depending on the URL is CSR-rendered.
export default function PlanPage() {
  return (
    <Suspense>
      <PlanPageInner />
    </Suspense>
  );
}

function PlanPageInner() {
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const searchParams = useSearchParams();
  const [editingDay, setEditingDay] = useState<number | null>(null);
  // ?pick=1 → auto-open the block picker modal (end-of-onboarding CTA).
  // ?target=<focusName> → also pre-expand that preset so the user lands on
  // the one they tapped (from /plans/[slug] "Make this my block" or from a
  // block-complete recommendation card).
  const targetFocus = searchParams.get("target");
  const [showPresets, setShowPresets] = useState(
    searchParams.get("pick") === "1" || !!targetFocus
  );
  // Preset tapped once → show preview (expand); tapped again → apply.
  const [previewingPreset, setPreviewingPreset] = useState<string | null>(targetFocus);
  // Frequency selected inside the preview panel. Null until the user taps a chip
  // (or the preview panel is opened — we default to the preset's recommendation).
  // If we're deep-linking to a target preset, pre-fill with its default frequency
  // so the user lands with everything ready to tap "Start".
  const initialTargetFreq = targetFocus
    ? BLOCK_PRESETS.find((p) => p.focusName === targetFocus)?.defaultFrequency ?? null
    : null;
  const [selectedFrequency, setSelectedFrequency] = useState<number | null>(initialTargetFreq);
  // null means "use the suggested start" — see suggestedBlockStart. Only set
  // once the user taps one of the two options.
  const [selectedStart, setSelectedStart] = useState<BlockStartWhen | null>(null);
  const todayIdx = dateToPlanIndex(new Date());
  // Monday of this week — used to compute a real date for each plan day
  // so DayPreviewModal can show the next upcoming occurrence of e.g. "Mon".
  const thisMonday = startOfWeek(new Date(), { weekStartsOn: 1 });

  // Weekly completion signal — shown at the top of "This week" so the user
  // knows where they stand without flipping back to Home.
  const weekStartStr = format(thisMonday, "yyyy-MM-dd");
  const weekEndStr = format(addDays(thisMonday, 7), "yyyy-MM-dd");
  const doneThisWeek = useLiveQuery(async () => {
    const all = await db.sessions.where("date").between(weekStartStr, weekEndStr, true, false).toArray();
    return all.filter((s) => s.finishedAt).length;
  }, [weekStartStr, weekEndStr], 0);
  // This week's resolved days (override if one exists, else base). Read
  // separately from `plan`, which follows the This-week / Base view toggle —
  // the block-complete check must not change answer because the user flipped
  // to the base-pattern view.
  const thisWeekDays = useLiveQuery(
    async () => await getWeekDaysFor(weekStartStr),
    [weekStartStr],
    null
  );
  // Which day slots of THIS week have a finished session (Mon = 0). Feeds the
  // block-complete check, which has to know whether the final week's last
  // session is actually logged — not just whether the calendar rolled over.
  const finishedDayIdx = useLiveQuery(
    async () => {
      const all = await db.sessions.where("date").between(weekStartStr, weekEndStr, true, false).toArray();
      const idx = new Set<number>();
      for (const s of all) {
        if (s.finishedAt) idx.add((parseLocalDate(s.date).getDay() + 6) % 7);
      }
      return idx;
    },
    [weekStartStr, weekEndStr],
    new Set<number>()
  );

  const router = useRouter();
  const [viewMode, setViewMode] = useState<"this-week" | "base">("this-week");
  // Week offset relative to today's week: 0 = this week, +N = future, -N = past.
  // Bounds are computed from the current focus block (if any) — can't scan
  // past the block's start date or past its end date. Without a block, we
  // allow a generous ±8 for free-form planning.
  const [viewedWeekOffset, setViewedWeekOffset] = useState(0);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
  const [logDate, setLogDate] = useState<string | null>(null);
  const viewedMonday = addDays(thisMonday, viewedWeekOffset * 7);
  const viewedWeekStart = format(viewedMonday, "yyyy-MM-dd");
  const viewedWeekEnd = format(addDays(viewedMonday, 7), "yyyy-MM-dd");
  const viewedDays = useLiveQuery(
    async () => (viewedWeekOffset === 0 ? null : await getWeekDaysFor(viewedWeekStart)),
    [viewedWeekStart, viewedWeekOffset],
    null
  );
  // Sessions logged in the viewed week — used to route a past-day tap to its
  // recap page instead of the (useless-in-the-past) day-picker.
  const viewedSessions = useLiveQuery(
    async () => {
      const all = await db.sessions.where("date").between(viewedWeekStart, viewedWeekEnd, true, false).toArray();
      return all.filter((s) => s.startedAt || s.finishedAt);
    },
    [viewedWeekStart, viewedWeekEnd],
    [] as Session[]
  );
  const sessionByDayIdx = useMemo(() => {
    const m = new Map<number, Session>();
    for (const s of viewedSessions) {
      const d = parseLocalDate(s.date);
      const dayIdx = (d.getDay() + 6) % 7; // Mon = 0 ... Sun = 6
      // Prefer finished sessions over drafts.
      const existing = m.get(dayIdx);
      if (!existing || (s.finishedAt && !existing.finishedAt)) m.set(dayIdx, s);
    }
    return m;
  }, [viewedSessions]);

  const loadPlan = async () => {
    const base = await getWeeklyPlan();
    const weekStart = format(
      startOfWeek(new Date(), { weekStartsOn: 1 }),
      "yyyy-MM-dd"
    );
    const override = await db.weekOverrides
      .where("weekStartDate")
      .equals(weekStart)
      .first();
    if (viewMode === "this-week" && override) {
      setPlan({ ...base, days: override.days });
    } else {
      setPlan(base);
    }
  };

  useEffect(() => {
    loadPlan();
    getProfile().then(setProfile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  if (!plan) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 text-text-muted text-center">
        Loading…
      </div>
    );
  }

  const setDay = async (
    dayIdx: number,
    day: PlannedDay,
    scope: "this-week" | "every-week"
  ) => {
    const nextDays = [...plan.days];
    nextDays[dayIdx] = day;
    if (scope === "every-week") {
      const next: WeeklyPlan = { ...plan, days: nextDays };
      setPlan(next);
      await saveWeeklyPlan(next);
    } else {
      // "Just this week" — save as an override for the current week only.
      const weekStart = format(
        startOfWeek(new Date(), { weekStartsOn: 1 }),
        "yyyy-MM-dd"
      );
      await saveWeekOverride(weekStart, nextDays);
      // Reflect the override immediately in the current view.
      setPlan({ ...plan, days: nextDays });
      setViewMode("this-week");
    }
    setEditingDay(null);
  };

  const reset = async () => {
    if (!confirm("Reset the weekly plan to defaults?")) return;
    // Delete the record so getWeeklyPlan() re-seeds from the personal default
    await db.weeklyPlan.clear();
    const fresh = await getWeeklyPlan();
    setPlan(fresh);
  };

  // Presets are defined in src/lib/data/presets.ts so the Plans library at
  // /plans and this picker share the same source of truth. Owner-authored
  // "personal" blocks are hidden by default; pass ?personal=1 on the URL to
  // reveal them in the picker (same contract as /plans?personal=1).
  const includePersonal = searchParams.get("personal") === "1";
  const presets: BlockPreset[] = visiblePresets({ includePersonal });

  const applyPreset = async (
    preset: (typeof presets)[number],
    frequency: number,
    startWhen: BlockStartWhen
  ) => {
    // Week 1 is anchored to a Monday either way — the block's whole phase
    // wave is week-based. What `startWhen` picks is WHICH Monday: the one
    // behind us (train the rest of this week as week 1) or the one ahead.
    const anchorMonday = startWhen === "today" ? thisMonday : addDays(thisMonday, 7);
    const anchorStr = format(anchorMonday, "yyyy-MM-dd");
    const startLabel =
      startWhen === "today" ? "today" : `Monday ${format(anchorMonday, "MMM d")}`;
    if (
      !confirm(
        `Start "${preset.name}" (${frequency} days/week) ${startLabel}? Replaces your current weekly plan.`
      )
    )
      return;
    // Archive the outgoing block (if any) so it badges on the Profile page
    // before we overwrite with the new one.
    await archiveCurrentFocus();
    // Wipe the outgoing block's week overrides from the new block's first
    // week forward, so a shorter new block can't run out and drop the user
    // back into leftover weeks of the program they just left. Starting next
    // Monday leaves THIS week alone on purpose — it belongs to the block
    // that's ending, and it's the record of what was actually planned.
    await clearWeekOverridesFrom(anchorStr);
    const next: WeeklyPlan = { id: "me", days: patternForFrequency(preset.days, frequency) };
    setPlan(next);
    await saveWeeklyPlan(next);
    const focus = {
      name: preset.focusName,
      startedAt:
        startWhen === "today" ? format(new Date(), "yyyy-MM-dd") : anchorStr,
      durationWeeks: preset.durationWeeks,
    };
    await saveProfile({ currentFocus: focus });
    setProfile((p) => (p ? { ...p, currentFocus: focus } : p));

    // Per-week pattern overrides, if the preset defines any. Written from
    // preset.weekPatterns so the SAME source can regenerate a week later —
    // see rebuildThisWeek. Week 1 lands on anchorMonday, so starting "today"
    // mid-week still puts you on week 1's pattern for the days that remain.
    // Only when the user took the full schedule. weekPatterns are fixed
    // 7-slot weeks, so writing them after someone picked 3 days/week handed
    // them a 6-day week anyway — the frequency chip was a lie. Below the
    // preset's own frequency they get the scaled base pattern instead, and
    // lose the curated week-to-week progression. That's the honest trade.
    if (preset.weekPatterns && frequency >= preset.defaultFrequency) {
      for (const [wk, days] of Object.entries(preset.weekPatterns)) {
        const d = new Date(anchorMonday);
        d.setDate(d.getDate() + (Number(wk) - 1) * 7);
        await saveWeekOverride(format(d, "yyyy-MM-dd"), days);
      }
    }

    setShowPresets(false);
  };

  const endBlock = async () => {
    if (!confirm("End the current focus block? Your weekly plan stays as-is.")) return;
    // Archive first so the block earns its badge on the Profile page, then
    // clear currentFocus. Safe even if archival fails — profile change still goes through.
    await archiveCurrentFocus();
    await saveProfile({ currentFocus: undefined });
    setProfile((p) => (p ? { ...p, currentFocus: undefined } : p));
  };

  // Jump this calendar week to a specific week of the block. YOU pick which
  // week — the app doesn't infer it. An earlier version derived the week from
  // startedAt, which is exactly the number that goes wrong after a pause: it
  // loaded Peak for someone who'd already done their peak week and needed the
  // deload. Picking explicitly also realigns startedAt, so the header, the
  // phase, and the day list all end up telling the same story.
  const jumpToBlockWeek = async (wk: number) => {
    const f = profile?.currentFocus;
    if (!f) return;
    const preset = presetByFocusName(f.name);
    if (!preset) {
      alert(`Can't rebuild — "${f.name}" isn't one of the built-in blocks.`);
      return;
    }
    const pattern =
      preset.weekPatterns?.[wk] ??
      patternForFrequency(preset.days, preset.defaultFrequency);
    const phase = phaseLabelForWeek(wk, preset.durationWeeks);
    if (
      !confirm(
        `Make this week → Week ${wk} (${phase}) of ${preset.name}?\n\nLoads that week's workouts Mon–Sun and sets the block counter to week ${wk}. Anything you've already logged stays.`
      )
    )
      return;
    await saveWeekOverride(format(thisMonday, "yyyy-MM-dd"), pattern);
    // Backdate startedAt so today computes as week `wk` — keeps the phase
    // label and the loaded content in agreement. Clears any stale pause.
    const newStart = addDays(new Date(), -(wk - 1) * 7);
    await saveProfile({
      currentFocus: {
        ...f,
        startedAt: format(newStart, "yyyy-MM-dd"),
        pausedAt: undefined,
      },
    });
    setProfile(await getProfile());
    await loadPlan();
  };

  const togglePause = async () => {
    if (!profile?.currentFocus) return;
    const paused = !!profile.currentFocus.pausedAt;
    if (paused) {
      if (!confirm("Resume the block? Your start date shifts forward so you pick up at the same week + phase.")) return;
      await resumeFocusBlock();
    } else {
      if (!confirm("Pause the block? Week counter and phase freeze until you resume. Workouts you log while paused still save.")) return;
      await pauseFocusBlock();
    }
    const fresh = await getProfile();
    setProfile(fresh);
  };

  // Compute block state — drives whether we render the "current block" hero
  // or the "pick a block" hero at the top of the page.
  // While paused, "today" is frozen at pausedAt so week counter stops advancing.
  const focus = profile?.currentFocus;
  const isPaused = !!focus?.pausedAt;
  let blockState: "active" | "completed" | "none" = "none";
  let weekNum = 0;
  let progressPct = 0;
  if (focus) {
    const effToday = effectiveFocusToday(focus);
    weekNum = blockWeekNumber(focus.startedAt, effToday);
    const daysIn = Math.max(0, (weekNum - 1) * 7);
    const totalDays = focus.durationWeeks * 7;
    progressPct = Math.min(100, Math.round((daysIn / totalDays) * 100));
    // Same rule as Home: the calendar window closing OR the final week's
    // remaining sessions being logged. Using the week number alone meant Plan
    // still said "active · Wk 6/6" on the evening Home said "complete".
    blockState = isBlockComplete(focus, thisWeekDays, todayIdx, (i) =>
      finishedDayIdx.has(i)
    )
      ? "completed"
      : "active";
  }

  // Weekly target = non-rest days in the plan. Feeds the "N of M done"
  // progress glance at the top of This Week.
  const weekTarget = plan?.days.filter((d) => d !== null).length ?? 0;

  // Week-nav bounds. With a focus block we cap at the block's start and end
  // Mondays so the ‹ › arrows stop at "beginning of this block" and "last
  // week of this block" — no scrolling into dead air past the block. Without
  // a block, allow ±8 weeks for free-form planning (history still covers the
  // deeper past via its calendar).
  const blockStartMonday = focus
    ? startOfWeek(parseLocalDate(focus.startedAt), { weekStartsOn: 1 })
    : null;
  const blockEndMonday = blockStartMonday && focus
    ? addDays(blockStartMonday, (focus.durationWeeks - 1) * 7)
    : null;
  const minOffset = blockStartMonday
    ? Math.min(0, differenceInCalendarWeeks(blockStartMonday, thisMonday, { weekStartsOn: 1 }))
    : -8;
  const maxOffset = blockEndMonday
    ? Math.max(0, differenceInCalendarWeeks(blockEndMonday, thisMonday, { weekStartsOn: 1 }))
    : 5;

  const patternIntro =
    blockState === "active"
      ? "Tap a day to see it. Change or log it from there."
      : blockState === "completed"
      ? "Last block's pattern. Pick your next focus to reshape the week."
      : "Tap a day to see it. Or pick a block to shape the whole week at once.";

  return (
    <div className="max-w-3xl mx-auto px-5 py-6 space-y-6">
      <header>
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[2rem] font-extrabold tracking-[-0.04em] leading-[1.02] text-text">Plan</h1>
          </div>
          <Link
            href="/plans"
            className="text-[12px] tracking-normal text-accent font-medium hover:text-accent-dim shrink-0"
          >
            Browse all →
          </Link>
        </div>
      </header>

      {blockState === "active" && focus && (
        <section className="bg-bg-card rounded-3xl p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <div className={clsx(EYEBROW, "flex items-center gap-2")}>
                {isPaused && (
                  <span className="bg-text/10 text-text-muted px-1.5 py-1 rounded">
                    Paused
                  </span>
                )}
                Current block
              </div>
              <div className="text-[1.75rem] font-bold tracking-[-0.035em] mt-2.5 text-text leading-[1.02] truncate">
                {focus.name}
              </div>
            </div>
            <span className={clsx(STAT, "text-sm text-text-dim shrink-0")}>
              {weekNum}/{focus.durationWeeks}
            </span>
          </div>
          <div className="h-[3px] bg-text/10 rounded-full overflow-hidden">
            <div
              className={clsx("h-full", isPaused ? "bg-text-dim" : "bg-accent")}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <PhaseOutline
            durationWeeks={focus.durationWeeks}
            startedAt={focus.startedAt}
            currentWeek={weekNum}
            onLoadWeek={jumpToBlockWeek}
          />
          {isPaused && focus.pausedAt && (
            <p className="text-xs text-text-muted leading-relaxed">
              Paused since {format(new Date(focus.pausedAt + "T00:00:00"), "MMM d")}. The week counter and phase resume where they left off.
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setShowPresets(true)}
              className="flex-1 h-11 rounded-full bg-action text-action-text text-sm font-semibold hover:opacity-90 transition-colors"
            >
              Change block
            </button>
            <button
              onClick={togglePause}
              className="h-11 px-4 rounded-full border border-border-strong/40 text-text-muted text-xs tracking-normal font-medium hover:border-text-dim hover:text-text transition-colors"
            >
              {isPaused ? "Resume" : "Pause"}
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] text-text-dim tracking-normal font-medium pt-1">
            <span>Started {format(parseDateOnly(focus.startedAt), "MMM d")}</span>
            <button
              onClick={endBlock}
              className="hover:text-danger"
            >
              End block
            </button>
          </div>
        </section>
      )}

      {blockState === "completed" && focus && (
        <section className="bg-bg-card rounded-3xl p-5 space-y-4">
          <div className={clsx(EYEBROW, "text-success")}>Block complete</div>
          <div className="text-[1.75rem] font-medium tracking-[-0.03em] text-text leading-[1]">
            {focus.name}
          </div>
          <p className="text-sm text-text-muted leading-relaxed">
            {focus.durationWeeks} weeks done. Pick your next focus to reshape the week.
          </p>
          <button
            onClick={() => setShowPresets(true)}
            className="w-full h-11 rounded-full bg-action text-action-text text-sm font-semibold hover:opacity-90 transition-colors"
          >
            Pick next block
          </button>
        </section>
      )}

      {blockState === "none" && (
        <section className="bg-bg-card rounded-3xl p-5">
          <div className={EYEBROW}>No block yet</div>
          <div className="text-[1.75rem] font-bold tracking-[-0.035em] mt-2.5 text-text leading-[1.02]">
            Shape your week.
          </div>
          <p className="text-sm text-text-muted mt-2 leading-relaxed">
            A block is 1–8 weeks with a clear intent — Hypertrophy, Cardio base,
            Athletic, Recovery. The whole app adapts to it. Switch anytime.
          </p>
          <button
            onClick={() => setShowPresets(true)}
            className="mt-5 inline-flex items-center justify-center gap-2 bg-action text-action-text rounded-full px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition-colors"
          >
            Pick a block
            <span aria-hidden>→</span>
          </button>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewedWeekOffset((n) => Math.max(minOffset, n - 1))}
              disabled={viewedWeekOffset <= minOffset}
              aria-label="Previous week"
              className="w-8 h-8 rounded-full bg-bg-card text-text-muted flex items-center justify-center hover:text-text disabled:opacity-30"
            >
              ‹
            </button>
            <h2 className="text-[12px] tracking-normal text-text-dim font-medium min-w-[110px] text-center">
              {viewedWeekOffset === 0
                ? "This week"
                : viewedWeekOffset === 1
                  ? "Next week"
                  : viewedWeekOffset === -1
                    ? "Last week"
                    : `${format(viewedMonday, "MMM d")} week`}
            </h2>
            <button
              onClick={() => setViewedWeekOffset((n) => Math.min(maxOffset, n + 1))}
              disabled={viewedWeekOffset >= maxOffset}
              aria-label="Next week"
              className="w-8 h-8 rounded-full bg-bg-card text-text-muted flex items-center justify-center hover:text-text disabled:opacity-30"
            >
              ›
            </button>
          </div>
          {viewedWeekOffset === 0 && weekTarget > 0 && (
            <span className="text-[11px] tracking-normal text-text-dim font-medium tabular-nums">
              {doneThisWeek > weekTarget ? (
                <span className="text-success">
                  {weekTarget} of {weekTarget} · +{doneThisWeek - weekTarget}
                </span>
              ) : (
                <>
                  <span className={clsx(doneThisWeek >= weekTarget ? "text-success" : "text-text")}>
                    {doneThisWeek}
                  </span>{" "}
                  of {weekTarget} done
                </>
              )}
            </span>
          )}
        </div>
        {viewedWeekOffset === 0 && weekTarget > 0 && (
          <div className="h-[3px] bg-border-strong/30 rounded-full overflow-hidden">
            <div
              className={clsx(
                "h-full transition-all",
                doneThisWeek >= weekTarget ? "bg-success" : "bg-accent"
              )}
              style={{ width: `${Math.min(100, (doneThisWeek / weekTarget) * 100)}%` }}
            />
          </div>
        )}
        <p className="text-xs text-text-dim leading-relaxed">
          {viewedWeekOffset === 0
            ? patternIntro
            : viewedWeekOffset < 0
              ? "Tap a day — recap if you logged it, log it if you didn't."
              : "Tap a day to see what's planned."}
        </p>

        <div className="space-y-2 pt-1">
          {(viewedWeekOffset === 0 ? plan.days : viewedDays ?? plan.days).map((day, i) => {
            const isToday = viewedWeekOffset === 0 && i === todayIdx;
            const rowDate = addDays(viewedMonday, i);
            const rowDateStr = format(rowDate, "yyyy-MM-dd");
            const session = sessionByDayIdx.get(i);
            // Past = strictly before today's date, regardless of which week is
            // being viewed. A past day in THIS week needs the same treatment
            // as a past day in a prior week — don't route a logged Monday to
            // the day-picker just because we're still looking at this week.
            const isPastDate =
              differenceInCalendarDays(rowDate, parseLocalDate(format(new Date(), "yyyy-MM-dd"))) < 0;
            // Tapping a day always SHOWS it first. Changing or logging is a
            // deliberate second step inside the preview — an edit dialog as
            // the default made every tap feel like it was about to break
            // something, and gave you no way to just look at a day.
            //   recap   — a logged session exists; go straight to the recap
            //   preview — everything else; the modal adapts its own actions
            //             to past vs upcoming
            const role: "recap" | "preview" =
              session && session.id !== undefined ? "recap" : "preview";
            const lockedTemplate = day?.templateId
              ? templatesFor(day.category).find((t) => t.id === day.templateId)
              : null;
            const color = day ? categoryColor(day.category) : null;
            const content = (
              <>
                <div className={clsx("w-12 text-center shrink-0", isToday ? "text-accent" : "text-text-dim")}>
                  <div className="text-[11px] tracking-normal font-medium">
                    {DAY_LABELS_LONG[i].slice(0, 3)}
                  </div>
                  {isToday && (
                    <div className="text-[9px] mt-1 font-medium tracking-normal text-accent">
                      Today
                    </div>
                  )}
                  {role === "recap" && !isToday && (
                    <div className="text-[9px] mt-1 font-medium tracking-normal text-success">
                      Done
                    </div>
                  )}
                  {role === "preview" && isPastDate && day && !isToday && (
                    <div className="text-[9px] mt-1 font-medium tracking-normal text-text-dim">
                      Log?
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {day ? (
                    <>
                      <div className="flex items-center gap-2 text-text font-medium">
                        {color && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ background: color.solid }}
                            aria-hidden
                          />
                        )}
                        <span className="truncate">
                          {lockedTemplate
                            ? `${CATEGORY_LABELS[day.category]} — ${lockedTemplate.name}`
                            : CATEGORY_LABELS[day.category]}
                        </span>
                      </div>
                      <div className="text-xs text-text-dim mt-0.5 leading-relaxed pl-3.5 truncate">
                        {lockedTemplate ? lockedTemplate.description : CATEGORY_BLURBS[day.category]}
                      </div>
                    </>
                  ) : (
                    <div className="text-sm text-text-dim">Rest day</div>
                  )}
                </div>
                <span className="text-text-dim text-sm shrink-0">›</span>
              </>
            );
            // Every row is the same filled surface; today is marked with an
            // inset ring rather than by being the only outlined card in the
            // list. Three different border treatments across one week made
            // the strip read as three kinds of thing.
            const baseClasses = clsx(
              "w-full text-left flex items-center gap-4 rounded-2xl p-4 bg-bg-card transition-colors",
              isToday && "ring-1 ring-inset ring-accent/60"
            );
            const rowButton = (
              <button
                onClick={() => {
                  if (role === "recap" && session?.id !== undefined) {
                    router.push(`/history/${session.id}`);
                  } else {
                    setPreviewDate(rowDateStr);
                  }
                }}
                className={baseClasses}
              >
                {content}
              </button>
            );
            return <div key={i}>{rowButton}</div>;
          })}
        </div>
      </section>

      {/* Reset is the only destructive escape hatch left on the page, and
          it's intentionally quiet — a tiny text link, not a button. Users
          rarely need this; it's here so the muscle memory still lands. */}
      <div className="pt-4 text-center">
        <button
          onClick={reset}
          className="text-[11px] tracking-normal text-text-dim hover:text-text-muted font-medium"
        >
          Reset plan to default
        </button>
      </div>

      {editingDay !== null && (
        <DayPicker
          day={editingDay}
          current={plan.days[editingDay]}
          onPick={(d, scope) => setDay(editingDay, d, scope)}
          onClose={() => setEditingDay(null)}
        />
      )}

      {previewDate && profile && (
        <DayPreviewModal
          date={previewDate}
          day={
            (viewedDays ?? plan.days)[
              (parseLocalDate(previewDate).getDay() + 6) % 7
            ]
          }
          profile={profile}
          isPast={
            differenceInCalendarDays(
              parseLocalDate(previewDate),
              parseLocalDate(format(new Date(), "yyyy-MM-dd"))
            ) < 0
          }
          onClose={() => setPreviewDate(null)}
          onEdit={() => {
            const idx = (parseLocalDate(previewDate).getDay() + 6) % 7;
            setPreviewDate(null);
            setEditingDay(idx);
          }}
          onLog={() => {
            const d = previewDate;
            setPreviewDate(null);
            setLogDate(d);
          }}
        />
      )}

      {logDate && (
        <QuickLogModal
          date={logDate}
          onClose={() => setLogDate(null)}
          onLogged={() => setLogDate(null)}
        />
      )}

      {showPresets && (
        <BlockPickerModal
          presets={presets}
          previewing={previewingPreset}
          selectedFrequency={selectedFrequency}
          selectedStart={selectedStart}
          onPreview={(name) => {
            setPreviewingPreset(name);
            const p = presets.find((x) => x.focusName === name);
            setSelectedFrequency(p?.defaultFrequency ?? null);
            // Drop any override so the next preset gets its own suggestion.
            setSelectedStart(null);
          }}
          onFrequencyChange={setSelectedFrequency}
          onStartWhenChange={setSelectedStart}
          onStart={(p, freq, startWhen) => {
            applyPreset(p, freq, startWhen);
            setPreviewingPreset(null);
            setSelectedFrequency(null);
            setSelectedStart(null);
            setShowPresets(false);
          }}
          onClose={() => {
            setShowPresets(false);
            setPreviewingPreset(null);
            setSelectedFrequency(null);
            setSelectedStart(null);
          }}
        />
      )}
    </div>
  );
}

// Block preview — shown when a preset is tapped once (before applying).
// Lists the weekly pattern derived from the chosen frequency + a frequency
// picker + a Start button. Frequency is required: picking it is what shapes
// the actual week the user commits to.
// Grouping for the block picker. Peloton / Nike group programs by intent so
// the user doesn't scan 11 unlabeled cards. "intent" here is the user's goal,
// not an exercise taxonomy — people pick a block by WHY, not by anatomy.
// If a preset's focusName isn't listed here, it lands in "Specialty".
// PRESET_GROUPS + BlockPreset live in @/lib/data/presets, imported at the top.
// The local alias below keeps the rest of this file readable without a rename.
type PresetT = BlockPreset;

// Full-screen block picker modal. Replaces the inline accordion that forced
// the user to scroll past 11 cards to find one. Groups presets by intent
// (Peloton / Nike pattern), expands a selected preset inline into a
// frequency picker + weekly-shape preview + Start CTA.
function BlockPickerModal({
  presets,
  previewing,
  selectedFrequency,
  selectedStart,
  onPreview,
  onFrequencyChange,
  onStartWhenChange,
  onStart,
  onClose,
}: {
  presets: PresetT[];
  previewing: string | null;
  selectedFrequency: number | null;
  // null = the user hasn't overridden the suggestion for this preset yet.
  selectedStart: BlockStartWhen | null;
  onPreview: (focusName: string) => void;
  onFrequencyChange: (f: number) => void;
  onStartWhenChange: (s: BlockStartWhen) => void;
  onStart: (preset: PresetT, frequency: number, startWhen: BlockStartWhen) => void;
  onClose: () => void;
}) {
  useBodyScrollLock(true);
  const byFocusName = new Map(presets.map((p) => [p.focusName, p]));
  const unlisted = presets.filter(
    (p) => !PRESET_GROUPS.some((g) => g.items.includes(p.focusName))
  );

  const todayIdx = dateToPlanIndex(new Date());
  const renderCard = (p: PresetT) => {
    const isPreview = previewing === p.focusName;
    const freq = selectedFrequency ?? p.defaultFrequency;
    // Suggestion is derived from the pattern the chosen frequency produces,
    // so it tracks the frequency chips; an explicit tap wins over it.
    const startWhen =
      selectedStart ?? suggestedBlockStart(patternForFrequency(p.days, freq), todayIdx);
    return (
      <div
        key={p.focusName}
        className={clsx(
          "rounded-2xl bg-bg-card transition-[background-color,box-shadow]",
          isPreview && "ring-1 ring-inset ring-accent/60"
        )}
      >
        <button
          onClick={() => onPreview(isPreview ? "" : p.focusName)}
          className="w-full text-left px-4 py-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-base font-medium tracking-tight text-text">{p.name}</div>
              <div className="text-xs text-text-dim mt-1 leading-relaxed">{p.tagline}</div>
            </div>
            <div className="text-[11px] tracking-normal text-text-dim shrink-0 tabular-nums font-medium">
              {p.durationWeeks}w
            </div>
          </div>
        </button>
        {isPreview && (
          <PresetPreview
            preset={p}
            frequency={freq}
            startWhen={startWhen}
            onFrequencyChange={onFrequencyChange}
            onStartWhenChange={onStartWhenChange}
            onStart={() => onStart(p, freq, startWhen)}
          />
        )}
      </div>
    );
  };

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
            <div className={EYEBROW}>Choose a focus</div>
            <h3 className="text-xl font-bold tracking-[-0.025em] text-text mt-1.5">
              Blocks
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-text-dim text-2xl leading-none hover:text-text"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p className="text-sm text-text-muted mb-5 leading-relaxed">
          Pick a block, then your frequency. Switching replaces the current weekly pattern — you can change it again anytime.
        </p>

        <div className="space-y-6">
          {PRESET_GROUPS.map((g) => {
            const items = g.items
              .map((name) => byFocusName.get(name))
              .filter((p): p is PresetT => !!p);
            if (items.length === 0) return null;
            return (
              <div key={g.id} className="space-y-2">
                <div className={EYEBROW}>
                  {g.label}
                </div>
                {items.map(renderCard)}
              </div>
            );
          })}
          {unlisted.length > 0 && (
            <div className="space-y-2">
              <div className={EYEBROW}>
                More
              </div>
              {unlisted.map(renderCard)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PresetPreview({
  preset,
  frequency,
  startWhen,
  onFrequencyChange,
  onStartWhenChange,
  onStart,
}: {
  preset: {
    name: string;
    tagline: string;
    focusName: string;
    durationWeeks: number;
    defaultFrequency: number;
    days: PlannedDay[];
  };
  frequency: number;
  startWhen: BlockStartWhen;
  onFrequencyChange: (f: number) => void;
  onStartWhenChange: (s: BlockStartWhen) => void;
  onStart: () => void;
}) {
  const week = patternForFrequency(preset.days, frequency);
  const todayIdx = dateToPlanIndex(new Date());
  const nextMonday = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 7);
  // Only worth asking on a day where the two answers differ. On a Monday,
  // "today" and "the upcoming Monday" are the same thing.
  const showStartChoice = todayIdx !== 0;
  return (
    <div className="border-t border-border-strong/30 px-4 py-4 space-y-4">
      <div>
        <div className="text-[11px] tracking-normal text-text-dim mb-2.5 font-medium">
          How many days per week?
        </div>
        <div className="grid grid-cols-4 gap-2">
          {FREQUENCY_OPTIONS.map((f) => {
            const active = f === frequency;
            return (
              <button
                key={f}
                onClick={() => onFrequencyChange(f)}
                className={clsx(
                  "h-10 rounded-full border text-sm font-medium transition-colors tabular-nums",
                  active
                    ? "bg-text/5 border-accent/60 text-text"
                    : "bg-bg-card border-transparent text-text-muted hover:text-text"
                )}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[11px] tracking-normal text-text-dim mb-2.5 font-medium">
          Your week
        </div>
        <div className="space-y-1.5">
          {week.map((d, i) => {
            const tmpl = d?.templateId
              ? templatesFor(d.category).find((t) => t.id === d.templateId)
              : null;
            const label = !d
              ? "Rest"
              : tmpl
                ? `${CATEGORY_LABELS[d.category]} — ${tmpl.name}`
                : CATEGORY_LABELS[d.category];
            const color = d ? categoryColor(d.category) : null;
            return (
              <div key={i} className="flex items-baseline gap-3 text-xs">
                <span className="w-10 shrink-0 text-text-dim tracking-normal text-[10px] font-medium">
                  {DAY_LABELS_LONG[i].slice(0, 3)}
                </span>
                <div className="flex items-baseline gap-2 min-w-0">
                  {color && (
                    <span
                      className="w-1 h-1 rounded-full shrink-0 translate-y-[-1px]"
                      style={{ background: color.solid }}
                      aria-hidden
                    />
                  )}
                  <span className={clsx(!d ? "text-text-dim" : "text-text-muted")}>{label}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showStartChoice && (
        <div>
          <div className="text-[11px] tracking-normal text-text-dim mb-2.5 font-medium">
            When does week 1 start?
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                {
                  v: "today" as BlockStartWhen,
                  label: "This week",
                  sub: `${week.slice(todayIdx).filter(Boolean).length} sessions left`,
                },
                {
                  v: "next-monday" as BlockStartWhen,
                  label: "Monday",
                  sub: format(nextMonday, "MMM d"),
                },
              ]
            ).map((o) => (
              <button
                key={o.v}
                onClick={() => onStartWhenChange(o.v)}
                className={clsx(
                  "h-12 rounded-xl border text-sm font-medium transition-colors leading-tight",
                  startWhen === o.v
                    ? "bg-text/5 border-accent/60 text-text"
                    : "bg-bg-card border-transparent text-text-muted hover:text-text"
                )}
              >
                <div>{o.label}</div>
                <div className="text-[10px] text-text-dim font-normal mt-0.5">
                  {o.sub}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="text-[10px] text-text-dim leading-relaxed">
        {preset.durationWeeks} weeks · progresses easy → harder → peak → deload. You can edit any day later.
      </div>

      <button
        onClick={onStart}
        className="w-full h-11 rounded-full border border-accent/60 bg-text/5 text-text text-[12px] tracking-normal font-medium hover:bg-text/10"
      >
        Start this block
      </button>
    </div>
  );
}

function PhaseOutline({
  durationWeeks,
  startedAt,
  currentWeek,
  onLoadWeek,
}: {
  durationWeeks: number;
  startedAt: string;
  currentWeek: number;
  onLoadWeek?: (week: number) => void;
}) {
  void startedAt;
  // Same phase rules as getBlockPhase. Readable here as a horizontal strip
  // of pill-labels with full names — not 3-letter codes. The user taps a
  // week to read its one-line description.
  const PHASE_DESC: Record<string, string> = {
    Build: "Build volume tolerance — moderate loads, more sets.",
    Heavy: "Load creeps up ~5%, reps drop slightly. Push harder.",
    Peak: "Peak — heaviest loads, accessories back off. Chase PRs.",
    Deload: "Recovery — cut intensity ~15%, drop a set. CNS reset.",
  };
  // Labels come from the shared helper so this strip and the week picker
  // can never disagree about what phase week N is.
  const phases = Array.from({ length: durationWeeks }, (_, i) => {
    const label = phaseLabelForWeek(i + 1, durationWeeks);
    return { label, desc: PHASE_DESC[label] };
  });
  const currentIdx = Math.min(currentWeek - 1, phases.length - 1);
  const [selectedIdx, setSelectedIdx] = useState(currentIdx);
  // Follow the current week when it changes underneath us (loading a
  // different block week, resuming a pause). useState's initial value only
  // applies on mount, so without this the description line keeps describing
  // the week you were on before. React's documented adjust-state-on-prop-
  // change pattern — cheaper than an effect, no extra render pass.
  const [syncedIdx, setSyncedIdx] = useState(currentIdx);
  if (syncedIdx !== currentIdx) {
    setSyncedIdx(currentIdx);
    setSelectedIdx(currentIdx);
  }
  const selectedPhase = phases[selectedIdx];
  const isCurrent = selectedIdx === currentIdx;

  return (
    <div className="pt-1 space-y-2.5">
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1" style={{ scrollbarWidth: "none" }}>
        {phases.map((p, i) => {
          const isDone = i < currentIdx;
          const isNow = i === currentIdx;
          const isSel = i === selectedIdx;
          return (
            <button
              key={i}
              onClick={() => setSelectedIdx(i)}
              className={clsx(
                "shrink-0 px-2.5 h-7 rounded-full border text-[11px] tracking-normal font-medium tabular-nums transition-colors",
                isNow
                  ? "border-accent bg-action text-action-text"
                  : isSel
                    ? "border-accent/60 bg-text/5 text-text"
                    : isDone
                      ? "border-border-strong/40 text-text-muted"
                      : "border-border-strong/40 text-text-dim hover:border-text-dim"
              )}
            >
              W{i + 1} · {p.label}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-text-muted leading-relaxed">
        <span className="text-text font-medium">
          Wk {selectedIdx + 1} — {selectedPhase.label}
          {isCurrent && " (now)"}:
        </span>{" "}
        {selectedPhase.desc}
      </p>
      {/* Selecting a week you're not on offers to make it the current week.
          Keeps one row of week pills doing both jobs — reading the phase and
          loading it — instead of a second identical row of chips below. */}
      {!isCurrent && onLoadWeek && (
        <button
          onClick={() => onLoadWeek(selectedIdx + 1)}
          className="h-7 px-3 rounded-full border border-accent/50 text-[11px] text-accent font-medium hover:bg-accent/10 transition-colors"
        >
          Make this week → Wk {selectedIdx + 1}
        </button>
      )}
    </div>
  );
}

function DayPicker({
  day,
  current,
  onPick,
  onClose,
}: {
  day: number;
  current: PlannedDay;
  onPick: (d: PlannedDay, scope: "this-week" | "every-week") => void;
  onClose: () => void;
}) {
  useBodyScrollLock(true);
  // Step 1: category pick. Step 2 (if templates exist): optional template lock.
  const [stage, setStage] = useState<"category" | "template">(
    current ? "template" : "category"
  );
  const [pickedCategory, setPickedCategory] = useState<Category | null>(
    current?.category ?? null
  );
  // "this-week" is the safer default — permanent changes deserve intent.
  const [scope, setScope] = useState<"this-week" | "every-week">("this-week");

  const templates = pickedCategory ? templatesFor(pickedCategory) : [];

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
            <div className={EYEBROW}>
              Edit day
            </div>
            <h3 className="text-xl font-bold tracking-[-0.025em] text-text mt-1.5">
              {DAY_LABELS_LONG[day]}
              {stage === "template" && pickedCategory && (
                <span className="text-text-muted font-normal text-base ml-2">
                  → {CATEGORY_LABELS[pickedCategory]}
                </span>
              )}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-text-dim text-2xl leading-none hover:text-text"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className={clsx(EYEBROW, "mb-2")}>
          Apply change to
        </div>
        <div className="mb-5 grid grid-cols-2 gap-2">
          <button
            onClick={() => setScope("this-week")}
            className={clsx(
              "py-2 rounded-full border text-xs font-medium transition-colors",
              scope === "this-week"
                ? "bg-text/5 border-accent/60 text-text"
                : "bg-bg-card border-transparent text-text-muted hover:text-text"
            )}
          >
            Just this week
          </button>
          <button
            onClick={() => setScope("every-week")}
            className={clsx(
              "py-2 rounded-full border text-xs font-medium transition-colors",
              scope === "every-week"
                ? "bg-text/5 border-accent/60 text-text"
                : "bg-bg-card border-transparent text-text-muted hover:text-text"
            )}
          >
            Every week
          </button>
        </div>

        {stage === "category" && (
          <div className="space-y-2">
            <button
              onClick={() => onPick(null, scope)}
              className={clsx(
                "w-full text-left p-3.5 rounded-2xl border transition-colors",
                current === null
                  ? "bg-bg-card border-accent/50"
                  : "bg-bg-card border-transparent hover:text-text"
              )}
            >
              <div className="font-medium text-text">Rest day</div>
              <div className="text-xs text-text-dim mt-0.5">Active recovery encouraged</div>
            </button>

            {CATEGORIES.filter((c) => c !== "sport").map((cat) => {
              const color = categoryColor(cat);
              return (
                <button
                  key={cat}
                  onClick={() => {
                    setPickedCategory(cat);
                    setStage("template");
                  }}
                  className={clsx(
                    "w-full text-left p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-2",
                    current?.category === cat
                      ? "bg-bg-card border-accent/50"
                      : "bg-bg-card border-transparent hover:text-text"
                  )}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5"
                      style={{ background: color.solid }}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-text">{CATEGORY_LABELS[cat]}</div>
                      <div className="text-xs text-text-dim mt-0.5">{CATEGORY_BLURBS[cat]}</div>
                    </div>
                  </div>
                  <span className="text-text-dim text-sm shrink-0">›</span>
                </button>
              );
            })}
          </div>
        )}

        {stage === "template" && pickedCategory && (
          <>
            <button
              onClick={() => setStage("category")}
              className="text-[11px] text-text-dim mb-3 tracking-normal font-medium hover:text-text-muted"
            >
              ← Change category
            </button>

            <div className="space-y-2">
              <button
                onClick={() => onPick({ category: pickedCategory }, scope)}
                className={clsx(
                  "w-full text-left p-3.5 rounded-2xl border transition-colors",
                  current?.category === pickedCategory && !current?.templateId
                    ? "bg-bg-card border-accent/50"
                    : "bg-bg-card border-transparent hover:text-text"
                )}
              >
                <div className="font-medium text-text">Rotate (any template)</div>
                <div className="text-xs text-text-dim mt-0.5">
                  Different session each time — variety guaranteed
                </div>
              </button>

              {templates.length > 0 && (
                <div className={clsx(EYEBROW, "pt-3 pb-1 px-1")}>
                  Lock a specific template
                </div>
              )}

              {templates.map((t) => {
                const isLocked = current?.category === pickedCategory && current?.templateId === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onPick({ category: pickedCategory, templateId: t.id }, scope)}
                    className={clsx(
                      "w-full text-left p-3.5 rounded-2xl border transition-colors",
                      isLocked
                        ? "bg-bg-card border-accent/50"
                        : "bg-bg-card border-transparent hover:text-text"
                    )}
                  >
                    <div className="font-medium text-text">{t.name}</div>
                    <div className="text-xs text-text-dim mt-1 leading-relaxed">{t.description}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Phase label for a given week of a block. Mirrors getBlockPhase's rules so
// the week picker and the phase outline can't disagree about what week N is.
