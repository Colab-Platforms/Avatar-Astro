import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { authedFetch, requireSignIn, SignInRequiredError } from '@/lib/authedFetch';
import gsap from 'gsap';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { RotateCcw, Shuffle } from 'lucide-react';
import { Link } from 'react-router-dom';
import TarotArt from '../components/tarot/TarotArt';
import TarotCardBack from '../components/tarot/TarotCardBack';
import { TarotCard, ALL_CARDS, MAJOR_ARCANA, shuffleDeck, getCategoryCardImage, tarotCardName, tarotCardKeywords, tarotCardTopLabel, tarotCategoryLabel } from '../data/tarotData';
import { TarotLandingScene } from '../components/tarot/TarotLandingScene';
import { useBackOverride } from '../context/NavigationContext';
import { API_BASE_URL } from '@/lib/api';
import TarotEducation from '../components/tarot/TarotEducation';
import { TimelineResult, KarmaResult, TIMELINE_POSITIONS, KARMA_POSITIONS, type AIReading } from '../components/tarot/TarotReadingResult';

// ─── Types ────────────────────────────────────────────────────────────────────
type Phase = 'landing' | 'opening' | 'shuffling' | 'mode' | 'question' | 'spread' | 'revealing' | 'reading';
type Mode = 'timeline' | 'karma';

// ─── Constants ────────────────────────────────────────────────────────────────

// ─── Card Theme Helper ────────────────────────────────────────────────────────
interface CardTheme { bg: string; border: string; glow: string; accent: string; dim: string; }

const SUIT_THEMES: Record<string, CardTheme> = {
  Wands:     { bg: 'linear-gradient(165deg, #1c0a00 0%, #0e0500 55%, #1a0800 100%)', border: '#54202e', glow: 'rgba(255,112,67,0.55)', accent: '#FF8A65', dim: 'rgba(255,112,67,0.3)' },
  Cups:      { bg: 'linear-gradient(165deg, #001520 0%, #000b14 55%, #001018 100%)', border: '#54202e', glow: 'rgba(41,182,246,0.55)',  accent: '#4FC3F7', dim: 'rgba(41,182,246,0.3)'  },
  Swords:    { bg: 'linear-gradient(165deg, #0c0e20 0%, #060810 55%, #0a0c1e 100%)', border: '#90A4AE', glow: 'rgba(144,164,174,0.55)', accent: '#B0BEC5', dim: 'rgba(144,164,174,0.3)' },
  Pentacles: { bg: 'linear-gradient(165deg, #081008 0%, #040a05 55%, #061008 100%)', border: '#B96F58', glow: 'rgba(102,187,106,0.55)', accent: '#81C784', dim: 'rgba(102,187,106,0.3)'  },
};

const MAJOR_THEME: CardTheme = {
  bg: 'linear-gradient(165deg, #140b1a 0%, #0a0510 55%, #120818 100%)',
  border: '#B96F58', glow: 'rgba(185, 111, 88,0.5)', accent: '#D9A38F', dim: 'rgba(252, 234, 225,0.75)',
};

const getCardTheme = (card: TarotCard): CardTheme => {
  if (card.arcana === 'major') return MAJOR_THEME;
  return SUIT_THEMES[card.suit || ''] ?? SUIT_THEMES.Swords;
};

// ─── Card back: the deck's shared celestial back (same on every card) ──────────────
const CardBackSVG: React.FC = () => <TarotCardBack />;
const CardBackImage: React.FC = () => <TarotCardBack />;

// ─── Card Face component ──────────────────────────────────────────────────────
const CardFace = ({ card, size = 'md', category }: { card: TarotCard; size?: 'sm' | 'md' | 'lg'; category?: string }) => {
  const { t } = useTranslation();
  const cardName = tarotCardName(t, card);
  const theme = getCardTheme(card);
  const isMajor = card.arcana === 'major';
  const [imgFailed, setImgFailed] = useState(false);
  const imgSrc = !imgFailed ? getCategoryCardImage(category, card) : null;

  const cfg = {
    sm: { symbol: 28, name: 8,  sub: 7,  kw: 6.5, pad: '5px 4px', numSize: 8  },
    md: { symbol: 40, name: 11, sub: 9,  kw: 8,   pad: '8px 6px', numSize: 10 },
    lg: { symbol: 52, name: 16, sub: 11, kw: 10,  pad: '10px 8px', numSize: 14 },
  }[size];

  const topLabel = tarotCardTopLabel(t, card);

  if (imgSrc) {
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '7px', overflow: 'hidden', border: `1.5px solid ${theme.border}`, background: theme.bg }}>
        <img
          src={imgSrc}
          alt={cardName}
          onError={() => setImgFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }}
        />
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: size === 'sm' ? '4px 0' : '6px 0', textAlign: 'center', background: 'linear-gradient(to bottom, #FFF8F3, transparent)' }}>
          <span style={{ fontSize: `${cfg.numSize}px`, color: '#45232a', letterSpacing: '2px', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', fontWeight: 600 }}>{topLabel}</span>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: size === 'sm' ? '4px 3px 5px' : '8px 6px 10px', textAlign: 'center', background: 'linear-gradient(to top, #FFF8F3 0%, transparent 100%)' }}>
          <span style={{ fontSize: `${cfg.name}px`, color: '#45232a', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', letterSpacing: '1px', lineHeight: 1.2 }}>{cardName}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="tarot-face" style={{
      position: 'relative', width: '100%', height: '100%',
      background: theme.bg, borderRadius: '7px', border: `1.5px solid ${theme.border}`,
      boxSizing: 'border-box', overflow: 'hidden',
    }}>
      <TarotArt card={card} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: size === 'sm' ? '4px 0 10px' : '7px 0 14px', textAlign: 'center', background: 'linear-gradient(to bottom, rgba(18,6,2,0.85), transparent)', zIndex: 1 }}>
        <span style={{ fontSize: `${cfg.numSize}px`, color: '#FCEAE1', letterSpacing: '2px', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', fontWeight: 600 }}>{topLabel}</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: cfg.pad, paddingTop: size === 'sm' ? 12 : 22, textAlign: 'center', background: 'linear-gradient(to top, rgba(18,6,2,0.94) 40%, transparent)', zIndex: 1 }}>
        <div style={{ fontSize: `${cfg.name}px`, color: '#FCEAE1', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', letterSpacing: '1px', lineHeight: 1.2, fontWeight: 600 }}>{cardName}</div>
        {size !== 'sm' && (
          <div style={{ fontSize: `${cfg.kw}px`, color: '#D9A38F', marginTop: 3, lineHeight: 1.3 }}>
            {tarotCardKeywords(t, card).slice(0, 2).join(' · ')}
          </div>
        )}
      </div>
      {isMajor && <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: `linear-gradient(90deg, transparent, ${theme.accent}, transparent)`, opacity: 0.8, zIndex: 2 }} />}
    </div>
  );
};

// ─── Floating Particles ───────────────────────────────────────────────────────
const Particles = ({ count = 40 }: { count?: number }) => {
  const particles = useMemo(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i, left: Math.random() * 100, top: Math.random() * 100,
      size: Math.random() * 3 + 1, delay: Math.random() * 5,
      duration: 5 + Math.random() * 8, type: i % 3,
    })), [count]);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: 'absolute', left: `${p.left}%`, top: `${p.top}%`,
          width: `${p.size}px`, height: `${p.size}px`, borderRadius: '50%',
          background: p.type === 0 ? '#54202e' : p.type === 1 ? 'rgba(255,248,220,0.9)' : 'rgba(84, 32, 46,0.08)',
          animation: `floatParticle ${p.duration}s ${p.delay}s ease-in-out infinite`,
          boxShadow: `0 0 ${p.size * 2}px rgba(84, 32, 46,0.7)`,
        }} />
      ))}
    </div>
  );
};

// ─── Opening Scene (legacy, kept) ────────────────────────────────────────────
const OpeningScene = ({ onBegin }: { onBegin: () => void }) => {
  const { t } = useTranslation();
  return (
  <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
    <Particles count={50} />
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.4 }}
      style={{ textAlign: 'center', zIndex: 10, padding: '0 24px', maxWidth: '700px' }}>
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 1 }}
        style={{ fontSize: 'clamp(42px, 8vw, 80px)', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', letterSpacing: '8px', lineHeight: 1.1, marginBottom: '16px', background: 'linear-gradient(135deg, #54202e 0%, #FFF8F3 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
        {t('tarot.page.opening.welcome')}<br />{t('tarot.page.opening.seeker')}
      </motion.h1>
      <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.4, type: 'spring' }}
        onClick={onBegin}
        style={{ padding: '18px 52px', fontSize: '16px', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '4px', textTransform: 'uppercase', color: '#FCEAE1', cursor: 'pointer', border: 'none', background: 'linear-gradient(135deg, #54202e 0%, #B5561A 50%, #54202e 100%)', borderRadius: '4px', boxShadow: '0 0 30px rgba(84, 32, 46,0.5)' }}>
        {t('tarot.page.opening.begin')}
      </motion.button>
    </motion.div>
  </div>
  );
};

// ─── Shuffle Scene (legacy, kept) ────────────────────────────────────────────
const ShuffleScene = ({ onComplete }: { onComplete: () => void }) => {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const cardData = useMemo(() => Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2;
    return { explodeX: Math.cos(angle) * 180, explodeY: Math.sin(angle) * 100, orbitX: Math.cos(angle) * 160, orbitY: Math.sin(angle) * 85, shuffleX: (Math.random() - 0.5) * 500, shuffleY: (Math.random() - 0.5) * 200, explodeRot: Math.random() * 720 - 360, orbitRot: (i / 20) * 360, shuffleRot: Math.random() * 360 - 180 };
  }), []);
  useEffect(() => {
    const ts = [setTimeout(() => setStep(1), 400), setTimeout(() => setStep(2), 2200), setTimeout(() => setStep(3), 4200), setTimeout(() => setStep(4), 5800), setTimeout(onComplete, 7200)];
    return () => ts.forEach(clearTimeout);
  }, [onComplete]);
  const getAnimate = (card: typeof cardData[0]) => {
    if (step === 0) return { x: 0, y: 0, rotate: 0, scale: 0 };
    if (step === 1) return { x: card.explodeX, y: card.explodeY, rotate: card.explodeRot, scale: 0.7 };
    if (step === 2) return { x: card.orbitX, y: card.orbitY, rotate: card.orbitRot, scale: 0.75 };
    if (step === 3) return { x: card.shuffleX, y: card.shuffleY, rotate: card.shuffleRot, scale: 0.8 };
    return { x: (Math.random() - 0.5) * 800, y: (Math.random() - 0.5) * 400, rotate: Math.random() * 360, scale: 0 };
  };
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
      <Particles count={30} />
      <div style={{ position: 'relative', width: 1, height: 1 }}>
        {cardData.map((card, i) => (
          <motion.div key={i} animate={getAnimate(card)} transition={{ duration: step === 3 ? 0.4 : 1.2, delay: i * 0.04 }}
            style={{ position: 'absolute', width: 60, height: 92, left: -30, top: -46, borderRadius: '5px', overflow: 'hidden' }}>
            <CardBackSVG />
          </motion.div>
        ))}
      </div>
      <button onClick={onComplete} style={{ position: 'absolute', bottom: '30px', background: 'transparent', border: '1px solid rgba(84, 32, 46,0.3)', color: '#54202e', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '3px', fontSize: '11px', padding: '8px 20px', cursor: 'pointer', textTransform: 'uppercase', borderRadius: '2px' }}>{t('tarot.page.opening.skip')}</button>
    </div>
  );
};

