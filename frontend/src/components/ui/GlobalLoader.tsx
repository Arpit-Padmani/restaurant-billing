import { useEffect, useState } from "react";
import { useApiLoading } from "../../api/loading";
import { Spinner } from "./Spinner";

/**
 * Automatic global loader driven by Axios interceptors.
 * - Top progress bar for any active request (GET / POST / PUT / PATCH / DELETE).
 * - Centered screen overlay loader for write mutations only (POST / PUT / PATCH / DELETE),
 *   so page GET refreshes show only a single inline page spinner without duplicate overlays.
 */
export function GlobalLoader() {
  const { pending, mutating, label } = useApiLoading();
  const [showBar, setShowBar] = useState(false);
  const showCenter = mutating > 0;

  useEffect(() => {
    if (pending === 0) {
      setShowBar(false);
      return;
    }
    if (mutating > 0) {
      setShowBar(true);
      return;
    }
    const barTimer = setTimeout(() => setShowBar(true), 120);
    return () => clearTimeout(barTimer);
  }, [pending, mutating]);

  if (!showBar && !showCenter) return null;

  return (
    <>
      {showBar && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-primary/15 print:hidden"
        >
          <div className="global-loader-bar h-full w-1/3 bg-primary" />
        </div>
      )}
      {showCenter && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="pointer-events-none fixed inset-0 z-[99] flex items-center justify-center bg-on-background/15 backdrop-blur-[1px] print:hidden"
        >
          <div className="flex min-w-[160px] flex-col items-center gap-gutter-sm rounded-card border-[1.5px] border-outline-variant bg-surface-lowest px-gutter-xl py-gutter-lg text-on-surface shadow-lg">
            <Spinner size={30} className="text-primary" />
            <p className="font-label text-label-lg text-on-surface">{label || "Processing…"}</p>
          </div>
        </div>
      )}
    </>
  );
}
