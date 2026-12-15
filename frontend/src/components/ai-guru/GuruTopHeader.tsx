import { ArrowLeft, Menu } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LotusOm from "./LotusOm";
import LanguageSelector from "@/components/LanguageSelector";
import { getFallback, hasPreviousAppEntry } from "@/components/BackButton";

interface GuruTopHeaderProps {
  onOpenSidebar: () => void;
}

/** Slim header with the one guide of this chat. It is an AI, and says so. */
const GuruTopHeader = ({ onOpenSidebar }: GuruTopHeaderProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // Same rule as the site-wide back button, which is hidden on this page: go to the previous page,
  // or to the logical parent when there is none (deep link or refresh).
  const goBack = () => {
    if (hasPreviousAppEntry(location.key)) navigate(-1);
    else navigate(getFallback(location.pathname), { replace: true });
  };
  return (
    <header className="flex min-h-[56px] items-center gap-2 border-b border-primary/15 bg-[#FFF8F3]/80 px-3 py-2 backdrop-blur-xl sm:gap-3 sm:px-4 md:px-6">
      <button
        onClick={onOpenSidebar}
        className="shrink-0 rounded-lg border border-primary/15 p-2 text-muted-foreground hover:bg-primary/10 lg:hidden"
        aria-label={t("guru.header.openMenu")}
      >
        <Menu className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={goBack}
        aria-label={t("guru.header.goBack")}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#54202e]/25 px-2.5 py-2 text-sm sm:px-3 text-[#54202e] transition-colors hover:border-[#B96F58] hover:bg-[#54202e]/5"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t("common.back")}</span>
      </button>
      <div className="flex min-w-0 items-center gap-2.5" data-testid="guru-header">
        <LotusOm size={38} />
        <div className="min-w-0">
          <div className="truncate font-home-serif text-base font-semibold leading-tight text-[#592209] sm:text-lg">{t("features.ai-guru.name")}</div>
          <div className="truncate text-[11px] leading-tight text-[#6B4A37]">{t("guru.header.aiGuide")}</div>
        </div>
      </div>
      {/* The one site-wide language choice (no separate chat language): the next reply is written in it. */}
      <div className="ml-auto shrink-0" data-testid="guru-language">
        <LanguageSelector variant="desktop" />
      </div>
    </header>
  );
};

export default GuruTopHeader;
