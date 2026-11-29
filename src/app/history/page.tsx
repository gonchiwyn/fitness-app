"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import Link from "next/link";
import clsx from "clsx";
import { db } from "@/lib/db";
import { categoryColor } from "@/lib/categoryTheme";
import { EYEBROW, STAT } from "@/lib/ui";
import { computeStreakDays } from "@/lib/stats";
import { liftLabel, mergedStrengthSeries } from "@/lib/progression";
import {
  CATEGORY_LABELS,
  DAY_LABELS_SHORT,
  type Benchmark,
  type Category,
  type LiftId,
  type Profile,
  type Session,
} from "@/lib/types";
import { estimateOneRm } from "@/lib/generator";

export default function HistoryPage() {
  const benchmarks = useLiveQuery(async () => db.benchmarks.toArray(), [], []);
  const profile = useLiveQuery(async () => db.profile.get("me"), []);
  // Filter out drafts (previews that were never started)
  const sessions = useLiveQuery(
    async () => {
      const all = await db.sessions.orderBy("date").reverse().toArray();
      return all.filter((s) => s.startedAt || s.finishedAt);
    },
    []
  );

  if (!sessions) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 text-text-muted text-center">
        Loading…
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 space-y-5">
        <div>
          <h1 className="text-[2rem] font-extrabold tracking-[-0.04em] leading-[1.02] text-text">
            History
          </h1>
        </div>
        <p className="text-text-muted leading-relaxed">
          No sessions yet. Open the Home tab and log what you trained.
        </p>
      </div>
    );
  }

  const totalWorkouts = sessions.filter((s) => s.finishedAt).length;
  const byCategory = sessions
    .filter((s) => s.finishedAt)
    .reduce((acc, s) => {
      acc[s.category] = (acc[s.category] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  const topCategories = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <div className="max-w-3xl mx-auto px-5 py-6 space-y-6">
      <header>
        <h1 className="text-[2rem] font-extrabold tracking-[-0.04em] leading-[1.02] text-text">
          History
        </h1>
      </header>

      {/* "Categories" was the second tile — the count of distinct category
          values in your history, which goes to 6 and stops and never means
          anything. Replaced with the streak, which is the number people
          actually open this tab to see. */}
      <section className="grid grid-cols-2 gap-3">
        <StatTile value={totalWorkouts} label="Workouts done" accent />
        <StatTile value={computeStreakDays(sessions)} label="Day streak" />
      </section>

      <WeeklyVolume sessions={sessions} />

      <StrengthTrend
        sessions={sessions}
        benchmarks={benchmarks ?? []}
        profile={profile}
      />

      <ConsistencyCalendar sessions={sessions} />

      {topCategories.length > 0 && (
        <section>
          <h2 className={clsx(EYEBROW, "mb-3")}>
            Most trained
          </h2>
          <div className="space-y-2">
            {topCategories.map(([cat, count]) => {
              const color = categoryColor(cat as Category);
              return (
                <div
                  key={cat}
                  className="flex items-center justify-between border border-border-strong/40 bg-bg-elevated rounded-xl px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: color.solid }}
                      aria-hidden
                    />
                    <span className="text-text font-medium text-sm">
                      {CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]}
                    </span>
                  </div>
                  <span className="text-text-dim text-xs tabular-nums font-medium">{count}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2 className={clsx(EYEBROW, "mb-3")}>
          All sessions
        </h2>
        <div className="space-y-2">
          {sessions.map((s) => {
            const color = categoryColor(s.category);
            // Finished sessions open the recap page; drafts open the live
            // workout page (so the user can finish logging). Replaces the old
            // inline accordion which showed only prescribed sets.
            const href = s.finishedAt ? `/history/${s.id}` : `/workout/${s.category}`;
            return (
              <Link
                key={s.id}
                href={href}
                className="block border border-border-strong/40 bg-bg-elevated rounded-xl overflow-hidden hover:border-text-dim transition-colors"
              >
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: color.solid }}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-text truncate">{s.name}</div>
                      <div className="text-[11px] text-text-dim mt-0.5 tracking-wide">
                        {format(parseISO(s.date), "EEE, MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {s.finishedAt ? (
                      <span className="text-[11px] tracking-normal text-text-dim font-medium">Done</span>
                    ) : (
                      <span className="text-[11px] tracking-normal text-text-dim/60 font-medium">Draft</span>
                    )}
                    <span className="text-text-dim text-sm" aria-hidden>›</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function StatTile({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <div className="bg-bg-card rounded-2xl p-4">
      <div className={clsx(STAT, "text-[2.75rem]", accent ? "text-accent" : "text-text")}>
        {value}
      </div>
      <div className={clsx(EYEBROW, "mt-3")}>{label}</div>
    </div>
  );
}

// Sessions per week for the last 12 weeks. The consistency calendar below
// answers "did I train on the 14th"; this answers "am I training more or
// less than I was a month ago", which the page had no way to show.
function WeeklyVolume({ sessions }: { sessions: Session[] }) {
  const WEEKS = 12;
  const thisMonday = startOfWeek(new Date(), { weekStartsOn: 1 });
  const buckets = Array.from({ length: WEEKS }, (_, i) => {
    const start = addDays(thisMonday, -(WEEKS - 1 - i) * 7);
    const end = addDays(start, 7);
    const from = format(start, "yyyy-MM-dd");
    const to = format(end, "yyyy-MM-dd");
    const count = sessions.filter(
      (s) => s.finishedAt && s.date >= from && s.date < to
    ).length;
    return { start, count, isNow: i === WEEKS - 1 };
  });
  const peak = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((a, b) => a + b.count, 0);
  if (total === 0) return null;
  const avg = Math.round((total / WEEKS) * 10) / 10;

  return (
    <section className="bg-bg-card rounded-2xl p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className={EYEBROW}>Sessions per week</span>
        <span className="text-[11px] text-text-dim font-medium tabular-nums">
          {avg}/wk average
        </span>
      </div>
      <div className="flex items-end gap-1 h-20 mt-4">
        {buckets.map((b, i) => (
          <div
            key={i}
            className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
            title={`Week of ${format(b.start, "MMM d")} — ${b.count}`}
          >
            <div
              className={clsx(
                "w-full rounded-[3px] min-h-[2px]",
                b.isNow ? "bg-accent" : b.count > 0 ? "bg-text/30" : "bg-text/[0.08]"
              )}
              style={{ height: `${Math.max(2, (b.count / peak) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className={clsx(EYEBROW, "flex justify-between mt-2")}>
        <span>{format(buckets[0].start, "MMM d")}</span>
        <span>This week</span>
      </div>
    </section>
  );
}

// Estimated 1RM over time, per tracked lift. This is the progression signal
// the app was collecting and never showing: top sets were written to each
// session, read back as a "last time" nudge, and otherwise discarded. A
// chart is also the only reason to bother logging a top set at all.
function StrengthTrend({
  sessions,
  benchmarks,
  profile,
}: {
  sessions: Session[];
  benchmarks: Benchmark[];
  profile: Profile | undefined;
}) {
  // Same merged timeline the Benchmarks page draws — tested maxes and
  // top-set estimates are one series, not two competing records.
  const series = mergedStrengthSeries(sessions, benchmarks);
  const lifts = Object.keys(series).filter((l) => series[l].length >= 2);
  const [selected, setSelected] = useState<string | null>(null);

  if (lifts.length === 0) {
    // Sparse on purpose — an empty chart frame would imply something broke.
    return (
      <section className="bg-bg-card rounded-2xl p-4">
        <div className={EYEBROW}>Strength trend</div>
        <p className="text-xs text-text-muted leading-relaxed mt-2.5">
          Log your top set on a bench, squat, deadlift, overhead press,
          pull-up or dip and this tracks your estimated max over time. Two
          sessions on the same lift and the line starts.
        </p>
      </section>
    );
  }

  const lift = selected && series[selected] ? selected : lifts[0];
  const points = series[lift];
  const values = points.map((p) => p.oneRm);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // Pad a flat series so a horizontal line sits mid-box instead of on an edge.
  const span = max - min || Math.max(1, max * 0.1);
  const lo = min - span * 0.25;
  const hi = max + span * 0.25;
  const W = 100;
  const H = 40;
  const coords = points.map((p, i) => ({
    x: points.length === 1 ? W / 2 : (i / (points.length - 1)) * W,
    y: H - ((p.oneRm - lo) / (hi - lo)) * H,
    source: p.source,
  }));
  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x} ${c.y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1].x} ${H} L${coords[0].x} ${H} Z`;
  const first = values[0];
  const last = values[values.length - 1];
  const delta = Math.round((last - first) * 10) / 10;
  const stored = profile?.maxes?.[lift as LiftId];
  const appMax =
    stored?.weight && stored.reps
      ? Math.round(estimateOneRm(stored.weight, stored.reps) * 10) / 10
      : null;

  return (
    <section className="bg-bg-card rounded-2xl p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className={EYEBROW}>Strength trend</span>
        <span
          className={clsx(
            "text-[11px] font-bold tabular-nums",
            delta > 0 ? "text-success" : delta < 0 ? "text-text-muted" : "text-text-dim"
          )}
        >
          {delta > 0 ? "+" : ""}
          {delta} over {points.length} sessions
        </span>
      </div>

      {/* The number the app prescribes against, not the newest raw point.
          Session estimates are step-capped on their way into profile.maxes,
          so the latest estimate can run ahead of it — printing that here
          would mean History and Benchmarks quoting different current maxes,
          which is the exact split this merge removes. */}
      <div className="flex items-baseline gap-2 mt-3">
        <span className={clsx(STAT, "text-[2rem] text-text")}>
          {appMax ?? last}
        </span>
        <span className={EYEBROW}>{appMax !== null ? "current est. 1RM" : "est. 1RM"}</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full h-24 mt-3 overflow-visible"
        aria-label={`${liftLabel(lift)} estimated one-rep max over time`}
      >
        <defs>
          <linearGradient id="strengthFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#strengthFill)" />
        <path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {/* Tested maxes get a dot; estimates are just the line. Both live on
            this axis, so the chart has to say which is which. */}
        {coords.map((c, i) =>
          c.source === "tested" ? (
            <circle key={i} cx={c.x} cy={c.y} r="2.5" fill="var(--accent)" vectorEffect="non-scaling-stroke" />
          ) : null
        )}
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r="2.5"
          fill="var(--accent)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className={clsx(EYEBROW, "flex justify-between mt-1")}>
        <span>{format(parseISO(points[0].date), "MMM d")}</span>
        <span>{format(parseISO(points[points.length - 1].date), "MMM d")}</span>
      </div>

      {lifts.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mt-4">
          {lifts.map((l) => (
            <button
              key={l}
              onClick={() => setSelected(l)}
              className={clsx(
                "text-[11px] font-medium px-3 py-1.5 rounded-full border",
                l === lift
                  ? "border-accent/60 bg-accent/10 text-text"
                  : "border-border-strong text-text-muted hover:text-text"
              )}
            >
              {liftLabel(l)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function ConsistencyCalendar({ sessions }: { sessions: Session[] }) {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState<Date>(startOfMonth(today));

  const byDate = new Map<string, Session>();
  for (const s of sessions) {
    if (!s.finishedAt) continue;
    if (!byDate.has(s.date)) byDate.set(s.date, s);
  }

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const rows: Date[][] = [];
  let cursor = gridStart;
  while (cursor <= monthEnd || rows.length < 5) {
    const week: Date[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(addDays(cursor, d));
    }
    rows.push(week);
    cursor = addDays(cursor, 7);
    if (rows.length >= 6) break;
  }

  const monthSessions = sessions.filter(
    (s) => s.finishedAt && isSameMonth(parseISO(s.date), viewMonth)
  );

  const canGoPrev = true;
  const canGoNext = viewMonth < startOfMonth(today);
  const isCurrentMonth = isSameMonth(viewMonth, today);

  return (
    <section>
      <div className="mb-3 space-y-2">
        <h2 className="text-[12px] tracking-normal text-text-dim font-medium">
          {monthSessions.length} session{monthSessions.length === 1 ? "" : "s"} this month
        </h2>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMonth((m) => addMonths(m, -1))}
              disabled={!canGoPrev}
              aria-label="Previous month"
              className="w-7 h-7 rounded-full border border-border-strong/50 text-text-muted flex items-center justify-center hover:border-text-dim disabled:opacity-30"
            >
              ‹
            </button>
            <div className="text-base font-medium tabular-nums min-w-[120px] text-center text-text">
              {format(viewMonth, "MMMM yyyy")}
            </div>
            <button
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              disabled={!canGoNext}
              aria-label="Next month"
              className="w-7 h-7 rounded-full border border-border-strong/50 text-text-muted flex items-center justify-center hover:border-text-dim disabled:opacity-30"
            >
              ›
            </button>
          </div>
          {!isCurrentMonth && (
            <button
              onClick={() => setViewMonth(startOfMonth(today))}
              className="text-[12px] tracking-normal text-accent font-medium hover:underline"
            >
              Today
            </button>
          )}
        </div>
      </div>
      <div className="border border-border-strong/40 bg-bg-elevated rounded-2xl p-3">
        <div className="grid grid-cols-7 gap-1">
          {DAY_LABELS_SHORT.map((d) => (
            <div
              key={d}
              className="text-[10px] tracking-normal text-text-dim text-center pb-1.5 font-medium"
            >
              {d[0]}
            </div>
          ))}
          {rows.flatMap((week, ri) =>
            week.map((date, di) => {
              const inMonth = isSameMonth(date, viewMonth);
              const isToday =
                format(date, "yyyy-MM-dd") === format(today, "yyyy-MM-dd");
              const inFuture = date > today;
              const dateStr = format(date, "yyyy-MM-dd");
              const dayNum = date.getDate();
              const session = byDate.get(dateStr);
              const color = session ? categoryColor(session.category) : null;
              const title = session
                ? `${session.name}${session.focusName ? ` · ${session.focusName}` : ""} · ${format(date, "EEE MMM d")}`
                : format(date, "EEE, MMM d");
              return (
                <Link
                  key={`${ri}-${di}`}
                  href={session?.id ? `/history/${session.id}` : "#"}
                  title={title}
                  className={clsx(
                    "aspect-square rounded-lg flex items-center justify-center text-[11px] tabular-nums font-medium transition-opacity border",
                    !inMonth && "opacity-25",
                    inFuture && !isToday && "opacity-20",
                    isToday && "ring-1 ring-accent",
                    !session && "pointer-events-none border-border-strong/30 text-text-dim",
                  )}
                  style={
                    session && color
                      ? {
                          background: color.soft,
                          borderColor: `color-mix(in oklab, ${color.solid} 35%, var(--border-strong))`,
                          color: color.solid,
                        }
                      : undefined
                  }
                >
                  {dayNum}
                </Link>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}

