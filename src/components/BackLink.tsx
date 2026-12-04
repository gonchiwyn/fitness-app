"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";

/**
 * A back control that actually goes back.
 *
 * Every "←" in the app was a Link to a hardcoded destination, which is only
 * right when you arrived by the one route its author imagined. Open a workout
 * from Plan and "← Home" sent you to Home; open a block from Home's
 * end-of-block card and "← Blocks" sent you to a catalogue you were never on.
 * The label was a guess about where you'd been.
 *
 * The label is now just "Back", which is true wherever you came from — the
 * old labels were naming a destination the control couldn't actually
 * guarantee. `fallback` is where it goes when this tab has no in-app history
 * to pop: a cold launch straight onto a deep link, where router.back() would
 * walk out of the app entirely.
 *
 * Depth is tracked per tab in sessionStorage by NavHistory, incremented on
 * each in-app navigation and decremented here, so backing all the way out to
 * the entry page leaves depth at 0 and the next press uses the fallback.
 */
export const NAV_DEPTH_KEY = "outwork:navDepth";
/** Set just before router.back() so NavHistory doesn't count the resulting
 *  pathname change as forward movement — otherwise every back decremented
 *  the depth and the landing page immediately put it back, the counter never
 *  fell, and backing out to the entry page would still try to pop. */
export const NAV_BACK_FLAG = "outwork:navBack";

export function readNavDepth(): number {
  try {
    return Number(sessionStorage.getItem(NAV_DEPTH_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

export default function BackLink({
  fallback,
  className,
}: {
  /** Where to go when there's nothing to pop. */
  fallback: string;
  className?: string;
}) {
  const router = useRouter();
  return (
    <button
      onClick={() => {
        const depth = readNavDepth();
        if (depth > 0) {
          try {
            sessionStorage.setItem(NAV_DEPTH_KEY, String(depth - 1));
            sessionStorage.setItem(NAV_BACK_FLAG, "1");
          } catch {
            // Private mode: back still works, the counter just won't stick.
          }
          router.back();
        } else {
          router.push(fallback);
        }
      }}
      className={clsx("hover:text-text transition-colors", className)}
    >
      ← Back
    </button>
  );
}
