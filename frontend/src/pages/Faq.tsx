import { useEffect } from "react";
import FaqSection from "@/components/FaqSection";

/** Standalone FAQ page (the footer links here). Reuses the homepage FAQ, including FAQs published from the admin panel. */
const Faq = () => {
  useEffect(() => {
    document.title = "FAQ | Bhagya Astro";
    return () => {
      document.title = "Bhagya Astro";
    };
  }, []);

  return (
    <div className="relative z-10 page-top min-h-[70vh] bg-home-ivory">
      <FaqSection pageTitle />
    </div>
  );
};

export default Faq;
