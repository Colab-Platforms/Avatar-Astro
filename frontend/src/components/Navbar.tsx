import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ChevronDown, LogIn, LogOut } from "lucide-react";
import ProfileMenu, { ProfileAvatar } from "@/components/ProfileMenu";
import { useScrolledPast } from "@/hooks/useScrolledPast";
import gsap from "gsap";
import { useTranslation } from "react-i18next";
import LanguageSelector from "@/components/LanguageSelector";
import { SevaMenuItem } from "@/components/SevaMenuItem";
import {
  ASTROLOGY_SEVA_LABEL,
  ASTROLOGY_SEVA_NAV,
  INNER_VOICE_LABEL,
  INNER_VOICE_NAV,
} from "@/data/featureCatalog";
import { useAuthStore } from "@/store/authStore";
import { useFeatureFlags } from "@/lib/featureFlags";
import { useLogoutMutation } from "@/features/auth/hooks/useAuthMutations";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ── Nav config ────────────────────────────────────────────────────────────────
// Names and order come from the shared feature catalog (routes are unchanged).
const astrologySeva = ASTROLOGY_SEVA_NAV; // Daily Horoscopes stays out of the menu, as before.
const innerVoiceLinks = INNER_VOICE_NAV;

// Puja and Chadhawa are temporarily hidden from navigation. Their routes, pages and APIs are intact;
// restore by re-adding these entries to a navbar group.
// const hiddenDevotionLinks = [
//   { name: "Puja",     path: "/puja" },
//   { name: "Chadhawa", path: "/chadhawa" },
// ];

// Avatar Live sub-pages — used by mobile accordion + isActive check
const liveLink = { name: "Live", path: "/avatar-live/darshan", key: "nav.live" };

// Shop disabled
// const shopLink = { name: "Shop", path: "/shop", key: "nav.shop" };

const booksAndMantrasLinks = [
  {
    name: "Spiritual Books",
    path: "/devotion/books",
    key: "nav.spiritualBooks",
  },
  {
    name: "Mantras & Chants",
    path: "/devotion/mantras-chants",
    key: "nav.mantrasChants",
  },
];

const topLinks = [
  { name: "Blog", path: "/blog", key: "nav.blog" },
  { name: "About", path: "/about", key: "nav.about" },
  { name: "Contact", path: "/contact", key: "nav.contact" },
];

// ── Generic desktop dropdown ──────────────────────────────────────────────────
interface DropdownProps {
  label: string;
  menuId: string;
  items: { name: string; path: string }[];
  currentPath: string;
  lightNav?: boolean;
  /** Lay the menu out as two columns, read left to right and then down, instead of one tall list. */
  twoColumns?: boolean;
}

