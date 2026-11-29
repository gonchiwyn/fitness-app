"use client";

import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { format, parseISO } from "date-fns";
import clsx from "clsx";
import { db, getProfile, saveProfile } from "@/lib/db";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { EYEBROW, MODAL_BACKDROP, MODAL_PANEL, STAT } from "@/lib/ui";
import {
  LIFT_TO_BENCHMARK,
  liftLabel,
  maxesFromBenchmark,
  mergedStrengthSeries,
  type StrengthPoint,
} from "@/lib/progression";
import {
  BENCHMARK_META,
  BENCHMARK_TYPES,
  type Benchmark,
  type BenchmarkMeta,
  type BenchmarkType,
  type LiftId,
} from "@/lib/types";
import { estimateOneRm } from "@/lib/generator";

export default function BenchmarksPage() {
  const [logType, setLogType] = useState<BenchmarkType | null>(null);

  const all = useLiveQuery(async () => {
    return db.benchmarks.orderBy("date").reverse().toArray();
  }, []);

  // Finished sessions feed the estimated side of each strength timeline.
  const sessions = useLiveQuery(async () => {
    const s = await db.sessions.toArray();
    return s.filter((x) => x.finishedAt);
  }, [], []);

  // One timeline per lift, tests and top-set estimates on the same axis.
  const strength = mergedStrengthSeries(sessions ?? [], all ?? []);

  const profile = useLiveQuery(async () => db.profile.get("me"), []);
  /** The estimated 1RM the app is actually prescribing against right now. */
  const appMax = (liftId: string): number | null => {
    const m = profile?.maxes?.[liftId as LiftId];
    if (!m?.weight || !m.reps) return null;
    return estimateOneRm(m.weight, m.reps);
  };

  // Compute best + latest per type
  const byType = new Map<BenchmarkType, { best: Benchmark; latest: Benchmark; count: number; history: Benchmark[] }>();
  for (const b of all ?? []) {
    const meta = BENCHMARK_META[b.type];
    if (!meta) continue;
    const existing = byType.get(b.type);
    if (!existing) {
      byType.set(b.type, { best: b, latest: b, count: 1, history: [b] });
    } else {
      existing.count += 1;
      existing.history.push(b);
      const isBetter = meta.higherIsBetter ? b.value > existing.best.value : b.value < existing.best.value;
      if (isBetter) existing.best = b;
      if (b.date > existing.latest.date) existing.latest = b;
    }
  }

  const groups: { name: string; types: BenchmarkType[] }[] = [
    { name: "Hybrid", types: BENCHMARK_TYPES.filter((t) => BENCHMARK_META[t].group === "hybrid") },
    { name: "Strength", types: BENCHMARK_TYPES.filter((t) => BENCHMARK_META[t].group === "strength") },
    { name: "Power", types: BENCHMARK_TYPES.filter((t) => BENCHMARK_META[t].group === "power") },
    { name: "Endurance", types: BENCHMARK_TYPES.filter((t) => BENCHMARK_META[t].group === "endurance") },
  ].filter((g) => g.types.length > 0);

  return (
    <div className="max-w-3xl mx-auto px-5 py-6 space-y-6">
      <header>
        <div className="flex items-center gap-3 text-[12px] tracking-normal text-text-dim mb-3 font-medium">
          <Link href="/settings" className="hover:text-text">← Profile</Link>
        </div>
        <h1 className="text-[2rem] font-extrabold tracking-[-0.04em] leading-[1.02] text-text">
          Benchmarks
        </h1>
        <p className="text-text-muted text-sm mt-3 leading-relaxed">
          Track the tests that matter over time. Retest every 6-8 weeks. Without measurement, you&apos;re guessing.
        </p>
      </header>

      {groups.map((g) => (
        <section key={g.name} className="space-y-3">
          <h2 className="text-[11px] tracking-normal text-text-dim font-medium">
            {g.name}
          </h2>
          <div className="space-y-2">
            {g.types.map((t) => {
              const meta = BENCHMARK_META[t];
              const info = byType.get(t);
              // Lift whose estimated 1RM measures the same thing as this
              // benchmark, if any — bench / squat / deadlift / OHP.
              const liftId = Object.keys(LIFT_TO_BENCHMARK).find(
                (l) => LIFT_TO_BENCHMARK[l] === t
              );
              const series = liftId ? (strength[liftId] ?? []) : [];
              return (
                <button
                  key={t}
                  onClick={() => setLogType(t)}
                  className="w-full text-left bg-bg-elevated rounded-2xl p-4 hover:border-text-dim transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-text">{meta.label}</div>
                      <div className="text-xs text-text-dim mt-1 leading-relaxed">
                        {meta.description}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {info ? (
                        <>
                          <div className="text-2xl font-medium tracking-[-0.02em] text-text tabular-nums leading-none">
                            {formatBenchmarkValue(info.best.value, meta)}
                            {meta.format !== "duration" && (
                              <span className="text-[11px] tracking-normal text-text-dim ml-1.5 font-medium">
                                {meta.unit}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] tracking-normal text-text-dim mt-1.5 font-medium">
                            best · {format(parseISO(info.best.date), "MMM d")}
                          </div>
                        </>
                      ) : (
                        <span className="text-[11px] tracking-normal text-text-dim font-medium">
                          not tested
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Tested maxes and top-set estimates on one line. They
                      used to be two unconnected records of the same lift —
                      this page showed only what you tested, History showed
                      only what was inferred, and neither mentioned the
                      other. */}
                  {series.length >= 2 && (
                    <div className="mt-3 pt-3 border-t border-border-strong/30">
                      <StrengthSparkline points={series} />
                      <div className="flex items-center justify-between mt-2">
                        <span className={EYEBROW}>
                          {series.filter((p) => p.source === "tested").length} tested ·{" "}
                          {series.filter((p) => p.source === "estimated").length} estimated
                        </span>
                        {/* The operative number, not the last point on the
                            line. Session estimates are step-capped before
                            they reach profile.maxes, so the newest raw
                            estimate can sit above what the app actually
                            prescribes against — printing the raw one here
                            would recreate the two-numbers problem this
                            merge exists to kill. */}
                        {liftId && appMax(liftId) !== null && (
                          <span className="text-[11px] text-text-muted font-medium tabular-nums">
                            app uses {appMax(liftId)}
                            {meta.unit}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {series.length < 2 && info && info.count > 1 && (
                    <div className="text-[10px] text-text-dim mt-3 pt-3 border-t border-border-strong/30 leading-relaxed">
                      Latest: {formatBenchmarkValue(info.latest.value, meta)}{meta.format !== "duration" ? meta.unit : ""} on {format(parseISO(info.latest.date), "MMM d")}
                      {info.count > 2 && ` · ${info.count} tests logged`}
                    </div>
                  )}

                  {/* Never tested, but the app has inferred a number from
                      your training — say so rather than claiming nothing is
                      known. This is the figure driving your weight targets. */}
                  {!info && series.length > 0 && (
                    <div className="text-[10px] text-text-dim mt-3 pt-3 border-t border-border-strong/30 leading-relaxed">
                      Estimated {series[series.length - 1].oneRm}{meta.unit} from your{" "}
                      {liftId ? liftLabel(liftId).toLowerCase() : "lift"} top sets. Test it
                      to replace the estimate.
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {logType && (
        <LogModal
          type={logType}
          onClose={() => setLogType(null)}
          onLogged={() => setLogType(null)}
        />
      )}
    </div>
  );
}

// Compact timeline for one lift. Tested points are drawn as filled dots so
// a real attempt is visually distinct from an inferred one — the whole reason
// to put both on the same axis is that you can tell them apart.
function StrengthSparkline({ points }: { points: StrengthPoint[] }) {
  const values = points.map((p) => p.oneRm);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, max * 0.1);
  const lo = min - span * 0.3;
  const hi = max + span * 0.3;
  const W = 100;
  const H = 24;
  const coords = points.map((p, i) => ({
    x: points.length === 1 ? W / 2 : (i / (points.length - 1)) * W,
    y: H - ((p.oneRm - lo) / (hi - lo)) * H,
    source: p.source,
  }));
  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x} ${c.y}`).join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="w-full h-10 overflow-visible"
      aria-hidden
    >
      <path
        d={line}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {coords.map((c, i) =>
        c.source === "tested" ? (
          <circle
            key={i}
            cx={c.x}
            cy={c.y}
            r="2.5"
            fill="var(--accent)"
            vectorEffect="non-scaling-stroke"
          />
        ) : null
      )}
    </svg>
  );
}

function LogModal({
  type,
  onClose,
  onLogged,
}: {
  type: BenchmarkType;
  onClose: () => void;
  onLogged: () => void;
}) {
  useBodyScrollLock(true);
  const meta = BENCHMARK_META[type];
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const parsed = parseBenchmarkInput(value, meta);
  const canSave = parsed !== null && parsed > 0 && !saving;

  const save = async () => {
    if (parsed === null || parsed <= 0) return;
    setSaving(true);
    const today = format(new Date(), "yyyy-MM-dd");
    await db.benchmarks.add({
      date: today,
      type,
      value: parsed,
      notes: notes.trim() || undefined,
    });
    // A tested max is the best evidence the app will ever get about what you
    // can lift, and until now it went into the benchmarks table and stopped
    // there — profile.maxes, which every weight target is derived from, was
    // never told. You could test a 110kg bench and keep being prescribed
    // percentages of the 80 you typed during onboarding.
    const profile = await getProfile();
    const nextMaxes = maxesFromBenchmark(type, parsed, profile);
    if (nextMaxes) await saveProfile({ maxes: nextMaxes });
    setSaving(false);
    onLogged();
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
            <div className={EYEBROW}>New benchmark</div>
            <h3 className="text-xl font-bold tracking-[-0.025em] text-text mt-1.5">
              {meta.label}
            </h3>
          </div>
          <button onClick={onClose} className="text-text-dim text-2xl leading-none hover:text-text" aria-label="Close">×</button>
        </div>
        <p className="text-sm text-text-muted mb-5 leading-relaxed">{meta.description}</p>

        <div className="space-y-3">
          {meta.format === "duration" ? (
            // Split duration input: separate min / sec (and optional hr) fields
            // that each open a plain numeric keypad on mobile. The old single
            // "mm:ss" text input needed a colon key, which the iOS numeric
            // keypad doesn't carry — users couldn't actually type the value.
            <DurationInput value={value} onChange={setValue} />
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Value"
                autoFocus
                className="flex-1 h-12 px-4 bg-transparent border border-border-strong/40 rounded-full text-center text-base tabular-nums focus:outline-none focus:border-accent/60 placeholder:text-text-dim"
              />
              <span className="text-[12px] tracking-normal text-text-dim font-medium">
                {meta.unit}
              </span>
            </div>
          )}
          {meta.format === "duration" && parsed !== null && parsed > 0 && (
            <div className="text-center text-[12px] tracking-normal text-text-dim font-medium tabular-nums">
              = {formatDuration(parsed)}
            </div>
          )}

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional) — how it felt, conditions, etc."
            rows={2}
            className="w-full p-3.5 bg-transparent border border-border-strong/40 rounded-xl text-sm leading-relaxed focus:outline-none focus:border-accent/60 placeholder:text-text-dim"
          />

          <button
            onClick={save}
            disabled={!canSave}
            className={clsx(
              "w-full h-12 rounded-full font-semibold text-sm transition-colors",
              canSave
                ? "bg-action text-action-text hover:opacity-90"
                : "bg-transparent border border-border-strong/40 text-text-dim"
            )}
          >
            Save benchmark
          </button>
        </div>
      </div>
    </div>
  );
}

// Dedicated duration input: three number fields (hr / min / sec) that each
// open the plain numeric keypad on mobile. Hour defaults hidden, revealed by
// a tiny "+ hr" link so short-duration benchmarks (5k, plank) stay two fields.
// Composes a canonical "h:mm:ss" (or "mm:ss") string back up to the parent so
// the rest of the save pipeline stays unchanged.
function DurationInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  // Parse the incoming canonical string into field values (empty when zero).
  const parts = value.split(":").map((p) => p.trim());
  const hasHour = parts.length === 3;
  const initH = hasHour ? parts[0] : "";
  const initM = hasHour ? parts[1] : parts[0] ?? "";
  const initS = hasHour ? parts[2] : parts[1] ?? "";
  const [showHour, setShowHour] = useState(hasHour);

  const emit = (h: string, m: string, s: string) => {
    const hN = h.trim();
    const mN = m.trim();
    const sN = s.trim();
    if (!hN && !mN && !sN) {
      onChange("");
      return;
    }
    if (hN) {
      onChange(`${hN || 0}:${(mN || "0").padStart(2, "0")}:${(sN || "0").padStart(2, "0")}`);
    } else {
      onChange(`${mN || 0}:${(sN || "0").padStart(2, "0")}`);
    }
  };

  const clamp = (v: string, max: number) => {
    // Only digits, no leading minus etc. Cap at max to keep users honest
    // (60s should go into minutes, not sit as "60" in the seconds field).
    const digits = v.replace(/[^0-9]/g, "");
    if (digits === "") return "";
    const n = Math.min(Number(digits), max);
    return String(n);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-center gap-1.5">
        {showHour && (
          <>
            <NumField
              value={initH}
              onChange={(v) => emit(clamp(v, 99), initM, initS)}
              label="hr"
              autoFocus
            />
            <span className="text-2xl text-text-dim font-light leading-none pb-1">:</span>
          </>
        )}
        <NumField
          value={initM}
          onChange={(v) => emit(initH, clamp(v, showHour ? 59 : 999), initS)}
          label="min"
          autoFocus={!showHour}
        />
        <span className="text-2xl text-text-dim font-light leading-none pb-1">:</span>
        <NumField
          value={initS}
          onChange={(v) => emit(initH, initM, clamp(v, 59))}
          label="sec"
        />
      </div>
      {!showHour && (
        <div className="text-center">
          <button
            onClick={() => setShowHour(true)}
            className="text-[11px] tracking-normal text-text-dim hover:text-text font-medium"
          >
            + add hours
          </button>
        </div>
      )}
    </div>
  );
}

function NumField({
  value,
  onChange,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        autoFocus={autoFocus}
        className="w-20 h-14 bg-transparent border border-border-strong/40 rounded-xl text-center text-2xl font-medium tabular-nums focus:outline-none focus:border-accent/60 placeholder:text-text-dim"
      />
      <span className="text-[10px] tracking-normal text-text-dim font-medium mt-1">
        {label}
      </span>
    </div>
  );
}

// Display a stored benchmark value. Duration types are stored as seconds and
// shown as mm:ss (or h:mm:ss over an hour). Everything else is a plain number.
function formatBenchmarkValue(value: number, meta: BenchmarkMeta): string {
  if (meta.format === "duration") return formatDuration(value);
  return String(value);
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(sec)}`;
  return `${m}:${pad(sec)}`;
}

// Parse input for a benchmark. Duration types accept "mm:ss", "h:mm:ss", or a
// bare integer (interpreted as seconds). Everything else parses as a number.
// Returns null if the input is unparseable or malformed.
function parseBenchmarkInput(raw: string, meta: BenchmarkMeta): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (meta.format === "duration") {
    if (trimmed.includes(":")) {
      const parts = trimmed.split(":").map((p) => p.trim());
      if (parts.length < 2 || parts.length > 3) return null;
      if (!parts.every((p) => /^\d+$/.test(p))) return null;
      const nums = parts.map(Number);
      if (parts.length === 2) {
        const [m, s] = nums;
        if (s >= 60) return null;
        return m * 60 + s;
      }
      const [h, m, s] = nums;
      if (m >= 60 || s >= 60) return null;
      return h * 3600 + m * 60 + s;
    }
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  const n = parseFloat(trimmed);
  return Number.isNaN(n) ? null : n;
}
