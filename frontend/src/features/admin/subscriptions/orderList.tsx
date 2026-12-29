import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { inputClass } from "../panel/ui";
import { orderHref, type OrderRow } from "./orders";

export function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const timer = useRef<number>();
  const box = useRef<HTMLInputElement>(null);
  // Follow the address when something else changed it, but never while somebody is typing here.
  useEffect(() => { if (box.current && box.current !== document.activeElement) box.current.value = value; }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <label className="w-full text-xs text-[#6B6259] sm:w-80">Search
      <input ref={box} type="search" className={`${inputClass} mt-1 block`} defaultValue={value} placeholder="Order, name, email, phone or tracking"
        onChange={(e) => { const v = e.target.value.trim(); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => onSearch(v), 300); }} />
    </label>
  );
}

export const cell = "px-3 py-3 align-top";
export const OrderLink = ({ order }: { order: OrderRow }) => <Link to={orderHref(order.id)} className="whitespace-nowrap font-medium text-[#803003] underline-offset-2 hover:underline">{order.orderNumber}</Link>;
export const Customer = ({ of: c }: { of: OrderRow["customer"] }) => (
  <div className="max-w-[15rem]"><span className="block break-words font-medium">{c.name}</span><span className="block break-all text-xs text-[#6B6259]">{c.email}</span><span className="block text-xs text-[#6B6259]">{c.phone}</span></div>
);
