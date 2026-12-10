import { useTranslation } from 'react-i18next';
import { MessageSquareQuote, ShieldCheck, Star } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';

export function ReviewsSection({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { publicReviews } = useCustomer();

  if (publicReviews.length === 0) return null;

  const avgRating = (
    publicReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0) / publicReviews.length
  ).toFixed(1);

  return (
    <section className={compact ? 'space-y-3' : 'mx-auto max-w-7xl px-6 py-4'}>
      <div className="agro-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <MessageSquareQuote className="h-4 w-4" />
              <span>{isTe ? 'రైతుల అభిప్రాయాలు' : 'VERIFIED DELIVERED ORDER REVIEWS'}</span>
            </div>
            <h3 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
              {isTe
                ? 'డెలివరీ పొందిన రైతుల సమీక్షలు'
                : 'Trusted by Local Growers Across Villages'}
            </h3>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            <span className="font-mono-tech">{avgRating}</span>
            <span className="text-slate-600">({publicReviews.length})</span>
          </div>
        </div>

        <div className={compact ? 'space-y-2.5' : 'grid grid-cols-1 md:grid-cols-3 gap-3.5'}>
          {publicReviews.slice(0, compact ? 4 : 6).map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-emerald-900/10 bg-[#F7FAF7] p-3.5 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: 5 }, (_, idx) => (
                    <Star
                      key={idx}
                      className={`h-3.5 w-3.5 ${
                        idx < rev.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                  <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
                  {isTe ? 'డెలివరీ ధృవీకరణ' : 'Verified Buyer'}
                </span>
              </div>

              <p className="text-slate-800 font-medium leading-relaxed">“{rev.comment}”</p>

              <div className="pt-1 border-t border-emerald-900/10 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                <span className="font-bold text-[#1B4332]">
                  {rev.farmerFirstName} • {rev.village}
                </span>
                {rev.productNames[0] && (
                  <span className="truncate max-w-[130px] text-slate-500">
                    {rev.productNames[0]}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