/** Every header dropdown uses this one component and the shared look in sevaMenu.css (icons, secondary labels, motion). */
const NavDropdown = ({
  label,
  menuId,
  items,
  currentPath,
  lightNav,
  twoColumns = false,
}: DropdownProps) => {
  const [open, setOpen] = useState(false);
  const cols = twoColumns ? 2 : 1;
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Set while the menu is open only because a mouse is over it, so the click that follows keeps it open instead of closing it.
  const openedByHover = useRef(false);
  const isActive = items.some((i) => i.path === currentPath);
  // The panel is centred under its button; where the longer Indian-language labels put the button close to a screen edge,
  // slide it back inside so it is never clipped.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!open || !wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const base = r.left - shift;
    const margin = 8;
    const next = base < margin ? margin - base : base + r.width > window.innerWidth - margin ? window.innerWidth - margin - (base + r.width) : 0;
    if (Math.abs(next - shift) > 0.5) setShift(next);
  }, [open, shift]);

  const openMenu = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  };
  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => {
      openedByHover.current = false;
      setOpen(false);
    }, 180);
  };
  const toggleByClick = () => {
    if (openedByHover.current) {
      openedByHover.current = false;
      setOpen(true);
    } else setOpen((v) => !v);
  };
  // A touch also raises "mouse enter", just before its click; only a real mouse may open the menu by hovering.
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (!open) openedByHover.current = true;
      openMenu();
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") scheduleClose();
    },
  };
  // Escape closes the menu even when it was opened with the mouse and nothing inside it has focus.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        if (closeTimer.current) {
          clearTimeout(closeTimer.current);
          closeTimer.current = null;
        }
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((v) => !v);
    }
    if (e.key === "Escape") setOpen(false);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      (ref.current?.querySelectorAll("a")[0] as HTMLElement)?.focus();
    }
  };

  const onItemKey = (e: React.KeyboardEvent, idx: number) => {
    const nodes = Array.from(
      ref.current?.querySelectorAll("a") ?? [],
    ) as HTMLElement[];
    if (cols > 1) {
      // Grid menu: left and right move along a row, up and down move between the two rows.
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nodes[Math.min(idx + 1, nodes.length - 1)]?.focus();
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (idx === 0) {
          triggerRef.current?.focus();
          setOpen(false);
        } else nodes[idx - 1]?.focus();
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        nodes[Math.min(idx + cols, nodes.length - 1)]?.focus();
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (idx < cols) {
          triggerRef.current?.focus();
          setOpen(false);
        } else nodes[idx - cols]?.focus();
      }
    } else {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        nodes[Math.min(idx + 1, nodes.length - 1)]?.focus();
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (idx === 0) {
          triggerRef.current?.focus();
          setOpen(false);
        } else nodes[idx - 1]?.focus();
      }
    }
    if (e.key === "Escape") {
      setOpen(false);
      triggerRef.current?.focus();
    }
    if (e.key === "Tab" && idx === nodes.length - 1) setOpen(false);
  };

  return (
    <div
      ref={ref}
      className="relative"
      {...hover}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onKeyDown={onTriggerKey}
        onClick={toggleByClick}
        className={`relative flex items-center gap-1.5 whitespace-nowrap font-astra text-sm font-semibold tracking-wide transition-colors duration-300
          focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2
          focus-visible:ring-offset-background rounded-sm
          ${isActive ? "text-[#B96F58]" : lightNav ? "text-[#45232A]/60 hover:text-[#B96F58]" : "text-foreground/70 hover:text-[#B96F58]"}`}
      >
        {label}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
        <span aria-hidden="true" className={`nav-underline ${isActive ? "is-on" : ""}`} />
      </button>

      <div
        ref={wrapRef}
        style={shift ? { marginLeft: shift } : undefined}
        className={`absolute top-full left-1/2 -translate-x-1/2 pt-3 ${twoColumns ? "w-[46rem]" : "w-[20rem]"} max-w-[calc(100vw-2rem)] ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className={`seva-panel overflow-hidden rounded-2xl ${open ? "is-open" : ""}`}
        >
          <div className={`grid gap-y-1 p-3 pt-4 ${twoColumns ? "gap-x-2" : ""}`} style={twoColumns ? { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } : undefined}>
            {items.map((item, i) => (
              <Link
                key={item.path} to={item.path} role="menuitem"
                tabIndex={open ? 0 : -1} onKeyDown={(e) => onItemKey(e, i)}
                aria-current={currentPath === item.path ? "page" : undefined}
                onClick={(e) => {
                  openedByHover.current = false;
                  setOpen(false);
                  if (e.detail === 0) triggerRef.current?.focus(); // chosen with the keyboard
                }}
                className="seva-item font-body"
              >
                <SevaMenuItem path={item.path} name={item.name} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Mobile accordion ──────────────────────────────────────────────────────────
interface MobileAccordionProps {
  label: string;
  items: { name: string; path: string }[];
  currentPath: string;
  onNavigate: () => void;
}

const MobileAccordion = ({
  label,
  items,
  currentPath,
  onNavigate,
}: MobileAccordionProps) => {
  const [open, setOpen] = useState(false);
  const isActive = items.some((i) => i.path === currentPath);

  return (
    <div className="mobile-nav-link">
      <button
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between font-display text-base font-medium px-2 py-2 rounded-lg
          transition-colors duration-300 focus:outline-none
          ${isActive ? "text-[#B96F58]" : "text-foreground/70 hover:text-[#B96F58]"}`}
      >
        {label}
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className={`mt-1 flex flex-col gap-1 border-l border-border/30 ml-2 pl-2`}>
          {items.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              aria-current={currentPath === item.path ? "page" : undefined}
              className="seva-mobile-item font-display"
            >
              <SevaMenuItem path={item.path} name={item.name} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Main Navbar ───────────────────────────────────────────────────────────────
const Navbar = () => {
  const { t, i18n } = useTranslation();
  // Labels in the Indian languages are much longer than English, so the full bar needs more room before it replaces the menu button.
  const roomy = i18n.language !== "en";
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  // Seva the admin switched off disappear from the menus (the API refuses them too).
  const { isPathDisabled } = useFeatureFlags();
  const featureName = (f: { id: string; name: string }) =>
    t(`features.${f.id}.name`, { defaultValue: f.name });
  const visibleAstrologySeva = astrologySeva
    .filter((l) => !isPathDisabled(l.path, true))
    .map((l) => ({ ...l, name: featureName(l) }));
  const visibleInnerVoiceLinks = innerVoiceLinks
    .filter((l) => !isPathDisabled(l.path, true))
    .map((l) => ({ ...l, name: featureName(l) }));
  const linkName = (l: { key: string; name: string }) =>
    t(l.key, { defaultValue: l.name });
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogoutMutation();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.email?.split("@")[0] ||
    t("nav.account");

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate("/login");
  };

  useEffect(() => {
    if (isOpen) {
      gsap.fromTo(
        ".mobile-nav-link",
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, stagger: 0.08, duration: 0.3, ease: "power2.out" },
      );
    }
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  const isDevotionPage = [
    "/puja",
    "/chadhawa",
    "/shop",
    "/avatar-live",
    "/devotion",
  ].some((p) => location.pathname.startsWith(p));
  const isHome = location.pathname === "/";
  const lightNav = isDevotionPage || isHome;
  // Home only: the floating bar docks to the top edge at full width once the page is scrolled.
  const [scrollMarker, docked] = useScrolledPast(isHome);
  const profile = { name: displayName, email: user?.email, image: user?.profileImage };

  const desktopLinkCls = (active: boolean) =>
    `relative whitespace-nowrap font-astra text-sm font-semibold tracking-wide transition-colors duration-300 ${
      active
        ? "text-[#B96F58]"
        : lightNav
          ? "text-[#45232A]/60 hover:text-[#B96F58]"
          : "text-foreground/70 hover:text-[#B96F58]"
    }`;

  return (
    <>
    {isHome && <div ref={scrollMarker} aria-hidden="true" data-testid="header-marker" className="pointer-events-none absolute left-0 top-0 h-10 w-px" />}
    <nav
      // One fixed height at every scroll position: the bar used to shrink (py-5 -> py-3) and gain a card border
      // after 50px of scroll, which made headings and ornaments under it jump. Only colours animate now.
      className={`navbar-gerua nav-fade fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        isDevotionPage
          ? "py-4 border-b"
          : isHome
            ? `navbar-float py-3 border ${docked ? "is-docked" : ""}`
            : "py-5"
      }`}
    >
      <div className="mx-auto w-full max-w-[1536px] px-4 md:px-6 min-[1536px]:max-w-none min-[1536px]:px-[7vw]">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link
            to="/"
            aria-label={`Bhagya, ${t("nav.home")}`}
            title={t("nav.home")}
            onClick={() => {
              setIsOpen(false);
              if (location.pathname === "/")
                window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex shrink-0 items-center gap-2 group select-none"
          >
            <BrandMark alt="Bhagya Logo" size={48} className="-my-[5px] transition-transform duration-500 group-hover:scale-105" />
            <span className="font-home-serif text-xl font-semibold tracking-[0.02em] text-[#B96F58]">
              Bhagya
            </span>
          </Link>

          {/* ── Desktop nav ─────────────────────────────────────────────── */}
          <div
            className={`hidden ${roomy ? "min-[1760px]:flex" : "xl:flex"} items-center gap-4 min-[1360px]:gap-6 2xl:gap-8 whitespace-nowrap`}
          >
            <NavDropdown
              label={t("nav.astrologySeva", {
                defaultValue: ASTROLOGY_SEVA_LABEL,
              })}
              menuId="astrology-tools-menu"
              items={visibleAstrologySeva}
              currentPath={location.pathname}
              lightNav={lightNav}
              twoColumns
            />
            <NavDropdown
              label={t("nav.innerVoice", { defaultValue: INNER_VOICE_LABEL })}
              menuId="inner-voice-menu"
              items={visibleInnerVoiceLinks}
              currentPath={location.pathname}
              lightNav={lightNav}
            />

            {/* SHOP TEMPORARILY HIDDEN — restore by removing this comment wrapper
            <Link
              to={shopLink.path}
              className={desktopLinkCls(
                location.pathname.startsWith(shopLink.path),
              )}
            >
              {linkName(shopLink)}
              {location.pathname.startsWith(shopLink.path) && (
                <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#B96F58] rounded-full" />
              )}
            </Link>
            */}

            {/* Live — goes straight to Live Darshan */}
            <Link to={liveLink.path} className={desktopLinkCls(location.pathname.startsWith("/avatar-live"))}>
              {linkName(liveLink)}
              <span aria-hidden="true" className={`nav-underline ${location.pathname.startsWith("/avatar-live") ? "is-on" : ""}`} />
            </Link>

{/* Books & Mantras dropdown */}
            <NavDropdown
              label={t("nav.booksAndMantras", {
                defaultValue: "Books & Mantras",
              })}
              menuId="books-and-mantras-menu"
              items={booksAndMantrasLinks.map((l) => ({
                ...l,
                name: t(l.key, { defaultValue: l.name }),
              }))}
              currentPath={location.pathname}
              lightNav={lightNav}
            />

            {topLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={desktopLinkCls(location.pathname === link.path)}
              >
                {linkName(link)}
                <span aria-hidden="true" className={`nav-underline ${location.pathname === link.path ? "is-on" : ""}`} />
              </Link>
            ))}

            {isAuthenticated ? (
              <div className="flex shrink-0 items-center border-l border-border/30 pl-4 2xl:pl-6">
                <ProfileMenu user={profile} onSignOut={() => setShowLogoutConfirm(true)} signingOut={logoutMutation.isPending} />
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#B96F58]/40 bg-[#B96F58]/10 px-4 py-2 font-display text-xs font-semibold tracking-wider text-[#B96F58] transition-colors hover:bg-[#B96F58]/20"
              >
                <LogIn size={14} />
                {t("nav.signIn")}
              </Link>
            )}
            <LanguageSelector lightNav={lightNav} />
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setIsOpen((v) => !v)}
            className={`${roomy ? "min-[1760px]:hidden" : "xl:hidden"} p-2 ${lightNav ? "text-[#45232A]/70" : "text-foreground/70"} hover:text-primary transition-colors`}
            aria-label={isOpen ? t("nav.closeMenu") : t("nav.openMenu")}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
          >
            {isOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* ── Mobile menu ─────────────────────────────────────────────────── */}
        {isOpen && (
          <div
            id="mobile-menu"
            className={`${roomy ? "min-[1760px]:hidden" : "xl:hidden"} mt-4 pb-6 border-t border-border/30 max-h-[calc(100vh-5rem)] overflow-y-auto pr-1 overscroll-contain`}
          >
            <div className="flex flex-col gap-1 mt-4">
              <MobileAccordion
                label={t("nav.astrologySeva", {
                  defaultValue: ASTROLOGY_SEVA_LABEL,
                })}
                items={visibleAstrologySeva}
                currentPath={location.pathname}
                onNavigate={() => setIsOpen(false)}
              />
              <MobileAccordion
                label={t("nav.innerVoice", { defaultValue: INNER_VOICE_LABEL })}
                items={visibleInnerVoiceLinks}
                currentPath={location.pathname}
                onNavigate={() => setIsOpen(false)}
              />

              {/* SHOP TEMPORARILY HIDDEN — restore by removing this comment wrapper
            <Link
                to={shopLink.path}
                onClick={() => setIsOpen(false)}
                className={`mobile-nav-link font-display text-base font-medium px-2 py-2 rounded-lg transition-colors duration-300 ${
                  location.pathname.startsWith(shopLink.path)
                    ? "text-[#B96F58]"
                    : "text-foreground/70 hover:text-[#B96F58]"
                }`}
              >
                {linkName(shopLink)}
              </Link>
              */}

              {/* Live — goes straight to Live Darshan */}
              <Link
                to={liveLink.path}
                onClick={() => setIsOpen(false)}
                className={`mobile-nav-link font-display text-base font-medium px-2 py-2 rounded-lg transition-colors duration-300 ${
                  location.pathname.startsWith("/avatar-live") ? "text-[#B96F58]" : "text-foreground/70 hover:text-[#B96F58]"
                }`}
              >
                {linkName(liveLink)}
              </Link>

{/* Books & Mantras accordion */}
              <MobileAccordion
                label={t("nav.booksAndMantras", {
                  defaultValue: "Books & Mantras",
                })}
                items={booksAndMantrasLinks.map((l) => ({
                  ...l,
                  name: t(l.key, { defaultValue: l.name }),
                }))}
                currentPath={location.pathname}
                onNavigate={() => setIsOpen(false)}
              />

              {topLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className={`mobile-nav-link font-display text-base font-medium px-2 py-2 rounded-lg transition-colors duration-300 ${
                    location.pathname === link.path
                      ? "text-[#B96F58]"
                      : "text-foreground/70 hover:text-[#B96F58]"
                  }`}
                >
                  {linkName(link)}
                </Link>
              ))}

              <Link
                to="/become-astrologer"
                onClick={() => setIsOpen(false)}
                className={`mobile-nav-link font-display text-base font-medium px-2 py-2 rounded-lg transition-colors duration-300 ${
                  location.pathname === "/become-astrologer"
                    ? "text-[#B96F58]"
                    : "text-foreground/70 hover:text-[#B96F58]"
                }`}
              >
                {t("nav.joinAsAstrologer", {
                  defaultValue: "Join as Astrologer",
                })}
              </Link>

              {isAuthenticated ? (
                <div className="mobile-nav-link mt-2 border-t border-border/30 pt-3" data-testid="mobile-profile">
                  <div className="flex items-center gap-3 px-2 pb-2">
                    <ProfileAvatar user={profile} className="profile-avatar-lg" />
                    <span className="min-w-0">
                      <span className="block truncate font-display text-base font-semibold text-foreground/80">{displayName}</span>
                      {user?.email && <span className="block truncate font-body text-xs text-foreground/70">{user.email}</span>}
                    </span>
                  </div>
                  <Link to="/dashboard" onClick={() => setIsOpen(false)} className="block rounded-lg px-2 py-2.5 font-display text-base font-medium text-[#B96F58]">
                    {t("nav.myDashboard")}
                  </Link>
                  <Link to="/dashboard/profile" onClick={() => setIsOpen(false)} className="block rounded-lg px-2 py-2.5 font-display text-base font-medium text-foreground/70">
                    {t("nav.profileSettings", { defaultValue: "Profile & Settings" })}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setShowLogoutConfirm(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left font-display text-base font-medium text-[#B96F58]"
                  >
                    <LogOut size={16} aria-hidden="true" /> {t("nav.signOut")}
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="mobile-nav-link font-display text-base font-medium px-2 py-2 rounded-lg text-[#B96F58]"
                >
                  {t("nav.signIn")}
                </Link>
              )}
              <div className="mobile-nav-link px-2 pt-2">
                <LanguageSelector variant="mobile" />
              </div>
            </div>
          </div>
        )}
        <AlertDialog
          open={showLogoutConfirm}
          onOpenChange={setShowLogoutConfirm}
        >
          <AlertDialogContent className="border-[#54202e]/20 bg-[#FFF8F3] text-[#45232a]">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-display text-lg tracking-wide text-[#54202e]">
                {t("nav.confirmLogoutTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-foreground/70">
                {t("nav.confirmLogoutBody")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-[#54202e]/30 bg-transparent text-[#45232a] hover:bg-[#54202e]/5 hover:text-[#45232a]">
                {t("common.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setShowLogoutConfirm(false);
                  void handleLogout();
                }}
                className="bg-[#54202e] text-[#FCEAE1] hover:bg-[#722E40]"
              >
                {t("nav.signOut")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </nav>
    </>
  );
};

export default Navbar;
