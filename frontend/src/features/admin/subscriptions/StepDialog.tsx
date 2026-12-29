import { useState } from "react";
import { AuthApiError } from "@/lib/authClient";
import { errorMessage } from "../panel/api";
import { inputClass } from "../panel/ui";
import { ConfirmDialog } from "./dialogs";
import { FormField } from "./FormField";

export interface StepField { key: string; label: string; hint?: string; long?: boolean; value?: string }
export interface Step { title: string; action: string; text: string; fields?: StepField[] }

/** One decision about an order. It stays open until the server accepts it, and never loses what was typed. */
export function StepDialog({ step, run, onClose }: { step: Step; run: (values: Record<string, string>) => Promise<void>; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries((step.fields ?? []).map((f) => [f.key, f.value ?? ""])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true); setError(null); setErrors({});
    try {
      await run(values);
      onClose();
    } catch (err) {
      const fields = err instanceof AuthApiError && err.data?.code === "INVALID_FIELDS" ? (err.data.fields as Record<string, string>) : null;
      if (fields && step.fields?.some((f) => fields[f.key])) setErrors(fields); else setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <ConfirmDialog title={step.title} action={step.action} busy={busy} error={error} onConfirm={() => void confirm()} onClose={onClose}>
      <p>{step.text}</p>
      {step.fields?.map((f) => (
        <FormField key={f.key} id={`step-${f.key}`} label={f.label} hint={f.hint} error={errors[f.key]}>
          {(a) => { const props = { ...a, className: inputClass, value: values[f.key], onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f.key]: e.target.value })) }; return f.long ? <textarea {...props} rows={3} /> : <input {...props} autoComplete="off" />; }}
        </FormField>
      ))}
    </ConfirmDialog>
  );
}
