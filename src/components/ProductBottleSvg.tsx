import type { ProductCategory } from '../data/products';

export function ProductBottleSvg({
  accentHex,
  category,
  label,
}: {
  accentHex: string;
  category: ProductCategory;
  label: string;
}) {
  const isPouch = category === 'herbicide' || label.includes('g') || label.includes('kg');

  return (
    <div className="relative flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl border border-emerald-900/10 bg-gradient-to-b from-[#F0F7F1] to-[#E3EFE5] p-2">
      <svg viewBox="0 0 80 100" className="relative h-20 w-16 drop-shadow-[0_4px_10px_rgba(20,83,45,0.16)]" aria-hidden="true">
        {isPouch ? (
          <>
            <rect x="14" y="12" width="52" height="78" rx="7" fill="#FFFFFF" stroke="#14532D" strokeWidth="2" />
            <rect x="14" y="12" width="52" height="12" rx="4" fill="#14532D" />
            <rect x="20" y="32" width="40" height="40" rx="5" fill={accentHex} fillOpacity="0.18" stroke={accentHex} strokeWidth="1.4" />
            <circle cx="40" cy="48" r="9" fill={accentHex} />
            <path d="M36 48 L39 51 L45 45" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <rect x="25" y="76" width="30" height="8" rx="3" fill="#DCFCE7" />
            <text x="40" y="82.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#14532D">
              {label}
            </text>
          </>
        ) : (
          <>
            <rect x="30" y="6" width="20" height="10" rx="2.5" fill="#EA580C" />
            <path
              d="M32 16 L48 16 L55 28 L55 88 C55 91.5 52 94 48 94 L32 94 C28 94 25 91.5 25 88 L25 28 Z"
              fill="#FFFFFF"
              stroke="#14532D"
              strokeWidth="2"
            />
            <rect x="28" y="34" width="24" height="42" rx="4" fill="#14532D" />
            <rect x="28" y="34" width="24" height="12" rx="3" fill={accentHex} />
            <circle cx="40" cy="56" r="7" fill="#FFFFFF" />
            <path d="M37 56 L39.5 58.5 L44 53.5" stroke="#15803D" strokeWidth="2" fill="none" strokeLinecap="round" />
            <text x="40" y="72" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#DCFCE7">
              {label}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
