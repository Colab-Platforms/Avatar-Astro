/** Offer dates are typed and shown in India time, whatever the admin's own computer is set to. IST has no daylight saving. */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** The value of a datetime-local field, read as India time. "" means not set. */
export function istInputToIso(value: string): string | null {
  if (!value) return null;
  const utc = Date.parse(`${value.length === 16 ? `${value}:00` : value}Z`);
  return Number.isNaN(utc) ? null : new Date(utc - IST_OFFSET_MS).toISOString();
}

export const isoToIstInput = (iso: string | null): string => (iso ? new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().slice(0, 16) : "");

export { fmtIst } from "@/features/subscription/offer";
