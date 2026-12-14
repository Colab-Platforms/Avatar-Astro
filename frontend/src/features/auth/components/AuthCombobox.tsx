import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthComboboxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: readonly string[];
  name?: string;
  placeholder?: string;
  autoComplete?: string;
  error?: string;
  disabled?: boolean;
  /**
   * When true, whatever the user types becomes the value (for cities missing from the list).
   * When false, the value only ever changes to one of `options`.
   */
  allowCustom?: boolean;
  /** Message shown in the list when nothing matches. */
  emptyText?: string;
}

const MENU_MAX_HEIGHT = 208; // matches max-h-52

/**
 * Searchable single-value dropdown styled like the other auth fields. Typing filters `options`;
 * arrow keys, Enter and Escape work as in a native combobox.
 */
export const AuthCombobox = React.forwardRef<HTMLInputElement, AuthComboboxProps>(function AuthCombobox(
  { label, value, onChange, onBlur, options, name, placeholder, autoComplete = "off", error, disabled, allowCustom, emptyText = "No matches" },
  ref,
) {
  const uid = React.useId();
  const inputId = name ?? `combo-${uid}`;
  const listId = `${inputId}-list`;
  const wrapRef = React.useRef<HTMLDivElement>(null);

  const [query, setQuery] = React.useState(value);
  const [open, setOpen] = React.useState(false);
  const [dirty, setDirty] = React.useState(false); // user has typed since opening, so filter; otherwise show everything
  const [active, setActive] = React.useState(0);
  const [openUp, setOpenUp] = React.useState(false);

  // Keep the text in step with the value when it changes from outside (e.g. the city is cleared on a state change).
  React.useEffect(() => {
    setQuery(value);
  }, [value]);

  const q = query.trim().toLowerCase();
  const filtered = React.useMemo(() => {
    if (!dirty || !q) return options;
    const starts = options.filter((o) => o.toLowerCase().startsWith(q));
    const contains = options.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q));
    return [...starts, ...contains];
  }, [options, dirty, q]);

  const exact = options.find((o) => o.toLowerCase() === q);
  const showCustom = Boolean(allowCustom && q && !exact);
  const rowCount = filtered.length + (showCustom ? 1 : 0);

  const openMenu = () => {
    if (disabled) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) setOpenUp(window.innerHeight - rect.bottom < MENU_MAX_HEIGHT + 16 && rect.top > MENU_MAX_HEIGHT + 16);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setDirty(false);
  };

  const choose = (v: string) => {
    onChange(v);
    setQuery(v);
    close();
  };

  const commitTyped = () => {
    if (allowCustom) {
      close();
      return;
    }
    // Strict list: accept an exact (case-insensitive) match, otherwise fall back to the current value.
    if (exact) choose(exact);
    else {
      setQuery(value);
      close();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openMenu();
      else setActive((i) => (rowCount ? (i + 1) % rowCount : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openMenu();
      else setActive((i) => (rowCount ? (i - 1 + rowCount) % rowCount : 0));
    } else if (e.key === "Enter") {
      if (!open) return; // let the form submit
      e.preventDefault();
      if (active < filtered.length) choose(filtered[active]);
      else if (showCustom) choose(query.trim());
      else commitTyped();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setQuery(value);
      close();
    } else if (e.key === "Tab") {
      commitTyped();
    }
  };

  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm text-muted-foreground">
        {label}
      </label>
      <div
        ref={wrapRef}
        className="relative"
        onBlur={(e) => {
          if (wrapRef.current?.contains(e.relatedTarget as Node | null)) return;
          if (open) commitTyped();
          onBlur?.();
        }}
      >
        <input
          ref={ref}
          id={inputId}
          name={name}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && rowCount ? optionId(active) : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          onFocus={openMenu}
          onClick={openMenu}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            const text = e.target.value;
            setQuery(text);
            setDirty(true);
            setActive(0);
            openMenu();
            if (allowCustom) onChange(text);
            else if (!text.trim() && value) onChange("");
          }}
          className={cn(
            "input-cosmic w-full rounded-xl px-4 py-[7px] pr-10 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60",
            error && "ring-1 ring-red-400/60",
          )}
        />
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />

        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className={cn(
              "absolute left-0 right-0 z-30 max-h-52 overflow-y-auto rounded-xl border border-[rgba(84,32,46,0.28)] bg-[#FFF8F3] py-1 shadow-[0_10px_30px_rgba(84,32,46,0.18)]",
              openUp ? "bottom-full mb-1" : "top-full mt-1",
            )}
          >
            {filtered.map((o, i) => (
              <li
                key={o}
                id={optionId(i)}
                role="option"
                aria-selected={o === value}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o)}
                className={cn(
                  "cursor-pointer px-4 py-1.5 text-sm text-foreground",
                  i === active && "bg-[#54202e]/10",
                  o === value && "font-semibold",
                )}
              >
                {o}
              </li>
            ))}
            {showCustom ? (
              <li
                id={optionId(filtered.length)}
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(filtered.length)}
                onClick={() => choose(query.trim())}
                className={cn(
                  "cursor-pointer border-t border-[rgba(84,32,46,0.15)] px-4 py-1.5 text-sm text-foreground",
                  active === filtered.length && "bg-[#54202e]/10",
                )}
              >
                Use “{query.trim()}”
              </li>
            ) : null}
            {!rowCount ? <li className="px-4 py-1.5 text-sm text-muted-foreground">{emptyText}</li> : null}
          </ul>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-xs text-red-800">{error}</p> : null}
    </div>
  );
});
