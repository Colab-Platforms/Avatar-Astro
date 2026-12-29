import type { ReactNode } from "react";

interface ControlProps { id: string; "aria-invalid"?: true; "data-invalid"?: ""; "aria-describedby"?: string }

/** A label, its control, and one line below it: the error if there is one, otherwise the hint. */
export function FormField({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: (control: ControlProps) => ReactNode }) {
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="text-sm font-medium text-[#1F1B16]">{label}</label>
      {children({ id, "aria-describedby": note, ...(error ? { "aria-invalid": true, "data-invalid": "" } : {}) })}
      {error ? <p id={note} className="text-xs text-red-700">{error}</p> : hint && <p id={note} className="text-xs text-[#6B6259]">{hint}</p>}
    </div>
  );
}
