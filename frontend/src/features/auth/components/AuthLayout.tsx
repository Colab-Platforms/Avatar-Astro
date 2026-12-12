import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="relative min-h-[100svh] overflow-x-hidden bg-background">
      <div className="grain-overlay" />

      <div className="relative z-10 flex min-h-[100svh] flex-col px-4 py-4 md:py-2 [@media(max-height:700px)]:py-1.5">
        <div className="mb-3 flex justify-center md:mb-2 [@media(max-height:700px)]:mb-1">
          <Link to="/" className="group flex items-center gap-2 select-none">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-5 w-5 text-[#54202e] transition-transform duration-500 group-hover:rotate-90"
            >
              <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" />
            </svg>
            <span className="font-display text-lg font-bold tracking-[0.25em] [@media(max-height:700px)]:text-base text-[#54202e]">
              BHAGYA
            </span>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[540px] flex-1 flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="glass-card rounded-3xl border border-border/60 p-5 shadow-[0_10px_40px_rgba(84,32,46,0.10)] md:px-8 md:py-5 [@media(max-height:700px)]:md:px-7 [@media(max-height:700px)]:md:py-3.5"
          >
            <div className="mb-5 text-center md:mb-3 [@media(max-height:700px)]:md:mb-2">
              <h1 className="font-display text-[38px] leading-tight text-primary md:text-[40px] [@media(max-height:700px)]:md:text-[30px]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-[17px] leading-snug [@media(max-height:700px)]:text-[15px] text-muted-foreground">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {children}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
