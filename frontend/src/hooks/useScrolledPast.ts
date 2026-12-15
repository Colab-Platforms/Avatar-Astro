import { useEffect, useState } from "react";

/**
 * True once the page is scrolled further than the marker is tall. Attach the returned ref to a zero-width element placed
 * at the very top of the page: an IntersectionObserver reports the two moments it matters, so nothing runs per scroll frame.
 */
export function useScrolledPast(enabled: boolean) {
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const [past, setPast] = useState(false);

  useEffect(() => {
    if (!enabled || !marker || typeof IntersectionObserver === "undefined") {
      setPast(false);
      return;
    }
    const observer = new IntersectionObserver((entries) => setPast(!entries[entries.length - 1].isIntersecting));
    observer.observe(marker);
    return () => observer.disconnect();
  }, [enabled, marker]);

  return [setMarker, enabled && past] as const;
}
