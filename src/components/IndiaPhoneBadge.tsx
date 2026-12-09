import { PhoneCall } from 'lucide-react';

interface IndianFlagSvgProps {
  className?: string;
}

/**
 * Crisp SVG Indian Tricolour Flag (avoids OS emoji tofu boxes on older Windows/Android).
 */
export function IndianFlagSvg({ className = 'h-3.5 w-5' }: IndianFlagSvgProps) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={`${className} shrink-0 rounded-[2px] border border-slate-300/60 shadow-2xs`}
      aria-label="India"
    >
      <rect width="24" height="5.33" y="0" fill="#FF9933" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.33" y="10.67" fill="#138808" />
      <circle cx="12" cy="8" r="2.05" fill="none" stroke="#000080" strokeWidth="0.65" />
      <circle cx="12" cy="8" r="0.45" fill="#000080" />
    </svg>
  );
}

interface IndiaPhoneLinkProps {
  phone10: string;
  formattedPhone: string;
  variant?: 'topbar' | 'header' | 'mobile-icon' | 'pill';
  label?: string;
}

/**
 * Interactive India phone link displaying only the Indian Flag SVG (no redundant IN/+91 text).
 */
export function IndiaPhoneLink({
  phone10,
  formattedPhone,
  variant = 'pill',
  label,
}: IndiaPhoneLinkProps) {
  const telHref = `tel:+91${phone10}`;

  if (variant === 'mobile-icon') {
    return (
      <a
        href={telHref}
        title={formattedPhone}
        aria-label={`Call ${formattedPhone}`}
        className="group inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-700/25 bg-emerald-50 px-2 text-emerald-900 shadow-2xs transition active:scale-95 hover:bg-emerald-100"
      >
        <IndianFlagSvg className="h-3.5 w-5" />
        <PhoneCall className="h-3.5 w-3.5 text-emerald-700 transition-transform group-hover:rotate-12" />
      </a>
    );
  }

  if (variant === 'topbar') {
    return (
      <a
        href={telHref}
        className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 font-bold text-amber-200 transition hover:bg-white/20 hover:text-white active:scale-95"
        title={`Tap to call ${formattedPhone}`}
      >
        <IndianFlagSvg className="h-3.5 w-5" />
        <PhoneCall className="h-3.5 w-3.5 text-amber-300 transition-transform group-hover:rotate-12" />
        <span className="font-mono-tech">{formattedPhone}</span>
      </a>
    );
  }

  return (
    <a
      href={telHref}
      className="group inline-flex items-center gap-2 rounded-xl border border-emerald-700/25 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 shadow-2xs transition hover:bg-emerald-100 active:scale-95"
    >
      <IndianFlagSvg className="h-3.5 w-5" />
      <PhoneCall className="h-3.5 w-3.5 text-emerald-700 transition-transform group-hover:rotate-12" />
      <span className="font-mono-tech">{label || formattedPhone}</span>
    </a>
  );
}
