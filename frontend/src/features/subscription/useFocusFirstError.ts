import { useEffect, useRef } from "react";

/** Moves to the first field with a problem, wherever it is inside the returned ref. */
export function useFocusFirstError(errors: Record<string, string>) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (Object.keys(errors).length) box.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [errors]);
  return box;
}
