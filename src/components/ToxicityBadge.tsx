import { useTranslation } from 'react-i18next';
import type { ToxicityClass } from '../data/products';

const COLOR_MAP: Record<
  ToxicityClass,
  { fill: string; bg: string; border: string; text: string }
> = {
  green: {
    fill: '#16A34A',
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    text: 'text-emerald-900',
  },
  blue: {
    fill: '#0284C7',
    bg: 'bg-sky-50',
    border: 'border-sky-300',
    text: 'text-sky-900',
  },
  yellow: {
    fill: '#EAB308',
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    text: 'text-amber-950',
  },
  red: {
    fill: '#DC2626',
    bg: 'bg-rose-50',
    border: 'border-rose-300',
    text: 'text-rose-900',
  },
};

export function ToxicityBadge({
  level,
  compact = false,
}: {
  level: ToxicityClass;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const style = COLOR_MAP[level];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${style.border} ${style.bg} px-2.5 py-0.5 text-[11px] font-semibold ${style.text}`}
      title={t(`catalog.toxicity.${level}`)}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
        <polygon points="12,1 23,12 12,23 1,12" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
        <polygon points="1,12 23,12 12,23" fill={style.fill} />
      </svg>
      {!compact && <span>{t(`catalog.toxicity.${level}`)}</span>}
    </span>
  );
}
