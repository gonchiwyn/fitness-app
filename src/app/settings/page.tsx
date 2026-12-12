"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import clsx from "clsx";
import { db, getProfile, loadPersonalSeed, resetToBlank, saveProfile, parseExport, importExport } from "@/lib/db";
import { applyTheme, getStoredTheme, type ThemeChoice } from "@/lib/theme";
import {
  CORE_FOCUS_DESCRIPTIONS,
  CORE_FOCUS_LABELS,
  EQUIPMENT_PRESET_LABELS,
  EQUIPMENT_PRESETS,
  GOAL_LABELS,
  GOALS,
  REHAB_ZONE_LABELS,
  TRACKED_LIFTS,
  type CoreFocus,
  type EquipmentPreset,
  type Goal,
  type LiftId,
  type Profile,
  type RehabZone,
} from "@/lib/types";

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  // Theme lives in localStorage, not the profile — it's a per-device display
  // preference, and it has to be readable by the pre-paint boot script which
  // runs long before IndexedDB is open.
  const [theme, setTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    getProfile().then(setProfile);
    setTheme(getStoredTheme());
  }, []);

  const pickTheme = (choice: ThemeChoice) => {
    setTheme(choice);
    applyTheme(choice);
  };

  const update = async (changes: Partial<Profile>) => {
    if (!profile) return;
    setSaving(true);
    const next = { ...profile, ...changes };
    setProfile(next);
    await saveProfile(changes);
    setSaving(false);
  };

  const toggleGoal = (g: Goal) => {
    if (!profile) return;
    const cur = new Set(profile.goals ?? []);
    if (cur.has(g)) cur.delete(g);
    else cur.add(g);
    update({ goals: Array.from(cur) });
  };

  const setMax = (id: LiftId, weight: number | undefined, reps: number | undefined) => {
    if (!profile) return;
    const next = { ...(profile.maxes ?? {}) };
    if (!weight && !reps) {
      delete next[id];
    } else {
      next[id] = { weight: weight ?? 0, reps: reps ?? 1 };
    }
    update({ maxes: next });
  };

  const setRunBenchmark = (changes: { distanceKm?: number; timeMinutes?: number }) => {
    if (!profile) return;
    const next = {
      distanceKm: profile.runBenchmark?.distanceKm ?? 0,
      timeMinutes: profile.runBenchmark?.timeMinutes ?? 0,
      ...changes,
    };
    if (!next.distanceKm && !next.timeMinutes) update({ runBenchmark: undefined });
    else update({ runBenchmark: next });
  };

  const wipeData = async () => {
    if (!confirm("Delete ALL workout history? This cannot be undone.")) return;
    await db.sessions.clear();
    alert("Wiped.");
  };

  const wipeProfile = async () => {
    if (!confirm("Reset your profile to defaults? Workout history will be kept.")) return;
    await db.profile.clear();
    location.reload();
  };

  const wipeEverything = async () => {
    if (!confirm("Reset to a blank slate? Deletes profile, plan, sessions, benchmarks. Cannot be undone.")) return;
    await resetToBlank();
    location.reload();
  };

  const loadGonzalo = async () => {
    if (!confirm("Load the dev seed profile? Overwrites your current profile + weekly plan.")) return;
    await loadPersonalSeed();
    location.reload();
  };

  // Delete every unfinished draft so the next time you open that day, the
  // workout gets generated fresh from the current templates. Use after a
  // template update to force previously-peeked days to refresh.
  const clearFutureDrafts = async () => {
    const all = await db.sessions.toArray();
    const drafts = all.filter((s) => !s.finishedAt);
    if (drafts.length === 0) {
      alert("No draft workouts to clear.");
      return;
    }
    if (!confirm(`Clear ${drafts.length} draft workout(s)? Next time you open those days, they regenerate from the latest templates. Finished sessions are untouched.`)) return;
    for (const d of drafts) if (d.id !== undefined) await db.sessions.delete(d.id);
    alert(`Cleared ${drafts.length} drafts.`);
  };

  // Export everything as a single JSON. On mobile PWAs, the Web Share API
  // hands the payload to the OS share sheet (AirDrop, Notes, email) so you
  // can move it off the phone. Falls back to clipboard + download.
  // Restore from a file written by Export. The only route between two
  // devices and the only way back from a cleared browser — everything lives
  // in this device's IndexedDB and there is no server copy.
  const importRef = useRef<HTMLInputElement>(null);
  const importData = async (file: File) => {
    let parsed;
    try {
      parsed = parseExport(await file.text());
    } catch (e) {
      alert(e instanceof Error ? e.message : "Couldn't read that file.");
      return;
    }
    const when = new Date(parsed.exportedAt).toLocaleDateString();
    const n = parsed.sessions?.length ?? 0;
    if (
      !confirm(
        `Restore the backup from ${when}? It has ${n} session${n === 1 ? "" : "s"}.\n\n` +
          `This REPLACES everything currently on this device — sessions, plan, benchmarks and profile. It can't be undone.`
      )
    )
      return;
    try {
      const summary = await importExport(parsed);
      alert(
        `Restored ${summary.sessions} sessions, ${summary.benchmarks} benchmarks` +
          `${summary.completedBlocks ? `, ${summary.completedBlocks} finished blocks` : ""}.`
      );
      // Everything on screen is driven by live queries over the tables we
      // just swapped out; a reload is the honest way to resync all of it.
      window.location.reload();
    } catch {
      alert("The restore failed partway. Your data may be incomplete — try the file again.");
    }
  };

  const exportData = async () => {
    const [
      sessions,
      weeklyPlan,
      benchmarks,
      weeklyReviews,
      weekOverrides,
      profileRow,
      completedBlocks,
    ] = await Promise.all([
      db.sessions.toArray(),
      db.weeklyPlan.toArray(),
      db.benchmarks.toArray(),
      db.weeklyReviews.toArray(),
      db.weekOverrides.toArray(),
      db.profile.toArray(),
      // Was missing from the export, so every finished block vanished on a
      // restore — the Profile badges and the block history with it.
      db.completedBlocks.toArray(),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: profileRow[0],
      sessions: sessions.filter((s) => s.finishedAt),
      weeklyPlan: weeklyPlan[0],
      weekOverrides,
      benchmarks,
      weeklyReviews,
      completedBlocks,
    };
    const text = JSON.stringify(payload, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `outwork-export-${stamp}.json`;

    // Web Share on iOS Safari can send a File to AirDrop / Mail / Notes.
    try {
      const file = new File([text], filename, { type: "application/json" });
      const nav = navigator as Navigator & {
        canShare?: (data: { files: File[] }) => boolean;
      };
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: "Outwork export" });
        return;
      }
    } catch {
      // fall through to clipboard/download
    }

    // Clipboard fallback (works on desktop + iOS Safari on user gesture).
    try {
      await navigator.clipboard.writeText(text);
      alert(`${payload.sessions.length} sessions + profile copied to clipboard.`);
      return;
    } catch {
      // fall through to download
    }

    // Last resort — trigger a download.
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10 text-text-muted text-center">
        Loading…
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-5 py-6 space-y-8">
      <header>
        <h1 className="text-[2rem] font-extrabold tracking-[-0.04em] leading-[1.02] text-text">
          Profile
        </h1>
      </header>

      {!profile.onboarded && (
        <Link
          href="/onboarding"
          className="block bg-gradient-to-br from-accent/20 to-accent/5 border border-accent/30 rounded-2xl p-4"
        >
          <div className="text-xs tracking-normal text-accent font-semibold">
            Complete onboarding
          </div>
          <div className="text-sm text-text-muted mt-1">
            Get personalized load suggestions and injury-aware swaps →
          </div>
        </Link>
      )}

      <Link
        href="/benchmarks"
        className="block bg-bg-card border border-border rounded-2xl p-4 hover:border-accent/40 transition-colors"
      >
        <div className="text-xs tracking-normal text-text-dim font-semibold">
          Benchmarks →
        </div>
        <div className="text-sm text-text-muted mt-1">
          Track 1RMs, dead hang, jumps, Cooper run. Retest every 6-8 weeks to know if the work is working.
        </div>
      </Link>

      <Section title="Strength maxes">
        <p className="text-sm text-text-muted -mt-2">
          Weight × reps. We estimate 1RM (Epley) and prescribe loads as a % of that.
        </p>
        <div className="space-y-2">
          {TRACKED_LIFTS.map(({ id, label }) => {
            const cur = profile.maxes?.[id];
            const oneRm = cur?.weight && cur?.reps
              ? Math.round(cur.weight * (1 + cur.reps / 30) * 10) / 10
              : null;
            return (
              <div key={id} className="bg-bg-card border border-border rounded-xl p-4">
                <div className="text-sm font-medium mb-2 flex items-center justify-between">
                  <span>{label}</span>
                  {oneRm !== null && (
                    <span className="text-xs text-accent font-mono">
                      1RM ≈ {oneRm}{profile.units}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <NumField
                    value={cur?.weight}
                    onChange={(v) => setMax(id, v, cur?.reps)}
                    placeholder={profile.units}
                    step={2.5}
                  />
                  <span className="text-text-dim">×</span>
                  <NumField
                    value={cur?.reps}
                    onChange={(v) => setMax(id, cur?.weight, v)}
                    placeholder="reps"
                    step={1}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Running benchmark">
        <p className="text-sm text-text-muted -mt-2">
          A recent solid effort. Used to set Zone 2 and VO2 max paces.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Distance (km)">
            <NumField
              value={profile.runBenchmark?.distanceKm}
              onChange={(v) => setRunBenchmark({ distanceKm: v ?? 0 })}
              placeholder="10"
              step={0.5}
            />
          </Field>
          <Field label="Time (minutes)">
            <NumField
              value={profile.runBenchmark?.timeMinutes}
              onChange={(v) => setRunBenchmark({ timeMinutes: v ?? 0 })}
              placeholder="50"
              step={0.5}
            />
          </Field>
        </div>
      </Section>

      <Section title="How you train">
        <p className="text-sm text-text-muted -mt-2">
          What&apos;s nagging now, how the core block runs, and spine-friendly
          intensity caps. All feed the generator.
        </p>

        <div>
          <div className="text-[11px] tracking-normal text-text-dim font-medium mb-2">
            Current concerns
          </div>
          <p className="text-xs text-text-dim -mt-1 mb-2">
            Only tick what&apos;s bothering you now. Ticks trigger swaps; untick when it heals.
          </p>
          <div className="space-y-2">
            {(["shoulder", "knee", "elbow", "hip", "neck", "lower_back"] as RehabZone[]).map((zone) => {
              const active = (profile.activeConcerns ?? []).includes(zone);
              return (
                <button
                  key={zone}
                  onClick={() => {
                    const cur = new Set(profile.activeConcerns ?? []);
                    if (cur.has(zone)) cur.delete(zone);
                    else cur.add(zone);
                    update({ activeConcerns: Array.from(cur) });
                  }}
                  className={clsx(
                    "w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between",
                    active ? "bg-accent/10 border-accent/40" : "bg-bg-card border-border"
                  )}
                >
                  <span className="font-medium">{REHAB_ZONE_LABELS[zone]}</span>
                  <Check active={active} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4">
          <div className="text-[11px] tracking-normal text-text-dim font-medium mb-2">
            Core block focus
          </div>
          <div className="space-y-2">
            {(["off", "protection", "aesthetic", "both"] as CoreFocus[]).map((c) => {
              const active = (profile.coreFocus ?? "protection") === c;
              return (
                <button
                  key={c}
                  onClick={() => update({ coreFocus: c })}
                  className={clsx(
                    "w-full text-left p-4 rounded-xl border transition-colors",
                    active ? "bg-accent/10 border-accent/40" : "bg-bg-card border-border"
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{CORE_FOCUS_LABELS[c]}</div>
                      <div className="text-xs text-text-dim mt-0.5">{CORE_FOCUS_DESCRIPTIONS[c]}</div>
                    </div>
                    <Check active={active} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2">
          <div className="text-[11px] tracking-normal text-text-dim font-medium mb-2">
            Chronic lumbar care
          </div>
          <button
            onClick={() => update({ chronicLumbarCare: !profile.chronicLumbarCare })}
            className={clsx(
              "w-full text-left p-4 rounded-xl border transition-colors flex items-center justify-between",
              profile.chronicLumbarCare ? "bg-accent/10 border-accent/40" : "bg-bg-card border-border"
            )}
          >
            <div>
              <div className="font-medium">{profile.chronicLumbarCare ? "On" : "Off"}</div>
              <div className="text-xs text-text-dim mt-0.5">
                Caps hinge/squat intensity at ~78% 1RM, adds glute activation to warmup.
              </div>
            </div>
            <Check active={profile.chronicLumbarCare ?? false} />
          </button>
        </div>
      </Section>

      <CollapsibleSection
        title="Preferences"
        hint="Equipment default and goal bias — set once, rarely changes."
      >
      <Section title="Default equipment">
        <p className="text-sm text-text-muted -mt-2">
          Your usual setup. Workouts adapt to this; you can override per-session.
        </p>
        <div className="space-y-2">
          {EQUIPMENT_PRESETS.filter((p) => p !== "custom").map((p) => {
            const active = (profile.defaultEquipment ?? "full_gym") === p;
            return (
              <button
                key={p}
                onClick={() => update({ defaultEquipment: p as EquipmentPreset })}
                className={clsx(
                  "w-full text-left p-4 rounded-xl border transition-colors flex items-center justify-between",
                  active ? "bg-accent/10 border-accent/40" : "bg-bg-card border-border"
                )}
              >
                <span className="font-medium">{EQUIPMENT_PRESET_LABELS[p]}</span>
                <Check active={active} />
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Goals">
        <p className="text-sm text-text-muted -mt-2">Biases which template variant gets picked per category.</p>
        <div className="space-y-2">
          {GOALS.map((g) => {
            const active = (profile.goals ?? []).includes(g);
            return (
              <button
                key={g}
                onClick={() => toggleGoal(g)}
                className={clsx(
                  "w-full text-left p-4 rounded-xl border flex items-center justify-between",
                  active ? "bg-accent/10 border-accent/40" : "bg-bg-card border-border"
                )}
              >
                <span className="font-medium">{GOAL_LABELS[g]}</span>
                <Check active={active} />
              </button>
            );
          })}
        </div>
      </Section>

      </CollapsibleSection>

      <Section title="Appearance">
        <div className="grid grid-cols-3 gap-2">
          {([
            { v: "dark" as ThemeChoice, label: "Dark" },
            { v: "light" as ThemeChoice, label: "Light" },
            { v: "system" as ThemeChoice, label: "System" },
          ]).map((o) => (
            <button
              key={o.v}
              onClick={() => pickTheme(o.v)}
              className={clsx(
                "h-11 rounded-xl border text-sm font-medium transition-colors",
                theme === o.v
                  ? "border-accent/60 bg-text/5 text-text"
                  : "border-border-strong/40 text-text-muted hover:border-text-dim hover:text-text"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-text-dim">
          Dark is the default. System follows your phone&apos;s light/dark setting.
        </p>
      </Section>

      {/* Surfaced, not hidden behind the dev gate. This is the only way to
          move to a new phone or recover from a cleared browser — burying it
          under five taps on a section called "Advanced" meant nobody would
          find it until after they needed it. */}
      <Section title="Backup">
        <p className="text-sm text-text-muted -mt-2 leading-relaxed">
          Your training lives only on this device. Save a file before you
          change phones — and keep one somewhere safe.
        </p>
        <button
          onClick={exportData}
          className="w-full h-12 rounded-xl bg-action text-action-text font-semibold hover:opacity-90 transition-colors"
        >
          Save a backup
        </button>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Clear the input so picking the same file twice still fires.
            e.target.value = "";
            if (f) importData(f);
          }}
        />
        <button
          onClick={() => importRef.current?.click()}
          className="w-full h-12 rounded-xl border border-border-strong text-text-muted font-medium hover:text-text transition-colors"
        >
          Restore from a backup
        </button>
      </Section>

      <Section title="Data">
        <p className="text-sm text-text-muted -mt-2">
          Everything lives on this device. No accounts, no cloud, no tracking.
        </p>
        <button
          onClick={wipeProfile}
          className="w-full h-12 rounded-xl border border-border text-text-muted font-medium"
        >
          Reset profile
        </button>
        <button
          onClick={wipeData}
          className="w-full h-12 rounded-xl border border-danger/40 text-danger font-semibold hover:bg-danger/10"
        >
          Erase all workout history
        </button>
      </Section>

      <DevToolsSection
        clearFutureDrafts={clearFutureDrafts}
        loadGonzalo={loadGonzalo}
        wipeEverything={wipeEverything}
      />

      <div className="text-xs text-text-dim text-center pt-4">
        {saving ? "Saving…" : "Saved"} · v0.2
      </div>
    </div>
  );
}

// Dev tools gated behind a 5-tap on the version line. Keeps the Settings page
// looking shippable instead of flagged with internal plumbing on every open.
function DevToolsSection({
  clearFutureDrafts,
  loadGonzalo,
  wipeEverything,
}: {
  clearFutureDrafts: () => void;
  loadGonzalo: () => void;
  wipeEverything: () => void;
}) {
  const [tapCount, setTapCount] = useState(0);
  const unlocked = tapCount >= 5;
  return (
    <Section title={unlocked ? "Dev tools" : "Advanced"}>
      {!unlocked && (
        <button
          onClick={() => setTapCount((n) => n + 1)}
          className="text-xs text-text-dim hover:text-text-muted"
        >
          {tapCount === 0
            ? "Tap 5 times to reveal dev tools."
            : `${5 - tapCount} more…`}
        </button>
      )}
      {unlocked && (
        <>
          <button
            onClick={clearFutureDrafts}
            className="w-full h-12 rounded-xl border border-border text-text-muted font-medium"
          >
            Clear all draft workouts
          </button>
          <button
            onClick={loadGonzalo}
            className="w-full h-12 rounded-xl border border-border text-text-muted font-medium"
          >
            Load dev seed profile
          </button>
          <button
            onClick={wipeEverything}
            className="w-full h-12 rounded-xl border border-danger/40 text-danger font-semibold hover:bg-danger/10"
          >
            Reset to blank slate
          </button>
        </>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs tracking-normal text-text-dim font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// Static fields you don't touch often (basics, history, goals text). Closed
// by default so the Settings page foregrounds the controls you actually use.
function CollapsibleSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-baseline justify-between text-left"
      >
        <div>
          <h2 className="text-xs tracking-normal text-text-dim font-semibold">
            {title}
          </h2>
          {hint && !open && (
            <p className="text-[11px] text-text-dim mt-0.5">{hint}</p>
          )}
        </div>
        <span className="text-text-dim text-xs">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="space-y-3">{children}</div>}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] tracking-normal text-text-dim font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

function NumField({
  value,
  onChange,
  placeholder,
  step = 0.5,
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder: string;
  step?: number;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      step={step}
      placeholder={placeholder}
      className="w-full h-12 px-3 bg-bg border border-border rounded-xl text-center tabular-nums focus:outline-none focus:border-accent"
    />
  );
}

function Check({ active }: { active: boolean }) {
  return (
    <div
      className={clsx(
        "w-5 h-5 rounded border-2 flex items-center justify-center",
        active ? "bg-accent border-accent" : "border-border"
      )}
    >
      {active && (
        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" className="w-3 h-3">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      )}
    </div>
  );
}
