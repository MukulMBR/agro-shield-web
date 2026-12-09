import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Calculator,
  Camera,
  CheckCircle2,
  MessageCircle,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { IMAGE_BLUR_PLACEHOLDERS } from '../../data/imagePlaceholders';

gsap.registerPlugin(ScrollTrigger);

interface DesktopScrollShowcaseProps {
  onJumpCatalog: () => void;
  onJumpCalc: () => void;
  onJumpAdvisory: () => void;
  reducedMotion?: boolean;
}

export function DesktopScrollShowcase({
  onJumpCatalog,
  onJumpCalc,
  onJumpAdvisory,
  reducedMotion = false,
}: DesktopScrollShowcaseProps) {
  const { t } = useTranslation();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stepsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !stepsRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-step-card', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: stepsRef.current,
          start: 'top 88%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const stages = [
    {
      num: '01',
      title: t('hero.stage1Title'),
      desc: t('hero.stage1Desc'),
      accent: 'border-emerald-200 bg-white',
      badge: 'bg-emerald-100 text-emerald-900',
    },
    {
      num: '02',
      title: t('hero.stage2Title'),
      desc: t('hero.stage2Desc'),
      accent: 'border-emerald-200 bg-white',
      badge: 'bg-emerald-100 text-emerald-900',
    },
    {
      num: '03',
      title: t('hero.stage3Title'),
      desc: t('hero.stage3Desc'),
      accent: 'border-sky-200 bg-white',
      badge: 'bg-sky-100 text-sky-900',
    },
    {
      num: '04',
      title: t('hero.stage4Title'),
      desc: t('hero.stage4Desc'),
      accent: 'border-amber-200 bg-white',
      badge: 'bg-amber-100 text-amber-900',
    },
  ];

  return (
    <section id="hero-telemetry" ref={sectionRef} className="mx-auto max-w-7xl px-6 pt-5 pb-6 space-y-5">
      {/* Visual-First Full-Bleed Sunlit Orchard & Product Hero */}
      <div
        className="relative overflow-hidden rounded-3xl border border-emerald-900/15 shadow-lg min-h-[450px] xl:min-h-[490px] flex items-center bg-[#E4EDE4] bg-cover bg-center"
        style={{
          backgroundImage: `url("${IMAGE_BLUR_PLACEHOLDERS['/images/hero-agro-banner.jpg']}")`,
        }}
      >
        <img
          src="/images/hero-agro-banner.webp"
          alt="Annapurna Agro Shield Nandaluru mango orchard and crop protection bottles"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className={`absolute inset-0 h-full w-full object-cover object-center ${
            reducedMotion ? '' : 'animate-ken-burns'
          }`}
        />

        {/* Crisp light-to-clear gradient scrim so left text has effortless sunlight contrast while keeping the farm & bottles crystal clear on the right */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(247, 251, 245, 0.96) 0%, rgba(247, 251, 245, 0.90) 44%, rgba(247, 251, 245, 0.25) 74%, rgba(247, 251, 245, 0.04) 100%)',
          }}
        />

        <div className="relative z-10 max-w-2xl p-8 xl:p-11 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/25 bg-white/95 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900 shadow-xs">
            <BadgeCheck className="h-4 w-4 text-emerald-700" />
            <span>{t('hero.badge')}</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
            {t('hero.title')}
          </h1>

          <p className="text-base text-slate-700 font-medium leading-relaxed max-w-xl">
            {t('hero.subtitle')}
          </p>

          <div className="flex flex-wrap gap-2 text-xs font-bold text-emerald-950">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-emerald-900/10 px-3 py-1.5 shadow-2xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              {t('hero.trust1')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-emerald-900/10 px-3 py-1.5 shadow-2xs">
              <Truck className="h-3.5 w-3.5 text-orange-600" />
              {t('hero.trust2')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-emerald-900/10 px-3 py-1.5 shadow-2xs">
              <Camera className="h-3.5 w-3.5 text-emerald-700" />
              {t('hero.trust3')}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={onJumpCatalog}
              className="btn-sheen inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#EA580C] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#C2410C] active:scale-95"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{t('hero.ctaExplore')}</span>
            </button>
            <button
              type="button"
              onClick={onJumpCalc}
              className="btn-sheen inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#14532D] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-900 active:scale-95"
            >
              <Calculator className="h-4 w-4" />
              <span>{t('hero.ctaCalc')}</span>
            </button>
            <button
              type="button"
              onClick={onJumpAdvisory}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-800/30 bg-white/95 px-4 py-3 text-sm font-bold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
            >
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              <span>{t('hero.ctaWhatsapp')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact 4-Step Protection Strip (below Hero photo, animated on scroll) */}
      <div ref={stepsRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stages.map((st) => (
          <div
            key={st.num}
            className={`hero-step-card rounded-2xl border p-4 shadow-xs transition hover-lift ${st.accent}`}
          >
            <span className={`inline-block rounded-lg px-2 py-0.5 font-mono-tech text-[11px] font-bold ${st.badge}`}>
              {st.title}
            </span>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">{st.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
