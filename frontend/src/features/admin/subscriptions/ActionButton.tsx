import { cn } from "@/lib/utils";
import { ghostBtn, primaryBtn } from "../panel/ui";

/** Uses aria-disabled, not disabled: a button that disables itself while it works loses keyboard focus. */
export function ActionButton({ children, onClick, off, primary }: { children: string; onClick: () => void; off: boolean; primary?: boolean }) {
  return (
    <button type="button" aria-disabled={off} onClick={off ? undefined : onClick} className={cn(primary ? primaryBtn : ghostBtn, "aria-disabled:cursor-not-allowed aria-disabled:opacity-50")}>
      {children}
    </button>
  );
}
