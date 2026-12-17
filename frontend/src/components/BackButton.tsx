import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '../context/NavigationContext';
import { BACK_PILL_CLASS, BackArrow } from './BackPill';
import { getFallback, hasPreviousAppEntry } from './backNavigation';

export { getFallback, hasPreviousAppEntry };

const BackButton = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { onBackOverride } = useNavigation();
  const { t } = useTranslation();

  // Never render on the home page, or on pages that already have their own
  // equivalent back navigation built into the layout (e.g. AI Guru's sidebar
  // "← Inner Voice" link) — otherwise the two overlap.
  if (location.pathname === '/' || location.pathname === '/inner-voice/chat') return null;

  const handleBack = () => {
    if (onBackOverride) {
      onBackOverride();
      return;
    }
    if (hasPreviousAppEntry(location.key)) {
      navigate(-1);
    } else {
      // Deep link, refresh or arrival from another site: nothing of ours to go back to, so
      // go to the logical parent. `replace` keeps the dead-end entry from being kept behind us.
      navigate(getFallback(location.pathname), { replace: true });
    }
  };

  return (
    // Placed under the navbar at the top of the page (Layout's root is position:relative) and scrolls away with
    // the page heading, instead of floating over headings, dividers and fields while the page scrolls.
    // pointer-events-none on the wrapper so it never blocks clicks outside the button.
    <div className="absolute top-[88px] left-4 md:left-6 z-40 pointer-events-none">
      <AnimatePresence mode="wait">
        <motion.button
          key={location.pathname}
          type="button"
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
          onClick={handleBack}
          data-testid="site-back"
          className={`pointer-events-auto ${BACK_PILL_CLASS}`}
        >
          <BackArrow />
          {t('common.back')}
        </motion.button>
      </AnimatePresence>
    </div>
  );
};

export default BackButton;
