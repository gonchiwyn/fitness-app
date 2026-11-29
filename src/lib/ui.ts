// Shared type roles.
//
// These are Tailwind utility strings rather than CSS classes in globals.css.
// Plain `.class { }` rules written in that file do not survive Tailwind 4's
// build — the palette custom properties come through, element selectors and
// @supports blocks come through, but bare class selectors are dropped from
// the emitted stylesheet. Rather than fight the toolchain with @utility or a
// plugin, the roles live here as strings: they compose with clsx, they can be
// overridden per use (a category-tinted eyebrow just appends a text colour),
// and they can't silently vanish.
//
// The point of having them at all: the old screens were a single font weight
// at every size, so hierarchy came only from point size and everything read
// flat. Whoop, Oura and Nike all lean on weight CONTRAST instead — a heavy
// display numeral against a small, wide, quiet label. These are that pair.

/** Small all-caps label. The quiet half. */
export const EYEBROW =
  "text-[10px] font-semibold tracking-[0.14em] uppercase text-text-dim leading-none";

/** Display numeral. The loud half. Tabular so digits don't jitter as values
 *  change, tight so big numbers hold together. */
export const STAT =
  "font-extrabold tracking-[-0.04em] tabular-nums leading-[0.9]";

// ---------------------------------------------------------------------------
// Modal shell
//
// Eight modals had the same two class strings copy-pasted, which is how the
// radius and border drifted between them. Defined once here.
//
// On a phone these are bottom sheets, so the panel goes full-bleed with only
// its top corners rounded — a floating rounded rectangle with a gap under it
// is a desktop dialog wearing a phone costume. The hairline border is gone:
// surfaces separate by value against the backdrop, and an outline on top of
// a blur just muddies the edge.

export const MODAL_BACKDROP =
  "fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 flex items-end sm:items-center justify-center sm:p-4";

// The `before:` rules draw the grab handle every bottom sheet is expected to
// have — phone only, since on desktop it's a centred dialog and a handle
// would be a lie about what you can drag.
export const MODAL_PANEL =
  "bg-bg-elevated rounded-t-3xl sm:rounded-3xl p-5 pb-7 sm:pb-5 w-full sm:max-w-md max-h-[88vh] overflow-y-auto " +
  "before:content-[''] before:block before:w-10 before:h-1 before:rounded-full before:bg-text/20 before:mx-auto before:mb-4 sm:before:hidden";
