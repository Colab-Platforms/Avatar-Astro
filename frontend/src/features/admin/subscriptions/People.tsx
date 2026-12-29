import { dateText, placeText, type Address, type BirthDetails, type Member, type Shipping } from "@/features/subscription/giftDetails";

/** What a Kundali is made from. The position and time zone are the ones the customer picked, so nothing has to be looked up again. */
export function Birth({ of: b }: { of: BirthDetails }) {
  const p = b.birthPlace;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
      <dt className="text-[#6B6259]">Born</dt><dd>{b.dateOfBirth ? dateText(b.dateOfBirth) : "Not given"}</dd>
      <dt className="text-[#6B6259]">Time</dt><dd className={b.birthTimeUnknown ? "font-medium text-amber-900" : ""}>{b.birthTimeUnknown ? "Birth time not known" : (b.birthTime ?? "Not given")}</dd>
      <dt className="text-[#6B6259]">Place</dt><dd className="min-w-0 break-words">{p ? <>{placeText(p)}<span className="block text-xs text-[#6B6259]">{p.latitude.toFixed(4)}, {p.longitude.toFixed(4)}, {p.timezone}</span></> : "Not given"}</dd>
    </dl>
  );
}

export function MemberList({ members }: { members: Member[] }) {
  return (
    <ol className="divide-y divide-[#EEE9E2]">
      {members.map((m) => (
        <li key={m.id} className="break-inside-avoid py-3 first:pt-0 last:pb-0"><p className="break-words text-sm"><span className="font-medium">{m.name}</span><span className="ml-2 text-[#6B6259]">{m.relationship}</span></p><div className="mt-1"><Birth of={m} /></div></li>
      ))}
    </ol>
  );
}

export function AddressBlock({ of: a }: { of: Address | Shipping }) {
  const s = a as Partial<Shipping>;
  const lines = [a.line1, a.line2, s.landmark && `Near ${s.landmark}`, [a.city, a.state].filter(Boolean).join(", "), [a.pincode, a.country].filter(Boolean).join(", ")].filter(Boolean);
  return <address className="break-words text-sm not-italic leading-relaxed"><span className="block font-medium">{a.name}</span>{lines.map((l, i) => <span key={i} className="block">{l}</span>)}{s.phone && <span className="block">Phone {s.phone}</span>}</address>;
}