// ─── Category card: sequential 3D entrance, gold light sweep, hover tilt, selection animation ──────────────
const CategoryCard = ({ idx, color, label, art, scene, chosen, dim, reduce, onPick }: {
  idx: number; color: string; label: string; art?: string; scene?: React.ReactNode;
  chosen: boolean; dim: boolean; reduce: boolean; onPick: () => void;
}) => {
  const tiltRef = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState(false);
  const move = (e: React.MouseEvent) => {
    const el = tiltRef.current;
    if (reduce || !el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg)`;
  };
  const leave = () => { setHot(false); if (tiltRef.current) tiltRef.current.style.transform = ''; };
  const lit = hot || chosen;
  return (
    <motion.div
      className="qs-cat-card"
      initial={reduce ? false : { opacity: 0, y: 44, rotateX: -22, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      transition={{ duration: reduce ? 0 : 0.85, delay: reduce ? 0 : 0.55 + idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
      style={{ width: 232, flexShrink: 0, position: 'relative', cursor: 'pointer', transformPerspective: 900 }}>
      <motion.div
        role="button" tabIndex={0} aria-label={label}
        onMouseEnter={() => setHot(true)} onMouseMove={move} onMouseLeave={leave}
        onFocus={() => setHot(true)} onBlur={leave}
        onClick={onPick}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } }}
        animate={{ y: chosen ? -10 : hot ? -8 : 0, scale: chosen ? 1.035 : 1, opacity: dim ? 0.42 : 1 }}
        transition={{ duration: reduce ? 0 : 0.32, ease: 'easeOut' }}
        style={{ outline: 'none' }}>
        <div ref={tiltRef} style={{ transition: 'transform 0.18s ease-out', willChange: 'transform' }}>
          <div className="qs-cat-frame" style={{
            position: 'relative', borderRadius: 16, overflow: 'hidden', paddingTop: 26, background: '#FFF8F3',
            border: `1px solid ${lit ? '#D4AE58' : 'rgba(201,139,42,0.3)'}`,
            boxShadow: chosen
              ? '0 0 0 2px #E3C77E, 0 0 38px rgba(201,162,75,0.5), 0 20px 40px -10px rgba(84,32,46,0.4)'
              : hot
                ? '0 0 0 1px rgba(212,174,88,0.65), 0 0 26px rgba(201,162,75,0.28), 0 18px 34px -10px rgba(84,32,46,0.42)'
                : '0 0 12px rgba(201,162,75,0.10), 0 8px 22px -10px rgba(84,32,46,0.28)',
            transition: 'box-shadow 0.35s, border-color 0.35s',
          }}>
            <div className="qs-cat-img" style={{ height: 200, overflow: 'hidden', position: 'relative' }}>
              {art
                ? <img src={art} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }} />
                : scene}
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, background: 'linear-gradient(to bottom, transparent, #FFF8F3)', pointerEvents: 'none' }} />
            </div>
            <div className="qs-cat-label-wrap" style={{ padding: '16px 12px 20px', textAlign: 'center', background: '#FFF8F3', minHeight: 64, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span className="qs-cat-label" style={{
                fontFamily: "'Cinzel',serif", fontSize: 24, fontWeight: 700, letterSpacing: '0.02em',
                textTransform: 'uppercase', transition: 'color 0.3s', lineHeight: 1.15, color: lit ? color : '#45232a',
              }}>{label}</span>
            </div>
            <span className="qs-sweep" aria-hidden="true" style={{ animationDelay: `${(0.55 + idx * 0.1 + 0.55).toFixed(2)}s` }} />
            {chosen && <span className="qs-pulse" aria-hidden="true" />}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

// ─── Question Select Scene ────────────────────────────────────────────────────
const QuestionSelectScene = ({ onSelect }: { onSelect: (q: string) => void }) => {
  const { t } = useTranslation();
  const reduce = !!useReducedMotion();
  const [chosen, setChosen] = useState<string | null>(null);
  const pickTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(pickTimer.current), []);
  // A short selection animation (the card lifts and a gold ring pulses, the others dim), then the existing handler runs.
  const pick = (id: string) => {
    if (chosen) return;
    if (reduce) { onSelect(id); return; }
    setChosen(id);
    pickTimer.current = setTimeout(() => onSelect(id), 460);
  };
  // Rise-in for the hero lines: eyebrow, then heading, then description, then the prompt.
  const rise = (delay: number) => (reduce ? {} : {
    initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
  });
  const canRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canRef.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const resize = () => { c.width = window.innerWidth; c.height = window.innerHeight; };
    resize(); window.addEventListener('resize', resize);
    // A few champagne-gold motes drifting slowly upward; with reduced motion they are drawn once and stay still.
    const motes = Array.from({ length: 26 }, () => ({
      x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
      r: Math.random() * 1.3 + 0.7, a: Math.random() * 0.4 + 0.25, v: Math.random() * 0.14 + 0.05, p: Math.random() * Math.PI * 2,
    }));
    let f = 0, rid = 0;
    const draw = () => {
      ctx.clearRect(0, 0, c.width, c.height); f++;
      motes.forEach((m) => {
        if (!reduce) { m.y -= m.v; if (m.y < -4) { m.y = c.height + 4; m.x = Math.random() * c.width; } }
        const tw = Math.sin(m.p + f * 0.012) * 0.25 + 0.75;
        ctx.beginPath(); ctx.arc(m.x + Math.sin(m.p + f * 0.004) * 6, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(201,162,75,${m.a * tw})`; ctx.fill();
      });
      if (!reduce) rid = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(rid); window.removeEventListener('resize',resize); };
  }, [reduce]);

  const meta: Record<string,{icon:string;bg:string;color:string}> = {
    'Career':      {icon:'📈',bg:'#120a00',color:'#54202e'},
    'Love':        {icon:'❤️',bg:'#1a0015',color:'#54202e'},
    'Marriage':    {icon:'💍',bg:'#150a00',color:'#45232a'},
    'Business':    {icon:'🚀',bg:'#001520',color:'#805B58'},
    'Finance':     {icon:'🪙',bg:'#120e00',color:'#805B58'},
    'Health':      {icon:'🧘',bg:'#001208',color:'#45232a'},
    'Life Purpose':{icon:'✦', bg:'#0d0020',color:'#54202e'},
  };

  const cardArt: Record<string,string> = {
    'Career':       '/images/tarot-categories/careers.png',
    'Love':         '/images/tarot-categories/loves.png',
    'Marriage':     '/images/tarot-categories/marriage.png',
    'Business':     '/images/tarot-categories/business.png',
    'Finance':      '/images/tarot-categories/finance.png',
    'Health':       '/images/tarot-categories/health.png',
    'Life Purpose': '/images/tarot-categories/lifepurpose.png',
  };

  const scenes: Record<string, React.ReactNode> = {
    'Career': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <linearGradient id="qsCrBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#030818"/><stop offset="70%" stopColor="#0c1840"/><stop offset="100%" stopColor="#1a2860"/></linearGradient>
          <radialGradient id="qsCrGl" cx="50%" cy="68%" r="40%"><stop offset="0%" stopColor="#54202e" stopOpacity="0.75"/><stop offset="100%" stopColor="#FF8C00" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsCrBg)"/>
        <ellipse cx="105" cy="105" rx="90" ry="38" fill="url(#qsCrGl)"/>
        {[[8,95,14,25],[24,87,11,33],[37,76,16,44],[55,67,18,53],[75,57,20,63],[97,50,22,70],[121,60,18,60],[141,70,15,50],[158,78,16,42],[176,86,13,34],[191,91,11,29]].map(([x,y,w,h],i)=>(
          <rect key={i} x={x} y={y} width={w} height={h} fill={i>=4&&i<=6?'#060b20':'#08102e'}/>
        ))}
        {[[79,60],[84,68],[98,53],[103,61],[110,54],[101,70]].map(([x,y],i)=>(
          <rect key={i} x={x} y={y} width="2.5" height="3.5" fill="rgba(84, 32, 46,0.75)"/>
        ))}
        <polygon points="96,155 114,155 112,128 98,128" fill="rgba(255,180,0,0.2)"/>
        <polygon points="99,128 111,128 109,108 101,108" fill="rgba(255,180,0,0.28)"/>
        <polygon points="101,108 109,108 108,93 102,93" fill="rgba(255,180,0,0.35)"/>
        <circle cx="105" cy="84" r="3.5" fill="#111"/>
        <rect x="102.5" y="87.5" width="5" height="9" fill="#111" rx="1"/>
        <line x1="105" y1="92" x2="101" y2="99" stroke="#111" strokeWidth="1.8" strokeLinecap="round"/>
        <line x1="105" y1="92" x2="109" y2="99" stroke="#111" strokeWidth="1.8" strokeLinecap="round"/>
        <line x1="103" y1="88" x2="99" y2="94" stroke="#111" strokeWidth="1.8" strokeLinecap="round"/>
        <line x1="107" y1="88" x2="111" y2="94" stroke="#111" strokeWidth="1.8" strokeLinecap="round"/>
        {[[22,18],[55,10],[145,14],[175,20],[30,38],[160,34]].map(([x,y],i)=>(
          <circle key={i} cx={x} cy={y} r="0.8" fill="white" opacity="0.55"/>
        ))}
      </svg>
    ),
    'Love': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <radialGradient id="qsLvBg" cx="50%" cy="35%" r="65%"><stop offset="0%" stopColor="#3d0a50"/><stop offset="100%" stopColor="#090318"/></radialGradient>
          <radialGradient id="qsLvMn" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#FF69B4" stopOpacity="0.75"/><stop offset="55%" stopColor="#9B59B6" stopOpacity="0.4"/><stop offset="100%" stopColor="#3d0a50" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsLvBg)"/>
        <circle cx="105" cy="62" r="48" fill="url(#qsLvMn)"/>
        <circle cx="105" cy="62" r="34" fill="#B060D8" opacity="0.45"/>
        <circle cx="105" cy="62" r="22" fill="#D080FF" opacity="0.45"/>
        <circle cx="118" cy="56" r="30" fill="#09031a" opacity="0.72"/>
        <rect x="0" y="126" width="210" height="29" fill="#060212"/>
        <ellipse cx="105" cy="126" rx="88" ry="7" fill="#3d0a50" opacity="0.35"/>
        <rect x="16" y="90" width="5" height="38" fill="#180a2e"/>
        {[[-9,78],[0,70],[9,78],[-5,85],[5,85]].map(([dx,dy],i)=>(<ellipse key={i} cx={18+dx} cy={dy} rx="11" ry="9" fill="#FF69B4" opacity="0.5"/>))}
        <rect x="189" y="90" width="5" height="38" fill="#180a2e"/>
        {[[9,78],[0,70],[-9,78],[5,85],[-5,85]].map(([dx,dy],i)=>(<ellipse key={i} cx={191+dx} cy={dy} rx="11" ry="9" fill="#FF69B4" opacity="0.5"/>))}
        <circle cx="91" cy="116" r="5.5" fill="#0a0420"/><ellipse cx="91" cy="128" rx="5.5" ry="8" fill="#0a0420"/>
        <circle cx="119" cy="116" r="5.5" fill="#0a0420"/><ellipse cx="119" cy="128" rx="5.5" ry="8" fill="#0a0420"/>
        {[[32,18],[60,10],[152,12],[178,20],[42,32]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="0.9" fill="white" opacity="0.7"/>))}
        {[[62,50],[148,46],[68,92],[140,88]].map(([x,y],i)=>(<ellipse key={i} cx={x} cy={y} rx="2" ry="1.3" fill="#FF69B4" opacity="0.5" transform={`rotate(${i*35},${x},${y})`}/>))}
      </svg>
    ),
    'Marriage': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <radialGradient id="qsMrBg" cx="50%" cy="50%" r="60%"><stop offset="0%" stopColor="#1c1035"/><stop offset="100%" stopColor="#06040e"/></radialGradient>
          <radialGradient id="qsMrGl" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#54202e" stopOpacity="0.5"/><stop offset="100%" stopColor="#FF8C00" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsMrBg)"/>
        <ellipse cx="105" cy="88" rx="65" ry="58" fill="url(#qsMrGl)"/>
        <rect x="18" y="35" width="14" height="108" fill="#100820" stroke="rgba(201,139,42,0.35)" strokeWidth="0.8"/>
        <rect x="16" y="33" width="18" height="6" fill="#1c1040" stroke="rgba(201,139,42,0.45)" strokeWidth="0.6"/>
        <rect x="16" y="137" width="18" height="6" fill="#1c1040" stroke="rgba(201,139,42,0.35)" strokeWidth="0.6"/>
        <rect x="178" y="35" width="14" height="108" fill="#100820" stroke="rgba(201,139,42,0.35)" strokeWidth="0.8"/>
        <rect x="176" y="33" width="18" height="6" fill="#1c1040" stroke="rgba(201,139,42,0.45)" strokeWidth="0.6"/>
        <rect x="176" y="137" width="18" height="6" fill="#1c1040" stroke="rgba(201,139,42,0.35)" strokeWidth="0.6"/>
        <path d="M32,38 Q105,16 178,38" stroke="rgba(201,139,42,0.45)" strokeWidth="1.8" fill="none"/>
        <circle cx="88" cy="88" r="28" fill="none" stroke="#54202e" strokeWidth="7" opacity="0.92"/>
        <circle cx="88" cy="88" r="28" fill="none" stroke="#FFF8DC" strokeWidth="2.5" opacity="0.35"/>
        <circle cx="122" cy="88" r="23" fill="none" stroke="#C98B2A" strokeWidth="7" opacity="0.92"/>
        <circle cx="122" cy="88" r="23" fill="none" stroke="#FFD97A" strokeWidth="2.5" opacity="0.35"/>
        <ellipse cx="80" cy="79" rx="7" ry="3" fill="rgba(255,255,200,0.28)" transform="rotate(-30,80,79)"/>
        <ellipse cx="116" cy="82" rx="6" ry="2.5" fill="rgba(255,255,200,0.22)" transform="rotate(-25,116,82)"/>
        {[[55,52],[158,58],[105,42],[68,132],[142,130],[48,98],[162,104],[105,148]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r={i%2===0?1.3:0.9} fill="rgba(84, 32, 46,0.55)"/>))}
      </svg>
    ),
    'Business': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <linearGradient id="qsBsBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#01060e"/><stop offset="100%" stopColor="#040f1e"/></linearGradient>
          <radialGradient id="qsBsEx" cx="50%" cy="85%" r="40%"><stop offset="0%" stopColor="#FF6600" stopOpacity="0.85"/><stop offset="100%" stopColor="#FF2200" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsBsBg)"/>
        {[[22,18],[62,10],[132,8],[172,14],[42,34],[158,30],[82,22],[108,5]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="0.9" fill="white" opacity="0.65"/>))}
        <ellipse cx="28"  cy="146" rx="38" ry="14" fill="rgba(200,210,220,0.17)"/>
        <ellipse cx="65"  cy="140" rx="48" ry="18" fill="rgba(200,210,220,0.21)"/>
        <ellipse cx="105" cy="136" rx="55" ry="21" fill="rgba(200,210,220,0.24)"/>
        <ellipse cx="148" cy="140" rx="48" ry="18" fill="rgba(200,210,220,0.21)"/>
        <ellipse cx="182" cy="146" rx="38" ry="14" fill="rgba(200,210,220,0.17)"/>
        <ellipse cx="105" cy="138" rx="20" ry="30" fill="url(#qsBsEx)"/>
        <polygon points="93,126 105,155 117,126" fill="#FF4500" opacity="0.92"/>
        <polygon points="97,126 105,148 113,126" fill="#FF8C00" opacity="0.88"/>
        <polygon points="100,126 105,140 110,126" fill="#54202e" opacity="0.85"/>
        <rect x="92" y="62" width="26" height="64" fill="#C0C8D8" rx="4"/>
        <polygon points="92,62 105,26 118,62" fill="#D0D8E8"/>
        <circle cx="105" cy="76" r="7.5" fill="#0a1a38" stroke="rgba(80,150,220,0.65)" strokeWidth="1.5"/>
        <circle cx="105" cy="76" r="5" fill="#06102a"/>
        <circle cx="102" cy="74" r="1.4" fill="rgba(84, 32, 46,0.1)"/>
        <rect x="92" y="92" width="26" height="3.5" fill="rgba(0,180,255,0.45)" rx="1"/>
        <polygon points="92,108 78,130 92,124" fill="#A0A8B8"/>
        <polygon points="118,108 132,130 118,124" fill="#A0A8B8"/>
      </svg>
    ),
    'Finance': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <radialGradient id="qsFnBg" cx="50%" cy="80%" r="70%"><stop offset="0%" stopColor="#1c1200"/><stop offset="100%" stopColor="#060408"/></radialGradient>
          <radialGradient id="qsFnGl" cx="50%" cy="40%" r="55%"><stop offset="0%" stopColor="#54202e" stopOpacity="0.65"/><stop offset="100%" stopColor="#CC8800" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsFnBg)"/>
        <rect x="0" y="128" width="210" height="27" fill="#0c0800"/>
        <ellipse cx="105" cy="78" rx="62" ry="72" fill="url(#qsFnGl)"/>
        <rect x="97" y="98" width="16" height="42" fill="#1a0e00" rx="3"/>
        {[[105,108,62,82],[105,102,145,74],[105,98,82,62],[105,97,128,58],[105,92,105,52],[62,82,46,65],[62,82,70,58],[145,74,158,56],[145,74,132,54]].map(([x1,y1,x2,y2],i)=>(
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1a0e00" strokeWidth={5-i*0.4} strokeLinecap="round"/>
        ))}
        {[[46,60,20],[70,54,18],[105,46,20],[132,50,18],[158,52,20],[62,76,16],[90,56,17],[120,54,17],[148,68,16],[78,44,14],[108,38,16],[126,44,14]].map(([x,y,r],i)=>(
          <circle key={i} cx={x} cy={y} r={r} fill={i%2===0?'#CC8800':'#54202e'} opacity={i%2===0?0.72:0.5}/>
        ))}
        {[[72,2],[85,2],[100,3],[115,2],[128,2]].map(([x,h],i)=>(
          <g key={i}>
            <ellipse cx={x} cy={138} rx="6.5" ry="2.5" fill="#CC8800"/>
            <rect x={x-6.5} y={138-h*3} width="13" height={h*3} fill="#BB7700"/>
            <ellipse cx={x} cy={138-h*3} rx="6.5" ry="2.5" fill="#54202e"/>
          </g>
        ))}
      </svg>
    ),
    'Health': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <radialGradient id="qsHlBg" cx="50%" cy="80%" r="70%"><stop offset="0%" stopColor="#021a0a"/><stop offset="100%" stopColor="#020806"/></radialGradient>
          <radialGradient id="qsHlGl" cx="50%" cy="60%" r="42%"><stop offset="0%" stopColor="#00FF88" stopOpacity="0.52"/><stop offset="100%" stopColor="#00CC44" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsHlBg)"/>
        {[[0,1],[24,0],[48,1],[158,0],[174,1],[192,0]].map(([x,o],i)=>(
          <g key={i}>
            <rect x={x+7} y={62+o*12} width="9" height={90} fill="#010e03" rx="2"/>
            <ellipse cx={x+11} cy={58+o*12} rx="20" ry="30" fill="#011503" opacity="0.92"/>
          </g>
        ))}
        <rect x="0" y="138" width="210" height="17" fill="#010802"/>
        <circle cx="105" cy="104" r="58" fill="url(#qsHlGl)"/>
        {[48,38,28,20,14].map((r,i)=>(<circle key={i} cx="105" cy="104" r={r} fill="none" stroke={`rgba(0,255,${100+i*22},${0.14+i*0.05})`} strokeWidth="0.9"/>))}
        <circle cx="105" cy="82" r="7.5" fill="#0a1a08" stroke="rgba(0,255,100,0.3)" strokeWidth="0.5"/>
        <ellipse cx="105" cy="98" rx="9.5" ry="13" fill="#0a1a08" stroke="rgba(0,255,100,0.18)" strokeWidth="0.5"/>
        <path d="M95.5,93 Q83,104 80,112" stroke="#0a1a08" strokeWidth="5.5" strokeLinecap="round" fill="none"/>
        <path d="M114.5,93 Q127,104 130,112" stroke="#0a1a08" strokeWidth="5.5" strokeLinecap="round" fill="none"/>
        <ellipse cx="88"  cy="122" rx="11" ry="6" fill="#0a1a08"/>
        <ellipse cx="122" cy="122" rx="11" ry="6" fill="#0a1a08"/>
        {[82,90,98,106].map((y,i)=>(<circle key={i} cx="105" cy={y} r="2.2" fill={`rgba(0,255,${80+i*45},0.72)`}/>))}
      </svg>
    ),
    'Life Purpose': (
      <svg viewBox="0 0 210 155" preserveAspectRatio="xMidYMid slice" style={{width:'100%',height:'100%',display:'block'}}>
        <defs>
          <radialGradient id="qsLpBg" cx="50%" cy="50%" r="60%"><stop offset="0%" stopColor="#1a0a38"/><stop offset="100%" stopColor="#040312"/></radialGradient>
          <radialGradient id="qsLpGl" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#9B59D0" stopOpacity="0.82"/><stop offset="55%" stopColor="#5B2D90" stopOpacity="0.38"/><stop offset="100%" stopColor="#1a0a38" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="210" height="155" fill="url(#qsLpBg)"/>
        {[[15,20],[45,10],[82,8],[132,12],[168,18],[182,30],[25,45],[195,50],[10,62]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="0.9" fill="white" opacity="0.65"/>))}
        <circle cx="105" cy="74" r="58" fill="url(#qsLpGl)"/>
        {[52,43,35,27,20].map((r,i)=>(<circle key={i} cx="105" cy="74" r={r} fill="none" stroke={`rgba(${185-i*8},${108+i*14},255,${0.22+i*0.08})`} strokeWidth={i===0?1.6:0.8}/>))}
        <circle cx="105" cy="74" r="14" fill="rgba(200,150,255,0.38)"/>
        <circle cx="105" cy="74" r="8"  fill="rgba(220,180,255,0.48)"/>
        <circle cx="105" cy="74" r="4"  fill="rgba(255,230,255,0.62)"/>
        <path d="M50,130 L50,74 Q50,26 105,26 Q160,26 160,74 L160,130" stroke="rgba(180,100,255,0.62)" strokeWidth="2.2" fill="none"/>
        <rect x="0" y="133" width="210" height="22" fill="#030210"/>
        <circle cx="105" cy="120" r="4.5" fill="#08051a"/>
        <rect x="102" y="124" width="6" height="10" fill="#08051a" rx="1"/>
      </svg>
    ),
  };

  const allIds = ['Career','Love','Marriage','Business','Finance','Health','Life Purpose'];

  return (
    // The site layout already gives <main> its top space under the navbar, so only ~36px more is added here.
    <div className="pt-[66px] sm:pt-[44px]" style={{
      minHeight:'100vh', width:'100%', position:'relative', overflow:'hidden',
      background:'#FCEAE1',
      display:'flex', flexDirection:'column', alignItems:'center',
      paddingBottom:50, boxSizing:'border-box',
    }}>
      <canvas ref={canRef} style={{position:'fixed',inset:0,pointerEvents:'none',zIndex:0}}/>

      {/* soft nebula glow — kept minimal, no bright purple blobs */}
      <div className="qs-glow" aria-hidden="true" style={{position:'absolute',inset:'-10%',pointerEvents:'none',zIndex:0,
        background:'radial-gradient(ellipse 46% 34% at 50% 0%, rgba(122,48,66,0.16) 0%, transparent 72%),'
                  +'radial-gradient(ellipse 40% 30% at 12% 86%, rgba(185,111,88,0.12) 0%, transparent 72%),'
                  +'radial-gradient(ellipse 40% 30% at 88% 86%, rgba(201,162,75,0.10) 0%, transparent 72%)'}}/>


      <div style={{position:'relative',zIndex:10,width:'100%',maxWidth:1300,padding:'0 clamp(14px, 4vw, 20px)',boxSizing:'border-box'}}>
        <div style={{textAlign:'center',marginBottom:'clamp(16px, 2.2vw, 26px)',position:'relative'}}>
          {/* a slow, faint champagne shimmer behind the heading */}
          <div className="qs-shimmer" aria-hidden="true" />
          <motion.div {...rise(0.05)} style={{display:'flex',justifyContent:'center',marginBottom:12,position:'relative'}}>
            <p className="qs-eyebrow">
              <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M6 0.5L7.2 4.8L11.5 6L7.2 7.2L6 11.5L4.8 7.2L0.5 6L4.8 4.8Z" fill="#C9A24B"/></svg>
              {FEATURES.tarot.name}
              <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M6 0.5L7.2 4.8L11.5 6L7.2 7.2L6 11.5L4.8 7.2L0.5 6L4.8 4.8Z" fill="#C9A24B"/></svg>
            </p>
          </motion.div>

          <motion.h1 {...rise(0.2)} className="qs-title" style={{position:'relative'}}>
            <span className="qs-title-line">{t('tarot.page.question.line1')}</span>{' '}
            <span className="qs-title-line">{t('tarot.page.question.line2')}</span>
          </motion.h1>
          <motion.p {...rise(0.35)} className="qs-desc" style={{position:'relative'}}>{FEATURES.tarot.subtitle}</motion.p>

          <motion.div {...rise(0.5)} className="qs-choose" style={{position:'relative'}}>
            <span className="qs-choose-orn" aria-hidden="true"><i /></span>
            <p>{t('tarot.page.question.choose')}</p>
            <span className="qs-choose-orn qs-choose-orn--r" aria-hidden="true"><i /></span>
          </motion.div>
        </div>

        <div className="qs-tarot-grid">
          {allIds.map((id, idx) => (
            <CategoryCard key={id} idx={idx} color={meta[id].color} label={tarotCategoryLabel(t, id)} art={cardArt[id]} scene={scenes[id]}
              chosen={chosen === id} dim={!!chosen && chosen !== id} reduce={reduce} onPick={() => pick(id)} />
          ))}
        </div>

        <style>{`
          .qs-tarot-grid {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 28px 28px;
            max-width: 1060px;
            margin: 0 auto;
            perspective: 1200px;
          }
          .qs-eyebrow { display: inline-flex; align-items: center; gap: 10px; margin: 0; padding: 5px 16px; border-radius: 999px; border: 1px solid rgba(201,162,75,.45); background: rgba(255,248,243,.6);
            font: 600 11.5px/1 'DM Sans', system-ui, sans-serif; letter-spacing: .3em; text-transform: uppercase; color: #8E5A44; }
          .qs-title { margin: 0 auto; max-width: 980px; text-align: center; font-family: 'Cinzel', Georgia, serif; font-weight: 600; color: #54202e;
            font-size: clamp(1.625rem, 1.1rem + 2.5vw, 2.75rem); line-height: 1.18; letter-spacing: .01em; text-wrap: balance; }
          .qs-title-line { display: inline; }
          @media (max-width: 560px) { .qs-title-line { display: block; } }
          .qs-desc { margin: 10px auto 0; max-width: 34rem; font: 400 clamp(15px, 3.4vw, 17px)/1.65 'DM Sans', system-ui, sans-serif; color: rgba(69,35,42,.78); text-wrap: balance; }
          .qs-choose { display: flex; align-items: center; justify-content: center; gap: clamp(10px, 3vw, 16px); margin-top: 14px; }
          .qs-choose p { margin: 0; font: italic 500 clamp(1.0625rem, 0.95rem + 0.6vw, 1.3125rem)/1.3 'Playfair Display', Georgia, serif; color: #6B2D3B; letter-spacing: .01em; text-align: center; }
          .qs-choose-orn { display: inline-flex; align-items: center; gap: 6px; width: clamp(26px, 7vw, 54px); }
          .qs-choose-orn::before { content: ""; flex: 1; height: 1px; background: linear-gradient(to right, transparent, #C9A24B); }
          .qs-choose-orn i { width: 6px; height: 6px; background: #C9A24B; transform: rotate(45deg); flex: none; }
          .qs-choose-orn--r { flex-direction: row-reverse; }
          .qs-choose-orn--r::before { background: linear-gradient(to left, transparent, #C9A24B); }
          .qs-shimmer { position: absolute; left: 50%; top: 44%; width: min(760px, 92%); height: 130px; transform: translate(-50%, -50%); pointer-events: none; border-radius: 50%;
            background: radial-gradient(ellipse at 50% 50%, rgba(212,174,88,.30) 0%, rgba(212,174,88,.10) 45%, transparent 72%); filter: blur(14px); animation: qsShimmer 9s ease-in-out infinite alternate; will-change: opacity, transform; }
          @keyframes qsShimmer { from { opacity: .45; transform: translate(-54%, -50%) scale(.96); } to { opacity: .95; transform: translate(-46%, -50%) scale(1.04); } }
          .qs-glow { animation: qsDrift 22s ease-in-out infinite alternate; will-change: transform; }
          @keyframes qsDrift { from { transform: translate3d(-1.5%, -1%, 0) scale(1); opacity: .85; } to { transform: translate3d(1.5%, 1.2%, 0) scale(1.04); opacity: 1; } }
          /* A champagne-gold light that runs once along the card's border, and again when the card is hovered. */
          .qs-sweep {
            position: absolute; inset: 0; border-radius: 16px; padding: 1.5px; pointer-events: none;
            background: linear-gradient(115deg, transparent 38%, rgba(240,217,160,.95) 50%, transparent 62%) no-repeat;
            background-size: 260% 100%; background-position: 160% 0;
            -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
            -webkit-mask-composite: xor; mask-composite: exclude;
            animation: qsSweepA 1.5s ease-out both;
          }
          .qs-cat-card:hover .qs-sweep { animation: qsSweepB 1.1s ease-out both; }
          @keyframes qsSweepA { from { background-position: 160% 0; } to { background-position: -60% 0; } }
          @keyframes qsSweepB { from { background-position: 160% 0; } to { background-position: -60% 0; } }
          .qs-pulse { position: absolute; inset: 0; border-radius: 16px; border: 2px solid rgba(227,199,126,.9); pointer-events: none; animation: qsPulse .6s ease-out both; }
          @keyframes qsPulse { from { transform: scale(1); opacity: .9; } to { transform: scale(1.09); opacity: 0; } }
          @media (prefers-reduced-motion: reduce) {
            .qs-glow, .qs-sweep, .qs-pulse, .qs-shimmer { animation: none !important; }
            .qs-sweep { display: none; }
          }
          @media (max-width: 640px) {
            .qs-tarot-grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 28px 14px;
            }
            .qs-tarot-grid .qs-cat-card {
              width: 100% !important;
              max-width: 220px;
              justify-self: center;
            }
            .qs-tarot-grid .qs-cat-card:last-child:nth-child(odd) {
              grid-column: 1 / -1;
              max-width: calc(50% - 7px);
            }
            .qs-tarot-grid .qs-cat-img { height: 132px !important; }
            .qs-tarot-grid .qs-cat-label-wrap { padding: 12px 8px 14px !important; min-height: 52px !important; }
            .qs-tarot-grid .qs-cat-label { font-size: 16px !important; }
          }
          @media (max-width: 340px) {
            .qs-tarot-grid { grid-template-columns: 1fr; }
            .qs-tarot-grid .qs-cat-card:last-child:nth-child(odd) { max-width: 220px; }
          }
        `}</style>

        <div style={{textAlign:'center',marginTop:'clamp(24px, 3vw, 36px)'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'clamp(8px, 3vw, 14px)',opacity:0.9}}>
            <div style={{width:'clamp(18px, 8vw, 55px)',height:1,background:'linear-gradient(to right,transparent,rgba(84, 32, 46,0.55))'}}/>
            <span style={{fontFamily:"'DM Sans', system-ui, sans-serif",fontSize:14,color:'#54202e',letterSpacing:'clamp(0.08em, 0.4vw, 0.2em)',textAlign:'center'}}>{t('tarot.page.question.within')}</span>
            <div style={{width:'clamp(18px, 8vw, 55px)',height:1,background:'linear-gradient(to left,transparent,rgba(84, 32, 46,0.55))'}}/>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Card Spread Scene ────────────────────────────────────────────────────────
type UIPhase = 'animating' | 'idle';
type ButtonLabel = 'Shuffle Cards' | 'Shuffling…' | 'The Cards Are Ready';
const BUTTON_LABEL_KEYS: Record<ButtonLabel, string> = {
  'Shuffle Cards': 'tarot.page.spread.shuffle',
  'Shuffling…': 'tarot.page.spread.shuffling',
  'The Cards Are Ready': 'tarot.page.spread.ready',
};
type ShuffleStyle =
  | 'Casino Riffle Shuffle' | 'Hindu Shuffle' | 'Overhand Shuffle' | 'Bridge Shuffle'
  | 'Waterfall Shuffle' | 'Spiral Shuffle' | 'Arc Toss' | 'Circular Orbit'
  | 'Double Split Shuffle' | 'Flying Cards' | 'Magic Levitation' | 'Cosmic Shuffle';

const COMMON_STYLES: Exclude<ShuffleStyle, 'Cosmic Shuffle'>[] = [
  'Casino Riffle Shuffle', 'Hindu Shuffle', 'Overhand Shuffle', 'Bridge Shuffle',
  'Waterfall Shuffle', 'Spiral Shuffle', 'Arc Toss', 'Circular Orbit',
  'Double Split Shuffle', 'Flying Cards', 'Magic Levitation',
];
const COSMIC_PROBABILITY = 0.05;

const FAN_W = 200;
const FAN_H = 302;
const FAN_COUNT = 20;
const FAN_CONTAINER_H = 460;
const X_STEP = 54;      // ~27% of card width stays visible per step (70-75% overlap)
const BASE_GAP = 16;    // half-gap between the two center cards — "almost touching"
const RISE_STEP = 11;   // px, linear staircase rise per step outward
const ANGLE_STEP = 2;   // deg, linear rotation step outward (center-left = -2°, next -4°, ...)

/** Pure function — the resting "staircase" transform for card index i. y is up-negative. */
const getRestTransform = (i: number, total: number) => {
  const half = i < total / 2 ? -1 : 1;
  const step = i < total / 2 ? (total / 2 - 1 - i) : (i - total / 2);
  return {
    x: half * (BASE_GAP + step * X_STEP),
    y: -(20 + step * RISE_STEP),
    rot: half * (step + 1) * ANGLE_STEP,
    step, half,
  };
};

interface ShuffleStep {
  x: (i: number) => number;
  y: (i: number) => number;
  rot: (i: number) => number;
  scale?: (i: number) => number;
  dur: number;
  ease: string;
}

/** Three-ish keyframe choreography per named shuffle style — momentum out, momentum back, spring settle. */
const buildShuffleSteps = (style: ShuffleStyle, rotMult: number): ShuffleStep[] => {
  const T = FAN_COUNT;
  switch (style) {
    case 'Casino Riffle Shuffle': return [
      { x: i => (i < T / 2 ? -1 : 1) * 46, y: () => -16, rot: i => (i < T / 2 ? -1 : 1) * 11 * rotMult, dur: 0.5, ease: 'power2.out' },
      { x: i => (i < T / 2 ? -1 : 1) * 16, y: () => -8, rot: i => (i < T / 2 ? -1 : 1) * 5 * rotMult, dur: 0.42, ease: 'power1.inOut' },
      { x: () => 0, y: () => -2, rot: () => 0, dur: 0.5, ease: 'back.out(1.6)' },
    ];
    case 'Hindu Shuffle': return [
      { x: i => Math.sin(i * 0.7) * 11, y: i => -18 - (i % 5) * 3, rot: i => Math.sin(i * 0.7) * 6 * rotMult, dur: 0.46, ease: 'power2.out' },
      { x: i => Math.sin(i * 0.7 + 2) * 10, y: () => -10, rot: () => 0, dur: 0.44, ease: 'power2.inOut' },
      { x: () => 0, y: () => -3, rot: () => 0, dur: 0.44, ease: 'sine.out' },
    ];
    case 'Overhand Shuffle': return [
      { x: i => Math.sin((i / T) * Math.PI * 2) * 17, y: i => -Math.abs(Math.sin((i / T) * Math.PI * 2)) * 20, rot: i => Math.sin((i / T) * Math.PI * 2) * 7 * rotMult, dur: 0.46, ease: 'power2.out' },
      { x: i => Math.sin((i / T) * Math.PI * 2 + 2.4) * 15, y: () => -12, rot: () => 0, dur: 0.44, ease: 'power2.inOut' },
      { x: () => 0, y: () => -2, rot: () => 0, dur: 0.42, ease: 'sine.out' },
    ];
    case 'Bridge Shuffle': return [
      { x: () => 0, y: i => -32 - Math.abs(i - T / 2 + 0.5) * 0.7, rot: i => (i < T / 2 ? -1 : 1) * 7 * rotMult, dur: 0.5, ease: 'power2.out' },
      { x: () => 0, y: () => -6, rot: () => 0, dur: 0.58, ease: 'elastic.out(1, 0.5)' },
    ];
    case 'Waterfall Shuffle': return [
      { x: i => (i < T / 2 ? -1 : 1) * 7, y: i => -40 * (1 - i / T), rot: i => (i < T / 2 ? -1 : 1) * 9 * rotMult * (1 - i / T), dur: 0.56, ease: 'power2.in' },
      { x: () => 0, y: () => -4, rot: () => 0, dur: 0.5, ease: 'bounce.out' },
    ];
    case 'Spiral Shuffle': return [
      { x: i => Math.cos((i / T) * Math.PI * 4) * 22, y: i => -Math.abs(Math.sin((i / T) * Math.PI * 4)) * 22 - 4, rot: i => (((i / T) * 360 * rotMult) % 40) - 20, dur: 0.5, ease: 'power2.inOut' },
      { x: i => Math.cos((i / T) * Math.PI * 2) * 11, y: () => -8, rot: () => 0, dur: 0.46, ease: 'power2.out' },
      { x: () => 0, y: () => -2, rot: () => 0, dur: 0.42, ease: 'back.out(1.4)' },
    ];
    case 'Arc Toss': return [
      { x: i => (i - T / 2 + 0.5) * 4.4, y: i => -76 - Math.abs(i - T / 2 + 0.5) * 2, rot: i => (i - T / 2 + 0.5) * 3 * rotMult, dur: 0.54, ease: 'power2.out' },
      { x: () => 0, y: () => -4, rot: () => 0, dur: 0.56, ease: 'bounce.out' },
    ];
    case 'Circular Orbit': return [
      { x: i => Math.cos((i / T) * Math.PI * 2) * 28, y: i => -Math.abs(Math.sin((i / T) * Math.PI * 2)) * 24 - 6, rot: i => ((i / T) * 360 * 0.3 * rotMult) % 360, dur: 0.56, ease: 'power1.inOut' },
      { x: i => Math.cos((i / T) * Math.PI * 2 + Math.PI) * 20, y: i => -Math.abs(Math.sin((i / T) * Math.PI * 2 + Math.PI)) * 18 - 4, rot: () => 0, dur: 0.52, ease: 'power1.inOut' },
      { x: () => 0, y: () => -2, rot: () => 0, dur: 0.42, ease: 'back.out(1.3)' },
    ];
    case 'Double Split Shuffle': return [
      { x: i => (i < T * 0.25 ? -1 : i < T * 0.5 ? -0.4 : i < T * 0.75 ? 0.4 : 1) * 54, y: () => -16, rot: () => 0, dur: 0.46, ease: 'power2.out' },
      { x: i => (i < T * 0.25 ? 0.4 : i < T * 0.5 ? -1 : i < T * 0.75 ? 1 : -0.4) * 42, y: () => -10, rot: () => 0, dur: 0.44, ease: 'power2.inOut' },
      { x: () => 0, y: () => -2, rot: () => 0, dur: 0.48, ease: 'back.out(1.5)' },
    ];
    case 'Flying Cards': return [
      { x: i => (i < T / 2 ? -1 : 1) * (72 + (i % (T / 2)) * 4), y: i => -44 - (i % (T / 2)) * 3, rot: i => (i < T / 2 ? -1 : 1) * 15 * rotMult, dur: 0.5, ease: 'power2.out' },
      { x: () => 0, y: () => -6, rot: () => 0, dur: 0.56, ease: 'elastic.out(1, 0.55)' },
    ];
    case 'Magic Levitation': return [
      { x: () => 0, y: i => -54 - (i % 4) * 9, rot: i => (((i * 53) % 13) - 6) * rotMult, scale: () => 0.92, dur: 0.5, ease: 'sine.inOut' },
      { x: () => 0, y: i => -32 - (i % 4) * 4, rot: () => 0, scale: () => 0.9, dur: 0.46, ease: 'sine.inOut' },
      { x: () => 0, y: () => -4, rot: () => 0, scale: () => 1, dur: 0.42, ease: 'power2.out' },
    ];
    default: return [];
  }
};

const CardSpreadScene = ({ numCards, positions, question, onComplete }: { numCards: number; positions: string[]; question?: string; onComplete: (cards: TarotCard[]) => void }) => {
  const { t } = useTranslation();
  const positionKind = numCards === 5 ? 'timeline' : 'karma';
  const [fanCards, setFanCards] = useState(() => shuffleDeck(MAJOR_ARCANA).slice(0, FAN_COUNT));
  const [selected, setSelected] = useState<{ card: TarotCard; fanIdx: number }[]>([]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [uiPhase, setUiPhase] = useState<UIPhase>('animating');
  const [buttonLabel, setButtonLabel] = useState<ButtonLabel>('Shuffle Cards');
  const [cosmicBurst, setCosmicBurst] = useState(false);
  const [sparkleRun, setSparkleRun] = useState(0);

  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cameraRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const brightenRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const isSel = (i: number) => selected.some(s => s.fanIdx === i);
  const selIdx = (i: number) => selected.findIndex(s => s.fanIdx === i);
  const [isCompactSlot, setIsCompactSlot] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 640 : false));
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = () => setIsCompactSlot(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Load animation: cards slide + rotate in from a collapsed center stack.
  useLayoutEffect(() => {
    const els = cardRefs.current.filter((el): el is HTMLDivElement => !!el);
    gsap.set(els, { x: 0, y: -20, rotation: 0, scale: 0.9, transformOrigin: '50% 100%' });
    const tl = gsap.timeline({ onComplete: () => setUiPhase('idle') });
    els.forEach((el, i) => {
      const rest = getRestTransform(i, FAN_COUNT);
      tl.to(el, { x: rest.x, y: rest.y, rotation: rest.rot, scale: 1, duration: 0.75, ease: 'back.out(1.15)' }, i * 0.018);
    });
    tlRef.current = tl;
    return () => { tl.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { tlRef.current?.kill(); }, []);

  const handleCardEnter = (i: number) => {
    if (uiPhase !== 'idle' || isSel(i)) return;
    setHovered(i);
    const el = cardRefs.current[i];
    if (!el) return;
    const rest = getRestTransform(i, FAN_COUNT);
    gsap.to(el, { y: rest.y - 12, scale: 1.03, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  };

  const handleCardLeave = (i: number) => {
    setHovered(h => (h === i ? null : h));
    if (uiPhase !== 'idle' || isSel(i)) return;
    const el = cardRefs.current[i];
    if (!el) return;
    const rest = getRestTransform(i, FAN_COUNT);
    gsap.to(el, { y: rest.y, scale: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  };

  const handleSelect = (card: TarotCard, fanIdx: number) => {
    if (uiPhase !== 'idle') return;
    if (selected.length >= numCards) return;
    if (isSel(fanIdx)) return;
    const next = [...selected, { card, fanIdx }];
    setSelected(next);
    const el = cardRefs.current[fanIdx];
    if (el) gsap.to(el, { x: 0, y: -170, rotation: 0, scale: 1.15, duration: 0.5, ease: 'back.out(1.3)', overwrite: 'auto' });
    if (next.length === numCards) setTimeout(() => onComplete(next.map(s => s.card)), 700);
  };

  const handleShuffle = () => {
    if (uiPhase !== 'idle') return;
    setSelected([]);
    setHovered(null);
    setUiPhase('animating');
    setButtonLabel('Shuffling…');
    setSparkleRun(n => n + 1);

    const els = cardRefs.current.filter((el): el is HTMLDivElement => !!el);
    const isCosmic = Math.random() < COSMIC_PROBABILITY;
    const style: ShuffleStyle = isCosmic ? 'Cosmic Shuffle' : COMMON_STYLES[Math.floor(Math.random() * COMMON_STYLES.length)];
    const rotMult = 0.8 + Math.random() * 0.55;
    const cardStagger = 0.018 + Math.random() * 0.024; // 18-42ms cascade for the big gather/rebuild beats
    const stepStagger = cardStagger * 0.25;             // lighter ripple within each shuffle-style step, so multi-step styles don't balloon in total duration
    const speed = 0.85 + Math.random() * 0.35;
    const scaleDur = (d: number) => d / speed;

    tlRef.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        setButtonLabel('The Cards Are Ready');
        setTimeout(() => { setButtonLabel('Shuffle Cards'); setUiPhase('idle'); }, 1000);
      },
    });

    // Stage 1 — Deck Awakens (~0.5s)
    if (cameraRef.current) tl.to(cameraRef.current, { scale: 1.04, duration: 0.5, ease: 'sine.out' }, 0);
    if (glowRef.current) {
      tl.to(glowRef.current, { opacity: 0.85, scale: 1.08, duration: 0.5, ease: 'sine.out' }, 0);
      tl.to(glowRef.current, { opacity: 0.3, duration: 0.4, ease: 'sine.in' }, 0.5);
    }
    if (brightenRef.current) {
      tl.to(brightenRef.current, { opacity: 0.16, duration: 0.5, ease: 'sine.out' }, 0);
      tl.to(brightenRef.current, { opacity: 0, duration: 0.5, ease: 'sine.in' }, 0.5);
    }

    // Stage 2 — Cards Collapse (~0.8s), gathered from the edges inward
    tl.to(els, {
      x: i => (i - FAN_COUNT / 2 + 0.5) * 0.45,
      y: -34,
      rotation: i => ((i * 37) % 7) - 3,
      scale: 0.88,
      duration: scaleDur(0.8),
      ease: 'power2.inOut',
      stagger: { each: 0.015, from: 'edges' },
    }, 0.35);

    tl.addLabel('deckGathered');
    tl.call(() => setFanCards(shuffleDeck(MAJOR_ARCANA).slice(0, FAN_COUNT)), undefined, 'deckGathered+=0.1');

    // Stage 3 — Realistic Shuffle (style-specific, ~2-3s)
    if (style === 'Cosmic Shuffle') {
      tl.to(els, { opacity: 0, scale: 0.2, duration: scaleDur(0.42), ease: 'power2.in', stagger: { each: stepStagger, from: 'random' } });
      tl.call(() => setCosmicBurst(true));
      tl.to({}, { duration: scaleDur(1.0) });
      tl.call(() => setCosmicBurst(false));
      tl.to(els, { opacity: 1, scale: 0.88, duration: scaleDur(0.5), ease: 'power2.out', stagger: { each: stepStagger, from: 'random' } });
    } else {
      buildShuffleSteps(style, rotMult).forEach(step => {
        tl.to(els, {
          x: i => step.x(i),
          y: i => step.y(i),
          rotation: i => step.rot(i),
          scale: step.scale ? (i: number) => step.scale!(i) : 0.88,
          duration: scaleDur(step.dur),
          ease: step.ease,
          stagger: { each: stepStagger, from: 'random' },
        });
      });
    }

    // Stage 4 — Deck Rebuild, cascading out from center, no snapping
    tl.to(els, {
      x: i => getRestTransform(i, FAN_COUNT).x,
      y: i => getRestTransform(i, FAN_COUNT).y,
      rotation: i => getRestTransform(i, FAN_COUNT).rot,
      scale: 1,
      duration: 0.9,
      ease: 'elastic.out(1, 0.68)',
      stagger: { each: 0.022, from: 'center' },
    });
    if (cameraRef.current) tl.to(cameraRef.current, { scale: 1, duration: 0.4, ease: 'power2.out' }, '<');

    // Stage 5 — Final Reveal: a golden pulse sweeps across the deck
    tl.to(els, { opacity: 0.65, duration: 0.12, yoyo: true, repeat: 1, stagger: { each: 0.022, from: 'start' } }, '+=0.05');
    if (glowRef.current) {
      tl.to(glowRef.current, { opacity: 0.55, duration: 0.25 }, '<');
      tl.to(glowRef.current, { opacity: 0, duration: 0.5 }, '+=0.15');
    }

    tlRef.current = tl;
  };

  const getCardChrome = (i: number): React.CSSProperties => {
    const s = isSel(i);
    const h = hovered === i && !s && uiPhase === 'idle';
    return {
      position: 'absolute', left: '50%', bottom: 0,
      width: `${FAN_W}px`, height: `${FAN_H}px`, marginLeft: `${-FAN_W / 2}px`,
      borderRadius: '14px',
      zIndex: s ? FAN_COUNT + 50 + selIdx(i) : hovered === i ? FAN_COUNT + 1 : FAN_COUNT - getRestTransform(i, FAN_COUNT).step,
      cursor: uiPhase !== 'idle' ? 'default' : (s ? 'default' : 'pointer'),
      opacity: selected.length > 0 && !s ? 0.55 : 1,
      transition: 'opacity 0.3s ease, box-shadow 0.3s ease',
      boxShadow: s
        ? '0 0 40px rgba(84, 32, 46,0.75), 0 16px 48px rgba(0,0,0,0.7)'
        : h ? '0 0 26px rgba(84, 32, 46,0.55), 0 12px 30px rgba(0,0,0,0.55)'
        : '0 6px 20px rgba(0,0,0,0.55), 0 0 14px rgba(84, 32, 46,0.15)',
      willChange: 'transform',
    };
  };

  const guidanceLabel = question ? tarotCategoryLabel(t, question) : t(`tarot.modes.${positionKind}.name`);

  return (
    // The site layout already gives <main> its own top space under the navbar, so this page adds only ~36px more
    // (a little extra on phones so the counter clears the Back button).
    <div className="pt-[66px] sm:pt-[44px]" style={{
      minHeight: '100vh', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start',
      paddingBottom: '48px', position: 'relative', overflowX: 'clip',
      background: '#FCEAE1', boxSizing: 'border-box',
    }}>
      <Particles count={32} />

      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center', zIndex: 10, width: '100%', maxWidth: '760px', marginBottom: '20px', padding: '0 16px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(8px, 3vw, 14px)', marginBottom: 14 }}>
          <div style={{ width: 'clamp(14px, 5vw, 44px)', height: 1, background: 'linear-gradient(to right,transparent,#FFF8F3)' }} />
          <p style={{ letterSpacing: 'clamp(0.1em, 1vw, 0.35em)', fontSize: '12px', color: '#54202e', textTransform: 'uppercase', fontFamily: "'DM Sans', system-ui, sans-serif", margin: 0, textAlign: 'center' }}>
            {t('tarot.page.spread.cardsSelected', { selected: selected.length, total: numCards })} 
          </p>
          <div style={{ width: 'clamp(14px, 5vw, 44px)', height: 1, background: 'linear-gradient(to left,transparent,#FFF8F3)' }} />
        </div>
        <h2 style={{ margin: 0, fontFamily: "'DM Sans', system-ui, sans-serif", fontWeight: 700, lineHeight: 1.3 }}>
          <span style={{ display: 'block', fontSize: 'clamp(22px, 4.5vw, 34px)', textTransform: 'uppercase', color: '#45232a' }}>
            {t('tarot.page.spread.selectFor', { number: numCards })}
          </span>
          <span style={{ display: 'block', fontSize: 'clamp(22px, 4.5vw, 34px)', textTransform: 'uppercase', color: '#54202e' }}>
            {t('tarot.page.spread.guidance', { label: guidanceLabel })}
          </span>
        </h2>
        <p style={{ color: 'rgba(69, 35, 42,0.72)', fontSize: 'clamp(13px, 3.2vw, 14px)', marginTop: '12px', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '0.02em', fontStyle: 'italic', overflowWrap: 'break-word' }}>
          {t('tarot.page.spread.tapHint')}
        </p>
      </motion.div>

      {/* Selected card slots */}
      <div className="qs-slots-row">
        {positions.map((pos, i) => {
          const s = selected[i];
          const theme = s ? getCardTheme(s.card) : null;
          return (
            <motion.div key={pos} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.1 }}
              className="qs-slot-item">
              <div className="qs-slot-box" style={{ borderRadius: isCompactSlot ? '8px' : '14px', border: s ? `1.5px solid ${theme!.border}` : '1.5px dashed rgba(84, 32, 46,0.4)', background: s ? 'transparent' : 'rgba(84, 32, 46,0.05)', position: 'relative', overflow: 'hidden', boxShadow: s ? `0 0 22px ${theme!.glow}` : 'none', transition: 'all 0.4s' }}>
                {s && <CardFace card={s.card} size={isCompactSlot ? 'sm' : 'lg'} category={question} />}
              </div>
              <span className="qs-slot-label" style={{ color: s ? '#54202e' : 'rgba(84, 32, 46,0.55)' }}>{t(`tarot.positions.${positionKind}.${i}`, { defaultValue: pos })}</span>
            </motion.div>
          );
        })}
      </div>

      {/* Fan spread */}
      <div className="qs-fan-scale" style={{ position: 'relative', width: '100%', height: `${FAN_CONTAINER_H}px`, flex: `0 0 ${FAN_CONTAINER_H}px`, zIndex: 5 }}>
        {/* soft golden glow behind the deck — pulses during Awaken / Reveal */}
        <div ref={glowRef} style={{
          position: 'absolute', left: '50%', bottom: '10px', width: 460, height: 340,
          transform: 'translateX(-50%)', borderRadius: '50%', opacity: 0, pointerEvents: 'none', zIndex: 0,
          background: 'radial-gradient(ellipse at center, #FFF8F3 0%, rgba(84, 32, 46,0.08) 45%, transparent 72%)',
        }} />
        {/* ambient star-brighten wash */}
        <div ref={brightenRef} style={{
          position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none', zIndex: 0,
          background: 'radial-gradient(ellipse 60% 50% at 50% 60%, rgba(255,248,230,0.5) 0%, transparent 70%)',
        }} />
        {uiPhase === 'animating' && <ShuffleSparkles runKey={sparkleRun} cosmic={cosmicBurst} />}

        <div ref={cameraRef} style={{ position: 'relative', width: '100%', height: '100%', transformOrigin: '50% 100%' }}>
          {fanCards.map((card, i) => {
            const s = isSel(i);
            return (
              <div
                key={i}
                ref={el => { cardRefs.current[i] = el; }}
                style={getCardChrome(i)}
                onClick={() => handleSelect(card, i)}
                role="button"
                tabIndex={0}
                aria-label={s ? t('tarot.page.spread.selectedCard', { number: i + 1 }) : t('tarot.page.spread.chooseCard', { number: i + 1 })}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelect(card, i); } }}
                onMouseEnter={() => handleCardEnter(i)}
                onMouseLeave={() => handleCardLeave(i)}
              >
                <div style={{ position: 'relative', width: '100%', height: '100%', perspective: 1200 }}>
                  <motion.div
                    animate={{ rotateY: s ? 180 : 0 }}
                    transition={{ duration: 0.6, ease: 'easeInOut' }}
                    style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d' }}
                  >
                    <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: 14, overflow: 'hidden' }}>
                      <CardBackImage />
                    </div>
                    <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 14, overflow: 'hidden' }}>
                      <CardFace card={card} size="lg" category={question} />
                    </div>
                  </motion.div>
                </div>
                {hovered === i && !s && uiPhase === 'idle' && (
                  <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, rgba(84, 32, 46,0.22) 0%, transparent 70%)', borderRadius: '14px', pointerEvents: 'none' }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <motion.button
        type="button"
        data-testid="shuffle-cards"
        aria-label={t('tarot.page.spread.shuffleAria')}
        onClick={handleShuffle}
        disabled={uiPhase !== 'idle'}
        whileHover={uiPhase === 'idle' ? { scale: 1.04 } : {}}
        whileTap={uiPhase === 'idle' ? { scale: 0.96 } : {}}
        style={{
          marginTop: '8px', zIndex: 20,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          minHeight: 48, maxWidth: 'calc(100vw - 32px)',
          padding: '12px 32px',
          borderRadius: 999,
          border: '1.5px solid #54202e',
          background: '#54202e',
          color: '#FCEAE1',
          fontFamily: "'DM Sans', system-ui, sans-serif",
          fontSize: '15px', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700,
          cursor: uiPhase === 'idle' ? 'pointer' : 'default',
          boxShadow: '0 6px 18px rgba(84, 32, 46,0.3)',
          opacity: uiPhase === 'idle' ? 1 : 0.7,
          transition: 'box-shadow 0.3s ease, opacity 0.3s ease',
        }}
      >
        <motion.span aria-hidden style={{ display: 'inline-flex' }} animate={uiPhase === 'idle' ? { rotate: 0 } : { rotate: 360 }} transition={uiPhase === 'idle' ? { duration: 0 } : { duration: 1.2, repeat: Infinity, ease: 'linear' }}>
          <Shuffle size={18} />
        </motion.span>
        <span aria-live="polite">{t(BUTTON_LABEL_KEYS[buttonLabel])}</span>
      </motion.button>

      <style>{`
        .qs-slots-row {
          display: flex;
          gap: 20px;
          justify-content: center;
          flex-wrap: wrap;
          width: 100%;
          max-width: 1140px;
          margin-bottom: 72px;
          padding: 0 16px;
          box-sizing: border-box;
          z-index: 10;
        }
        .qs-slot-item { display: flex; flex-direction: column; align-items: center; gap: 8px; }
        .qs-slot-box { width: 200px; aspect-ratio: 2 / 3; }
        .qs-slot-label {
          font-size: 13px; letter-spacing: 1.5px;
          font-family: 'DM Sans', system-ui, sans-serif;
          text-transform: uppercase; text-align: center;
          max-width: 200px; line-height: 1.25;
        }
        @media (max-width: 1100px) {
          .qs-slots-row { gap: 14px; margin-bottom: 44px; }
          .qs-slot-box { width: clamp(104px, 16vw, 160px); }
          .qs-slot-label { max-width: clamp(104px, 16vw, 160px); font-size: 12px; }
        }
        @media (max-width: 640px) {
          .qs-slots-row { gap: 10px 8px; margin-bottom: 20px; padding: 0 12px; }
          .qs-slot-item { gap: 5px; }
          .qs-slot-box { width: clamp(54px, 16.5vw, 84px); }
          .qs-slot-label { max-width: clamp(58px, 17vw, 88px); font-size: 10px; letter-spacing: 0.05em; }
        }
        .qs-fan-scale {
          --fan-scale: 1;
          transform: scale(var(--fan-scale));
          transform-origin: 50% 100%;
          margin-top: calc(-340px * (1 - var(--fan-scale)));
        }
        @media (max-width: 1100px) { .qs-fan-scale { --fan-scale: 0.78; } }
        @media (max-width: 820px)  { .qs-fan-scale { --fan-scale: 0.56; } }
        @media (max-width: 600px)  { .qs-fan-scale { --fan-scale: 0.36; } }
        @media (max-width: 430px)  { .qs-fan-scale { --fan-scale: 0.27; } }
        @media (max-width: 359px)  { .qs-fan-scale { --fan-scale: 0.24; } }
        @keyframes qsSparkleDrift {
          0%   { transform: translate(0,0) scale(0.6); opacity: 0; }
          15%  { opacity: 1; }
          50%  { transform: translate(var(--sx), var(--sy)) scale(1); opacity: 0.9; }
          100% { transform: translate(calc(var(--sx) * 1.6), calc(var(--sy) * 1.6)) scale(0.4); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

/** Floating gold-dust / star sparkles shown only while the deck is shuffling */
const ShuffleSparkles: React.FC<{ runKey: number; cosmic: boolean }> = ({ runKey, cosmic }) => {
  const dots = useMemo(() => Array.from({ length: cosmic ? 46 : 22 }, (_, i) => ({
    id: i,
    left: 50 + (Math.random() * 2 - 1) * 42,
    top: 50 + (Math.random() * 2 - 1) * 40,
    sx: `${(Math.random() * 2 - 1) * 80}px`,
    sy: `${-Math.random() * 90 - 10}px`,
    size: Math.random() * 3 + (cosmic ? 2 : 1),
    delay: Math.random() * 1.4,
    dur: 1.1 + Math.random() * 1.3,
    color: cosmic ? (i % 2 === 0 ? '#54202e' : '#54202e') : '#E8B79A',
  })), [runKey, cosmic]);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6, overflow: 'visible' }}>
      {dots.map(d => (
        <span key={d.id} style={{
          position: 'absolute', left: `${d.left}%`, top: `${d.top}%`,
          width: d.size, height: d.size, borderRadius: '50%',
          background: d.color,
          boxShadow: `0 0 ${d.size * 3}px ${d.color}`,
          // @ts-expect-error custom CSS properties consumed by the keyframe above
          '--sx': d.sx, '--sy': d.sy,
          animation: `qsSparkleDrift ${d.dur}s ease-out ${d.delay}s infinite`,
        }} />
      ))}
    </div>
  );
};

// ─── Card Reveal Scene ────────────────────────────────────────────────────────
const CardRevealScene = ({ cards, positions, question, onComplete }: { cards: TarotCard[]; positions: string[]; question?: string; onComplete: () => void }) => {
  const { t } = useTranslation();
  const positionKind = cards.length === 5 ? 'timeline' : 'karma';
  const [revealed, setRevealed] = useState<boolean[]>(new Array(cards.length).fill(false));
  const [current, setCurrent] = useState(0);
  const [autoReveal] = useState(true);

  useEffect(() => {
    if (!autoReveal) return;
    const t = setTimeout(() => {
      if (current < cards.length) {
        setRevealed(prev => { const n = [...prev]; n[current] = true; return n; });
        setCurrent(c => c + 1);
      } else {
        setTimeout(onComplete, 1400);
      }
    }, current === 0 ? 900 : 2400);
    return () => clearTimeout(t);
  }, [current, autoReveal, cards.length, onComplete]);

  return (
    <div style={{ minHeight: '100vh', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'clamp(96px, 12vw, 112px) 16px 48px', position: 'relative', overflow: 'hidden', boxSizing: 'border-box' }}>
      <Particles count={40} />

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', marginBottom: 'clamp(28px, 5vw, 48px)', zIndex: 10, maxWidth: '100%' }}>
        <p style={{ letterSpacing: 'clamp(2px, 1vw, 6px)', fontSize: 'clamp(12px, 3vw, 14px)', color: 'rgba(69, 35, 42,1)', textTransform: 'uppercase', fontFamily: "'DM Sans', system-ui, sans-serif", marginBottom: '12px' }}>
          {t('tarot.page.reveal.kicker')}
        </p>
        <h2 style={{ fontSize: 'clamp(24px, 4.5vw, 44px)', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: 'clamp(2px, 0.8vw, 5px)', textTransform: 'uppercase', color: '#54202e', textShadow: '0 0 30px rgba(84, 32, 46,0.4)' }}>
          {t('tarot.page.reveal.title')}
        </h2>
        <div style={{ width: '80px', height: '1px', background: '#FCEAE1', margin: '16px auto 0' }} />
      </motion.div>

      <div style={{ display: 'flex', gap: 'clamp(12px, 3vw, 32px)', justifyContent: 'center', flexWrap: 'wrap', zIndex: 10, width: '100%', maxWidth: '920px' }}>
        {cards.map((card, i) => {
          const theme = getCardTheme(card);
          return (
            <motion.div key={card.id} initial={{ y: 70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.18, duration: 0.7 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>

              <div
                style={{ width: 'clamp(92px, 26vw, 140px)', aspectRatio: '140 / 216', position: 'relative', cursor: 'pointer' }}
                onClick={() => {
                  if (!revealed[i] && i === current) {
                    setRevealed(prev => { const n = [...prev]; n[i] = true; return n; });
                    setCurrent(c => c + 1);
                  }
                }}>
                <div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d', transition: 'transform 1.4s cubic-bezier(0.4, 0, 0.2, 1)', transform: revealed[i] ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                  <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: '9px', overflow: 'hidden', boxShadow: revealed[i] ? `0 0 50px ${theme.glow}, 0 24px 60px rgba(0,0,0,0.8)` : '0 10px 35px rgba(0,0,0,0.7)' }}>
                    <CardBackSVG />
                  </div>
                  <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: '9px', overflow: 'hidden', boxShadow: `0 0 50px ${theme.glow}, 0 24px 60px rgba(0,0,0,0.8)` }}>
                    <CardFace card={card} size="lg" category={question} />
                  </div>
                </div>

                {revealed[i] && (
                  <div style={{ position: 'absolute', inset: -24, borderRadius: '50%', background: `radial-gradient(circle, ${theme.glow} 0%, transparent 70%)`, animation: 'revealBurst 0.9s ease-out forwards', pointerEvents: 'none' }} />
                )}
              </div>

              {/* Position label */}
              <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '2.5px', color: revealed[i] ? 'rgba(69, 35, 42,1)' : 'rgba(84, 32, 46,0.45)', fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'uppercase', textAlign: 'center', maxWidth: '150px', transition: 'color 0.6s' }}>
                {t(`tarot.positions.${positionKind}.${i}`, { defaultValue: positions[i] })}
              </span>

              <AnimatePresence>
                {revealed[i] && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
                    style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: '18px', color: '#54202e', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: '4px' }}>{tarotCardName(t, card)}</p>
                    <p style={{ fontSize: '14px', color: 'rgba(69, 35, 42,0.85)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>{tarotCardKeywords(t, card)[0]}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {current >= cards.length && (
          <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
            onClick={onComplete}
            style={{ marginTop: 'clamp(32px, 5vw, 56px)', padding: '15px clamp(24px, 6vw, 52px)', maxWidth: '100%', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: 'clamp(2px, 0.8vw, 5px)', fontSize: 'clamp(13px, 3.2vw, 15px)', textTransform: 'uppercase', color: '#FCEAE1', background: 'linear-gradient(135deg, #54202e, #B5561A)', border: 'none', borderRadius: '4px', cursor: 'pointer', boxShadow: '0 0 35px rgba(84, 32, 46,0.55)', zIndex: 10 }}>
            {t('tarot.page.reveal.button')}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

// ─── Shared sub-components for result screens ────────────────────────────────

/** A card thumbnail that wraps CardFace with the required position:relative */
const CardThumb = ({ card, width, height, size }: { card: TarotCard; width: number; height: number; size: 'sm' | 'md' | 'lg' }) => {
  const theme = getCardTheme(card);
  return (
    <div style={{
      position: 'relative', width, height, flexShrink: 0,
      borderRadius: '9px', overflow: 'hidden',
      border: `1.5px solid ${theme.border}55`,
      boxShadow: `0 0 24px ${theme.glow}, 0 10px 28px rgba(0,0,0,0.6)`,
    }}>
      <CardFace card={card} size={size} />
    </div>
  );
};

/** One labelled section card in the insight grid */
const InsightCard = ({
  icon, label, value, accent = '#54202e', delay = 0,
}: { icon: string; label: string; value?: string; accent?: string; delay?: number }) => {
  if (!value) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.55 }}
      style={{
        display: 'flex', flexDirection: 'column', gap: '12px',
        padding: '24px 22px',
        background: `linear-gradient(160deg, ${accent}12 0%, ${accent}05 100%)`,
        border: `1px solid ${accent}35`,
        borderRadius: '16px',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '22px', lineHeight: 1 }}>{icon}</span>
        <span style={{
          fontSize: '13px', letterSpacing: '2.5px', textTransform: 'uppercase',
          color: 'rgba(69, 35, 42,1)', fontFamily: "'DM Sans', system-ui, sans-serif", fontWeight: 600,
        }}>{label}</span>
      </div>
      <p style={{
        margin: 0, color: 'rgba(69, 35, 42,0.92)', fontSize: '18px',
        lineHeight: 1.78, fontFamily: "'DM Sans', system-ui, sans-serif",
        wordBreak: 'break-word', overflowWrap: 'break-word',
      }}>{value}</p>
    </motion.div>
  );
};

// ─── Result screens (shared components in components/tarot/TarotReadingResult.tsx) ───
const TimelineReadingDisplay = ({
  cards, question, reading, onReset,
}: { cards: TarotCard[]; positions: string[]; question: string; reading: AIReading; onReset: () => void }) => (
  <TimelineResult cards={cards} reading={reading} question={question}>
    <ReadingNote />
    <ResetButton onReset={onReset} />
  </TimelineResult>
);

const KarmaMirrorDisplay = ({
  cards, reading, onReset,
}: { cards: TarotCard[]; positions: string[]; reading: AIReading; onReset: () => void }) => (
  <KarmaResult cards={cards} reading={reading}>
    <ReadingNote />
    <ResetButton onReset={onReset} />
  </KarmaResult>
);

const ReadingNote = () => {
  const { t } = useTranslation();
  return (
  <p style={{ position: 'relative', zIndex: 10, maxWidth: 560, margin: '0 auto 32px', padding: '0 20px', textAlign: 'center', fontSize: 15, lineHeight: 1.7, fontStyle: 'italic', color: '#805B58', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
    {t('tarot.page.note')}
  </p>
  );
};

// ─── Reset button ─────────────────────────────────────────────────────────────
const ResetButton = ({ onReset }: { onReset: () => void }) => {
  const { t } = useTranslation();
  return (
  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}
    style={{ textAlign: 'center', paddingBottom: '48px', position: 'relative', zIndex: 10 }}>
    <button onClick={onReset}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', padding: '16px 36px', background: 'transparent', border: '1px solid #54202e', color: '#54202e', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '4px', fontSize: '15px', textTransform: 'uppercase', borderRadius: '4px', cursor: 'pointer', transition: 'all 0.3s' }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#54202e'; (e.currentTarget as HTMLElement).style.color = '#FCEAE1'; (e.currentTarget as HTMLElement).style.boxShadow = '0 6px 18px rgba(84, 32, 46,0.25)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#54202e'; (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}>
      <RotateCcw size={15} /> {t('tarot.page.reset')}
    </button>
  </motion.div>
  );
};

// ─── Loading Overlay ──────────────────────────────────────────────────────────
const LoadingOverlay = () => {
  const { t } = useTranslation();
  const steps = [0, 1, 2, 3].map((i) => t(`tarot.page.loading.steps.${i}`));
  return <FullScreenLoader title={t('tarot.page.loading.title')} description={t('tarot.page.loading.description')} steps={steps} testId="tarot-loader" />;
};

// ─── Main Experience ──────────────────────────────────────────────────────────
const TarotExperience = () => {
  useFeatureTitle(FEATURES.tarot);
  const [phase, setPhase] = useState<Phase>('landing');
  const [mode, setMode] = useState<Mode | null>(null);
  const [question, setQuestion] = useState('');
  const [selectedCards, setSelectedCards] = useState<TarotCard[]>([]);
  const [reading, setReading] = useState<AIReading | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [readingError, setReadingError] = useState<string | null>(null);
  // Why the reading was refused, when retrying right away cannot help: today's free uses are spent, or the wallet is short.
  const [readingBlock, setReadingBlock] = useState<'limit' | 'balance' | null>(null);
  const isLoadingRef = useRef(false);
  const prevPhaseRef = useRef<Phase>(phase);

  useEffect(() => {
    if (prevPhaseRef.current !== phase) {
      prevPhaseRef.current = phase;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [phase]);

  const positions = mode === 'timeline' ? TIMELINE_POSITIONS : KARMA_POSITIONS;
  const numCards = mode === 'timeline' ? 5 : 3;

  // Map each phase to the one the Back button should return to.
  // 'landing' has no override → route-level back navigates away from the page.
  const phaseBackMap: Partial<Record<Phase, Phase>> = {
    opening:  'landing',
    shuffling: 'opening',
    mode:     'landing',
    question: 'landing',
    spread:   mode === 'timeline' ? 'question' : 'landing',
    revealing: 'spread',
    reading:  'spread',
  };

  const targetPhase = phaseBackMap[phase] ?? null;
  useBackOverride(
    targetPhase !== null ? () => {
      if (phase === 'reading') { cancelReading(); setReading(null); }
      setPhase(targetPhase);
    } : null,
    [phase, mode],
  );

  // One in-flight request at a time; leaving the reading screen cancels it so a stale reply
  // can never be shown for a different set of cards.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const fetchReading = useCallback(async (cards: TarotCard[], modeArg: Mode, q: string): Promise<void> => {
    if (isLoadingRef.current) return; // ignore duplicate submissions
    if (!requireSignIn(() => { void fetchReading(cards, modeArg, q); })) {
      // Signed out: the sign-in dialog is open over the page. If it is closed without signing in, the chosen cards stay and this message offers a retry.
      setReadingError(i18n.t('tarot.page.errors.signIn'));
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    isLoadingRef.current = true;
    setIsLoading(true);
    setReadingError(null);
    setReadingBlock(null);
    setReading(null);
    try {
      const res = await authedFetch(`${API_BASE_URL}/tarot/reading`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Only card names are sent — the server supplies positions and does not trust client card text.
        body: JSON.stringify({ mode: modeArg, question: q, cards: cards.map(c => c.name) }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (res.ok && data?.success && data.data) setReading(data.data);
      else {
        // Low balance uses the server's own sentence; the daily limit gets a short message built from its numbers.
        const serverText = [data?.message, data?.error].find((m): m is string => typeof m === 'string' && m.trim().length > 0);
        if (data?.code === 'TOOL_LIMIT_REACHED') {
          const retryAt = data?.data?.retryAt ? new Date(data.data.retryAt) : null;
          const limit = Number(data?.data?.limit);
          setReadingBlock('limit');
          setReadingError(retryAt && !Number.isNaN(retryAt.getTime()) && limit > 0
            ? i18n.t('tarot.page.errors.limitReached', { limit, when: retryAt.toLocaleString(i18n.language, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) })
            : (serverText ?? i18n.t('tarot.page.errors.tooMany')));
        }
        else if (res.status === 403 && serverText) { setReadingBlock('balance'); setReadingError(serverText); }
        else setReadingError(data?.code === 'wrong_language' ? i18n.t('guru.errors.wrongLanguage') : res.status === 429 ? i18n.t('tarot.page.errors.tooMany') : i18n.t('tarot.page.errors.generic'));
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e instanceof SignInRequiredError) { setReadingError(i18n.t('tarot.page.errors.signIn')); return; }
      console.error('[Tarot] reading request failed:', e);
      setReadingError(i18n.t('tarot.page.errors.network'));
    } finally {
      if (abortRef.current === controller) {
        isLoadingRef.current = false;
        setIsLoading(false);
      }
    }
  }, []);

  const cancelReading = useCallback(() => {
    abortRef.current?.abort();
    isLoadingRef.current = false;
    setIsLoading(false);
    setReadingError(null);
  }, []);

  const handleCardSpreadComplete = useCallback((cards: TarotCard[]) => {
    setSelectedCards(cards);
    setReading(null);
    setPhase('revealing');
  }, []);

  const handleRevealComplete = useCallback(() => {
    setPhase('reading');
    if (mode) fetchReading(selectedCards, mode, question);
  }, [mode, selectedCards, question, fetchReading]);

  const handleReset = useCallback(() => {
    cancelReading();
    setPhase('landing');
    setMode(null);
    setQuestion('');
    setSelectedCards([]);
    setReading(null);
  }, [cancelReading]);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', position: 'relative' }}>
      {isLoading && <LoadingOverlay />}

      <AnimatePresence mode="wait">
        {phase === 'landing' && (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <TarotLandingScene
              onModeSelect={(id) => {
                if (id === 'life-timeline') { setMode('timeline'); setPhase('question'); }
                else { setMode('karma'); setPhase('spread'); }
              }}
            />
          </motion.div>
        )}

        {phase === 'opening' && (
          <motion.div key="opening" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <OpeningScene onBegin={() => setPhase('shuffling')} />
          </motion.div>
        )}

        {phase === 'shuffling' && (
          <motion.div key="shuffling" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <ShuffleScene onComplete={() => setPhase('question')} />
          </motion.div>
        )}

        {phase === 'question' && (
          <motion.div key="question" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.5 }}>
            <QuestionSelectScene onSelect={q => { setQuestion(q); setPhase('spread'); }} />
          </motion.div>
        )}

        {phase === 'spread' && (
          <motion.div key="spread" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <CardSpreadScene numCards={numCards} positions={positions} question={question} onComplete={handleCardSpreadComplete} />
          </motion.div>
        )}

        {phase === 'revealing' && (
          <motion.div key="revealing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <CardRevealScene cards={selectedCards} positions={positions} question={question} onComplete={handleRevealComplete} />
          </motion.div>
        )}

        {phase === 'reading' && reading && !isLoading && (
          <motion.div key="reading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
            {mode === 'timeline' ? (
              <TimelineReadingDisplay cards={selectedCards} positions={positions} question={question} reading={reading} onReset={handleReset} />
            ) : (
              <KarmaMirrorDisplay cards={selectedCards} positions={positions} reading={reading} onReset={handleReset} />
            )}
          </motion.div>
        )}

        {phase === 'reading' && !reading && !isLoading && readingError && (
          <motion.div key="reading-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            <ReadingError
              message={readingError}
              block={readingBlock}
              cards={selectedCards}
              onRetry={() => mode && fetchReading(selectedCards, mode, question)}
              onReset={handleReset}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {(phase === 'landing' || (phase === 'reading' && reading && !isLoading)) && (
        <div>
          <TarotEducation />
        </div>
      )}
    </div>
  );
};

// ─── Error state (no made-up reading is ever shown when the service fails) ──────
const ReadingError = ({ message, block, cards, onRetry, onReset }: { message: string; block: 'limit' | 'balance' | null; cards: TarotCard[]; onRetry: () => void; onReset: () => void }) => {
  const { t } = useTranslation();
  return (
  <div role="alert" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'clamp(96px, 12vw, 120px) 20px 60px', background: 'transparent', textAlign: 'center', boxSizing: 'border-box' }}>
    <div style={{ display: 'flex', gap: 10, marginBottom: 28, flexWrap: 'wrap', justifyContent: 'center' }}>
      {cards.map(c => (
        <span key={c.id} style={{ padding: '6px 14px', border: '1px solid rgba(84, 32, 46,0.4)', borderRadius: 20, color: '#54202e', fontFamily: "'Cinzel', Georgia, serif", fontSize: 15 }}>{tarotCardName(t, c)}</span>
      ))}
    </div>
    <h2 style={{ margin: '0 0 12px', color: '#45232a', fontFamily: "'Cinzel', Georgia, serif", fontSize: 'clamp(24px,4vw,34px)', letterSpacing: 2 }}>{t('tarot.page.errors.title')}</h2>
    <p style={{ margin: '0 0 32px', maxWidth: 460, color: '#805B58', fontFamily: "'DM Sans', system-ui, sans-serif", fontSize: 17, lineHeight: 1.7 }}>{message}</p>
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
      {block === 'balance' ? (
        <Link to="/dashboard/wallet" style={{ padding: '14px 32px', background: '#54202e', borderRadius: 4, color: '#FCEAE1', fontFamily: "'Cinzel', Georgia, serif", letterSpacing: 3, fontSize: 15, textTransform: 'uppercase', fontWeight: 700, textDecoration: 'none' }}>{t('tarot.page.errors.addCoins')}</Link>
      ) : block === 'limit' ? null : (
        <button onClick={onRetry} style={{ padding: '14px 32px', background: '#54202e', border: 'none', borderRadius: 4, color: '#FCEAE1', fontFamily: "'Cinzel', Georgia, serif", letterSpacing: 3, fontSize: 15, textTransform: 'uppercase', cursor: 'pointer', fontWeight: 700 }}>{t('tarot.page.errors.tryAgain')}</button>
      )}
      <button onClick={onReset} style={{ padding: '14px 32px', background: 'transparent', border: '1px solid rgba(84, 32, 46,0.5)', borderRadius: 4, color: '#54202e', fontFamily: "'Cinzel', Georgia, serif", letterSpacing: 3, fontSize: 15, textTransform: 'uppercase', cursor: 'pointer' }}>{t('tarot.page.errors.startOver')}</button>
    </div>
  </div>
  );
};

export default TarotExperience;
