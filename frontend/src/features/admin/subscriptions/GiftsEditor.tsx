import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ghostBtn, inputClass } from "../panel/ui";
import { FormField } from "./FormField";
import { newGift, REQUIREMENT_LABEL, type GiftForm } from "./offers";
import type { GiftRequirement } from "@/features/subscription/offer";

const iconBtn = "inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B6259] transition hover:bg-[#F1ECE5] hover:text-[#1F1B16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#803003] disabled:cursor-not-allowed disabled:opacity-35";

/** `onChange` gets a second argument: the error key that no longer applies, or "gifts" when the rows themselves changed. */
export function GiftsEditor({ gifts, errors, onChange }: { gifts: GiftForm[]; errors: Record<string, string>; onChange: (gifts: GiftForm[], cleared: string) => void }) {
  const [message, setMessage] = useState("");
  const focusId = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId.current) return;
    document.getElementById(focusId.current)?.focus();
    focusId.current = null;
  }, [gifts]);

  const nameOf = (g: GiftForm, i: number) => g.title.trim() || `gift ${i + 1}`;
  const edit = (i: number, patch: Partial<GiftForm>) => onChange(gifts.map((g, n) => (n === i ? { ...g, ...patch } : g)), `gifts.${i}.${Object.keys(patch)[0]}`);
  const move = (i: number, by: 1 | -1) => {
    const next = [...gifts];
    const to = i + by;
    [next[i], next[to]] = [next[to], next[i]];
    const stillMoves = by < 0 ? to > 0 : to < next.length - 1;
    focusId.current = `${gifts[i].key}-${(by < 0) === stillMoves ? "up" : "down"}`;
    setMessage(`${nameOf(gifts[i], i)} is now gift ${to + 1} of ${gifts.length}.`);
    onChange(next, "gifts");
  };
  const remove = (i: number) => {
    const next = gifts.filter((_, n) => n !== i);
    focusId.current = next.length ? `${(next[i] ?? next[i - 1]).key}-title` : "f-gifts";
    setMessage(`${nameOf(gifts[i], i)} removed.`);
    onChange(next, "gifts");
  };
  const add = () => {
    const g = newGift();
    focusId.current = `${g.key}-title`;
    onChange([...gifts, g], "gifts");
  };

  return (
    <div>
      <p className="sr-only" aria-live="polite">{message}</p>
      <ol className="divide-y divide-[#EEE9E2]">
        {gifts.map((g, i) => {
          const name = nameOf(g, i);
          const field = (k: keyof GiftForm) => ({ id: `${g.key}-${k}`, error: errors[`gifts.${i}.${k}`] });
          return (
            <li key={g.key} className="py-4 first:pt-0">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#6B6259]">Gift {i + 1}</p>
                <div className="flex">
                  <button type="button" id={`${g.key}-up`} className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${name} up`}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" id={`${g.key}-down`} className={iconBtn} disabled={i === gifts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${name} down`}><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" className={iconBtn} onClick={() => remove(i)} aria-label={`Remove ${name}`}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
                <FormField label="Name" {...field("title")}>
                  {(a) => <input {...a} aria-label={`Gift ${i + 1} name`} className={inputClass} value={g.title} onChange={(e) => edit(i, { title: e.target.value })} />}
                </FormField>
                <FormField label="Quantity" {...field("quantity")}>
                  {(a) => <input {...a} aria-label={`Gift ${i + 1} quantity`} inputMode="numeric" className={inputClass} value={g.quantity} onChange={(e) => edit(i, { quantity: e.target.value })} />}
                </FormField>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <FormField label="Needs from the customer" {...field("requirement")}>
                  {(a) => (
                    <select {...a} aria-label={`Gift ${i + 1} needs from the customer`} className={inputClass} value={g.requirement} onChange={(e) => edit(i, { requirement: e.target.value as GiftRequirement })}>
                      {Object.entries(REQUIREMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  )}
                </FormField>
                <FormField label="Picture address (optional)" {...field("imageUrl")}>
                  {(a) => <input {...a} aria-label={`Gift ${i + 1} picture address (optional)`} className={inputClass} placeholder="https:// or /images/" value={g.imageUrl} onChange={(e) => edit(i, { imageUrl: e.target.value })} />}
                </FormField>
              </div>
              <div className="mt-3">
                <FormField label="Description (optional)" {...field("description")}>
                  {(a) => <input {...a} aria-label={`Gift ${i + 1} description (optional)`} className={inputClass} value={g.description} onChange={(e) => edit(i, { description: e.target.value })} />}
                </FormField>
              </div>
            </li>
          );
        })}
      </ol>
      {gifts.length === 0 && <p className="mb-3 text-sm text-[#6B6259]">No gifts yet.</p>}
      <button type="button" id="f-gifts" className={ghostBtn} onClick={add} data-invalid={errors.gifts ? "" : undefined} aria-describedby={errors.gifts ? "f-gifts-error" : undefined}><Plus className="h-4 w-4" aria-hidden="true" /> Add gift</button>
      {errors.gifts && <p id="f-gifts-error" className="mt-1 text-xs text-red-700">{errors.gifts}</p>}
    </div>
  );
}
