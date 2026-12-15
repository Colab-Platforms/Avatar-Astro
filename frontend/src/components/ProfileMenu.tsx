import { ChevronDown, LayoutDashboard, LogOut, UserCog } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import "./profileMenu.css";

export interface ProfileUser {
  name: string;
  email?: string | null;
  image?: string | null;
}

export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? "").join("").toUpperCase() || "?";

export const ProfileAvatar = ({ user, className = "" }: { user: ProfileUser; className?: string }) => {
  const [broken, setBroken] = useState(false);
  return (
    <span aria-hidden="true" className={`profile-avatar ${className}`}>
      {user.image && !broken ? <img src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : initialsOf(user.name)}
    </span>
  );
};

/** The signed-in person's control in the header: avatar, name and a small menu (dashboard, profile settings, sign out). */
const ProfileMenu = ({ user, onSignOut, signingOut }: { user: ProfileUser; onSignOut: () => void; signingOut?: boolean }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="profile-trigger" aria-label={`${t("nav.account")}: ${user.name}`} data-testid="profile-trigger">
          <ProfileAvatar user={user} />
          <span className="profile-name">{user.name}</span>
          <ChevronDown size={14} aria-hidden="true" className={`profile-chevron ${open ? "rotate-180" : ""}`} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent key={pathname} align="end" sideOffset={12} collisionPadding={8} className="profile-menu" data-testid="profile-menu">
        <div className="profile-menu-head">
          <ProfileAvatar user={user} className="profile-avatar-lg" />
          <span className="min-w-0">
            <span className="profile-menu-name">{user.name}</span>
            {user.email && <span className="profile-menu-email">{user.email}</span>}
          </span>
        </div>
        <DropdownMenuSeparator className="profile-menu-rule" />
        <DropdownMenuItem asChild className="profile-menu-item">
          <Link to="/dashboard"><LayoutDashboard size={16} aria-hidden="true" />{t("nav.myDashboard")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="profile-menu-item">
          <Link to="/dashboard/profile"><UserCog size={16} aria-hidden="true" />{t("nav.profileSettings", { defaultValue: "Profile & Settings" })}</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="profile-menu-rule" />
        <DropdownMenuItem className="profile-menu-item profile-menu-signout" disabled={signingOut} onSelect={onSignOut}>
          <LogOut size={16} aria-hidden="true" />{t("nav.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ProfileMenu;
