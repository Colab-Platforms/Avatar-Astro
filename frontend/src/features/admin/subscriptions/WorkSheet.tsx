import { createPortal } from "react-dom";
import { AddressBlock, Birth, MemberList } from "./People";
import { giftLine, type OrderDetail } from "./orders";

/** The paper that goes with the parcel through preparation. It exists only for printing, and carries no payment details. */
export function WorkSheet({ order }: { order: OrderDetail }) {
  const g = order.gift;
  if (!g) return null;
  return createPortal(
    <div id="work-sheet" aria-hidden="true" className="hidden bg-white p-2 text-[#1F1B16] print:block">
      <style>{"@media print { body > *:not(#work-sheet) { display: none !important; } @page { margin: 14mm; } }"}</style>
      <h1 className="text-xl font-semibold">Order {order.orderNumber}</h1>
      <h2 className="mt-5 font-semibold">Gifts in this parcel</h2>
      <ul className="mt-1 text-sm">{g.items.filter((i) => i.needed > 0).map((i) => <li key={i.id} className="flex items-center gap-2 py-0.5"><span className="inline-block h-4 w-4 border border-[#1F1B16]" />{giftLine({ title: i.title, quantity: i.needed })}</li>)}</ul>
      {g.subscriber && g.items.some((i) => i.requirement === "SUBSCRIBER_BIRTH") && <section className="mt-5 break-inside-avoid"><h2 className="font-semibold">Made for the subscriber</h2><p className="mt-1 text-sm font-medium">{g.subscriber.name}</p><Birth of={g.subscriber} /></section>}
      {g.members.length > 0 && <section className="mt-5"><h2 className="mb-2 font-semibold">Kundalis to print</h2><MemberList members={g.members} /></section>}
      {g.shipping && <section className="mt-5 break-inside-avoid"><h2 className="mb-1 font-semibold">Send to</h2><AddressBlock of={g.shipping} /></section>}
    </div>,
    document.body,
  );
}
