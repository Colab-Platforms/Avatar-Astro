import { forwardRef, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getFallback, hasPreviousAppEntry } from "./backNavigation";

/**
 * The one look of "Back" across the site: a deep-burgundy pill with an arrow, 44px tall.
 * Used by the site-wide BackButton, the Divya Margdarshak header and the saved-reading pages.
 */
export const BACK_PILL_CLASS =
  "group inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-full " +
  "border border-[#e8c078]/55 bg-[#54202e] px-4 text-sm font-semibold leading-none text-[#FCEAE1] shadow-[0_8px_20px_-10px_rgba(84,32,46,0.7)] " +
  "transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-[#f0cf8e] hover:bg-[#722E40] " +
  "hover:shadow-[0_12px_24px_-10px_rgba(84,32,46,0.75)] active:translate-y-0 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 focus-visible:ring-offset-background " +
  "motion-reduce:transition-none motion-reduce:hover:translate-y-0";

export const BackArrow = () => (
  <ArrowLeft className="h-4 w-4 shrink-0 text-[#f0cf8e] transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
);

/**
 * A Back link for pages that have a known parent list: it returns to the previous page of the app when there is one,
 * and otherwise (deep link, new tab) goes to that parent. It stays a real link, so it can be opened in a new tab.
 */
export const BackLink = forwardRef<HTMLAnchorElement, { to?: string; label: string; className?: string }>(
  ({ to, label, className = "" }, ref) => {
    const location = useLocation();
    const navigate = useNavigate();
    const target = to ?? getFallback(location.pathname);
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (hasPreviousAppEntry(location.key)) {
        e.preventDefault();
        navigate(-1);
      }
    };
    return (
      <Link ref={ref} to={target} onClick={onClick} className={`${BACK_PILL_CLASS} ${className}`}>
        <BackArrow />
        {label}
      </Link>
    );
  },
);
BackLink.displayName = "BackLink";
