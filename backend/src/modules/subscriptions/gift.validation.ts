// What a customer may type for a parcel. A draft may leave things empty; whatever is filled in must be valid.
import { validateBirthProfileUpdate, type BirthPlace } from "@/modules/me/userProfile.js";
import { invalidFields } from "./offer.validation.js";
import { normalizeIndianMobile } from "./order.validation.js";

export interface BirthDetails { name: string; dateOfBirth: string | null; birthTime: string | null; birthTimeUnknown: boolean; birthPlace: BirthPlace | null }
export interface Member { name: string; relationship: string; dateOfBirth: string; birthTime: string | null; birthTimeUnknown: boolean; birthPlace: BirthPlace }
export interface Address { name: string; line1: string; line2: string; pincode: string; city: string; state: string; country: "India" }
export interface Shipping extends Address { phone: string; landmark: string }

export const RELATIONSHIPS = ["Self", "Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Grandchild", "Other"];

type Errors = Record<string, string>;
const record = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim() : "");

function short(errors: Errors, at: string, v: unknown, max: number): string {
  const t = text(v);
  if (t.length > max) errors[at] = `Use at most ${max} characters.`;
  return t;
}

/** The rules for dates, times and places are the profile's own, so a detail that is fine there is fine here. */
function birth(errors: Errors, at: string, v: unknown): BirthDetails {
  const b = record(v);
  const name = short(errors, `${at}name`, b.name, 80);
  const r = validateBirthProfileUpdate({ dateOfBirth: b.dateOfBirth ?? null, birthTime: b.birthTime ?? null, birthTimeUnknown: b.birthTimeUnknown ?? false, birthPlace: b.birthPlace ?? null });
  if (!r.ok) {
    for (const [k, message] of Object.entries(r.errors)) errors[at + k] = k === "birthPlace" ? "Choose the birthplace from the list." : k === "dateOfBirth" && message.includes("YYYY") ? "Enter a valid date of birth." : k === "birthTime" ? "Enter a valid birth time." : message;
    return { name, dateOfBirth: null, birthTime: null, birthTimeUnknown: false, birthPlace: null };
  }
  const d = r.data;
  return {
    name, dateOfBirth: d.dateOfBirth ? d.dateOfBirth.toISOString().slice(0, 10) : null, birthTime: d.birthTime ?? null, birthTimeUnknown: d.birthTimeUnknown ?? false,
    birthPlace: d.birthPlaceName ? { name: d.birthPlaceName, admin1: d.birthPlaceRegion ?? null, country: d.birthPlaceCountry ?? null, latitude: d.birthLatitude!, longitude: d.birthLongitude!, timezone: d.birthTimezone! } : null,
  };
}

function address(errors: Errors, at: string, v: unknown): Address {
  const a = record(v);
  const pincode = text(a.pincode).replace(/\s/g, "");
  if (pincode && !/^[1-9]\d{5}$/.test(pincode)) errors[`${at}pincode`] = "Enter a 6-digit PIN code.";
  return { name: short(errors, `${at}name`, a.name, 80), line1: short(errors, `${at}line1`, a.line1, 120), line2: short(errors, `${at}line2`, a.line2, 120), pincode, city: short(errors, `${at}city`, a.city, 60), state: short(errors, `${at}state`, a.state, 60), country: "India" };
}

function shippingOf(errors: Errors, v: unknown): Shipping {
  const typed = text(record(v).phone);
  const phone = normalizeIndianMobile(typed);
  if (typed && !phone) errors["shipping.phone"] = "Enter a 10-digit Indian mobile number.";
  return { ...address(errors, "shipping.", v), phone: phone ?? "", landmark: short(errors, "shipping.landmark", record(v).landmark, 120) };
}

const revisionOf = (errors: Errors, v: unknown) => { if (!Number.isInteger(v)) errors.revision = "Reload the page and try again."; return v as number; };
function done<T>(errors: Errors, value: T): T {
  if (Object.keys(errors).length) throw invalidFields(errors);
  return value;
}

/** Only the sections that were sent are present. `billing: null` means the same as shipping. */
export interface SectionSave { revision: number; subscriber?: BirthDetails; shipping?: Shipping; billing?: Address | null }
export function parseSections(body: unknown): SectionSave {
  const b = record(body), errors: Errors = {};
  return done(errors, {
    revision: revisionOf(errors, b.revision),
    ...(b.subscriber ? { subscriber: birth(errors, "subscriber.", b.subscriber) } : {}),
    ...(b.shipping ? { shipping: shippingOf(errors, b.shipping) } : {}),
    ...(b.billing !== undefined ? { billing: b.billing === null ? null : address(errors, "billing.", b.billing) } : {}),
  });
}

export function parseMember(body: unknown): Member {
  const errors: Errors = {};
  const b = birth(errors, "", body);
  const relationship = text(record(body).relationship);
  if (b.name.length < 2) errors.name = "Enter the full name.";
  if (!RELATIONSHIPS.includes(relationship)) errors.relationship = "Choose the relationship.";
  if (!b.dateOfBirth) errors.dateOfBirth ??= "Enter the date of birth.";
  if (!b.birthTime && !b.birthTimeUnknown) errors.birthTime ??= "Enter the birth time, or say that it is not known.";
  if (!b.birthPlace) errors.birthPlace ??= "Choose the birthplace from the list.";
  return done(errors, { ...b, relationship } as Member);
}
export function parseMemberChange(body: unknown): { revision: number; member: Member } {
  const errors: Errors = {};
  const revision = revisionOf(errors, record(body).revision);
  return done(errors, { revision, member: parseMember(body) });
}

export interface Confirmation { revision: number; kundaliCount: number | null; familyConsent: boolean; acceptFewer: boolean }
export function parseConfirmation(body: unknown): Confirmation {
  const b = record(body), errors: Errors = {};
  return done(errors, { revision: revisionOf(errors, b.revision), kundaliCount: Number.isInteger(b.kundaliCount) ? (b.kundaliCount as number) : null, familyConsent: b.familyConsent === true, acceptFewer: b.acceptFewer === true });
}

const empty = <T extends object>(v: T | null, keys: readonly (keyof T & string)[]) => keys.filter((k) => !v?.[k]);
/** What still has to be filled in before the customer can confirm. */
export const missingBirth = (s: BirthDetails | null) => empty(s, ["name", "dateOfBirth", "birthTime", "birthPlace"]).filter((k) => !(k === "birthTime" && s?.birthTimeUnknown));
export const missingShipping = (s: Shipping | null) => empty(s, ["name", "phone", "line1", "pincode", "city", "state"]);
export const missingBilling = (b: Address | null) => (b ? empty(b, ["name", "line1", "pincode", "city", "state"]) : []);
