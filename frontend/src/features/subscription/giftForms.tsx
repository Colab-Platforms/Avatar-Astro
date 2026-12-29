import type { ReactNode } from "react";
import BirthDateTimePlaceFields from "@/features/profile/BirthDateTimePlaceFields";
import { fromPlaceResult, toPlaceResult } from "@/features/profile/profile";
import { INDIAN_STATES } from "@/features/auth/constants/indianStates";
import { cn } from "@/lib/utils";
import { dateText, placeText, type Address, type BirthDetails, type Shipping } from "./giftDetails";
import "@/features/ratna/ratna.css";

export type FieldErrors = Record<string, string>;
export const label = "mb-1.5 block text-sm font-medium text-[#45232A]";
export const muted = "text-sm leading-relaxed text-[#6E5D4E]";
const errorText = "mt-1 text-sm font-medium text-[#9B2C1D]";

export const Message = ({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) => (
  <p role={tone === "error" ? "alert" : "status"} className={cn("break-words rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed", tone === "error" ? "border-[#9B2C1D]/35 bg-[#FFF6F1] text-[#7A2216]" : "border-[#EBCBBE] bg-[#FCEAE1]/60 text-[#45232A]")}>{children}</p>
);

export function TextField({ id, title, value, onChange, error, className, ...props }: { id: string; title: string; value: string; onChange: (v: string) => void; error?: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id" | "title">) {
  return (
    <div className={className}>
      <label htmlFor={id} className={label}>{title}</label>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="ratna-input" {...props} />
      {error && <p id={`${id}-error`} className={errorText}>{error}</p>}
    </div>
  );
}

export function SelectField({ id, title, value, onChange, error, options, placeholder }: { id: string; title: string; value: string; onChange: (v: string) => void; error?: string; options: readonly string[]; placeholder: string }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{title}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="ratna-select">
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
      {error && <p id={`${id}-error`} className={errorText}>{error}</p>}
    </div>
  );
}

export function Tick({ id, checked, onChange, error, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-2 text-sm leading-relaxed text-[#45232A]">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-[#592209] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]" />
        <span className="min-w-0">{children}</span>
      </label>
      {error && <p id={`${id}-error`} className={errorText}>{error}</p>}
    </div>
  );
}

/** `at` is what the server puts before a field's name in its errors, such as "subscriber.". */
export function BirthFields<T extends BirthDetails>({ id, at = "", value, onChange, errors, unknownLabel }: { id: string; at?: string; value: T; onChange: (v: T) => void; errors: FieldErrors; unknownLabel?: string }) {
  return (
    <>
      <TextField id={`${id}-name`} title="Full name" value={value.name} onChange={(name) => onChange({ ...value, name })} error={errors[`${at}name`]} maxLength={80} autoComplete="off" />
      {/* The shared tick is small print; here it is a real answer, so it gets the size of one. */}
      <div className="contents [&_label:has([type=checkbox])]:mt-1 [&_label:has([type=checkbox])]:min-h-[44px] [&_label:has([type=checkbox])]:text-sm">
      <BirthDateTimePlaceFields
        dobId={`${id}-dob`} timeId={`${id}-time`} labelClassName={label} inputClassName="ratna-input" maxDate={new Date().toISOString().slice(0, 10)} unknownLabel={unknownLabel}
        dob={value.dateOfBirth ?? ""} onDobChange={(v) => onChange({ ...value, dateOfBirth: v || null })}
        time={value.birthTime ?? ""} onTimeChange={(v) => onChange({ ...value, birthTime: v || null })}
        timeUnknown={value.birthTimeUnknown} onTimeUnknownChange={(u) => onChange({ ...value, birthTimeUnknown: u, birthTime: null })}
        place={toPlaceResult(value.birthPlace)} onPlaceChange={(p) => onChange({ ...value, birthPlace: p && fromPlaceResult(p) })}
        errors={{ dob: errors[`${at}dateOfBirth`], time: errors[`${at}birthTime`], place: errors[`${at}birthPlace`] }}
      />
      </div>
    </>
  );
}

export function AddressFields<T extends Address>({ id, at, value, onChange, errors, group }: { id: string; at: string; value: T; onChange: (v: T) => void; errors: FieldErrors; group: "shipping" | "billing" }) {
  const text = (key: keyof Address & string, title: string, props: object = {}) => (
    <TextField id={`${id}-${key}`} title={title} value={value[key]} onChange={(v) => onChange({ ...value, [key]: v })} error={errors[at + key]} {...props} />
  );
  return (
    <>
      {text("line1", "House and street", { maxLength: 120, autoComplete: `${group} address-line1`, className: "sm:col-span-2" })}
      {text("line2", "Area (optional)", { maxLength: 120, autoComplete: `${group} address-line2`, className: "sm:col-span-2" })}
      {text("pincode", "PIN code", { maxLength: 7, inputMode: "numeric", autoComplete: `${group} postal-code` })}
      {text("city", "City", { maxLength: 60, autoComplete: `${group} address-level2` })}
      <SelectField id={`${id}-state`} title="State" value={value.state} onChange={(state) => onChange({ ...value, state })} error={errors[`${at}state`]} options={INDIAN_STATES} placeholder="Choose a state" />
      <div><p className={label}>Country</p><p className="flex min-h-[48px] items-center text-[1.05rem] text-[#45232A]">India</p></div>
    </>
  );
}

/** What is stored, which may be incomplete when an order was cancelled early. */
export const BirthSummary = ({ of }: { of: BirthDetails }) => (
  <>
    {of.dateOfBirth && <p>Born {dateText(of.dateOfBirth)}</p>}
    {(of.birthTimeUnknown || of.birthTime) && <p>{of.birthTimeUnknown ? "Time not known" : `Time ${of.birthTime}`}</p>}
    {of.birthPlace && <p>{placeText(of.birthPlace)}</p>}
  </>
);

export const AddressSummary = ({ of }: { of: Address | Shipping }) => (
  <address className="break-words text-sm not-italic leading-relaxed text-[#45232A]">
    <p className="font-semibold">{of.name}</p>
    {[of.line1, of.line2, "landmark" in of && of.landmark, `${of.city} ${of.pincode}`.trim(), of.state && `${of.state}, ${of.country}`, "phone" in of && of.phone && `Mobile ${of.phone}`]
      .map((line, i) => line && <p key={i}>{line}</p>)}
  </address>
);
