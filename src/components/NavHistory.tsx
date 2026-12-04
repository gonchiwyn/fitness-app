"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { NAV_BACK_FLAG, NAV_DEPTH_KEY, readNavDepth } from "./BackLink";

/**
 * Counts in-app navigations for this tab so BackLink knows whether there is
 * anything to go back to. Renders nothing.
 *
 * The first pathname of a session is the entry page and must not count — at
 * that point history holds one entry and going back leaves the app.
 */
export default function NavHistory() {
  const pathname = usePathname();
  useEffect(() => {
    try {
      const seen = sessionStorage.getItem("outwork:navSeen");
      if (!seen) {
        sessionStorage.setItem("outwork:navSeen", pathname);
        sessionStorage.setItem(NAV_DEPTH_KEY, "0");
        return;
      }
      if (seen === pathname) return;
      sessionStorage.setItem("outwork:navSeen", pathname);
      // Arrived here by going back: BackLink already adjusted the depth.
      if (sessionStorage.getItem(NAV_BACK_FLAG)) {
        sessionStorage.removeItem(NAV_BACK_FLAG);
        return;
      }
      sessionStorage.setItem(NAV_DEPTH_KEY, String(readNavDepth() + 1));
    } catch {
      // Blocked storage: BackLink falls back to its hardcoded destination.
    }
  }, [pathname]);
  return null;
}
