import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, LogIn, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';

export function CartLoginPromptModal() {
  const { t } = useTranslation();
  const { cartLockPromptOpen, setCartLockPromptOpen, openAuthModal } = useCustomer();

  useEffect(() => {
    if (!cartLockPromptOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCartLockPromptOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cartLockPromptOpen, setCartLockPromptOpen]);

  if (!cartLockPromptOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1040] flex items-center justify-center bg-[#0D2118]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('account.cartLockTitle')}
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartLockPromptOpen(false);
      }}
    >
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={() => setCartLockPromptOpen(false)}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto mb-4 relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1B4332] to-[#16A34A] text-white shadow-lg">
          <ShoppingBag className="h-7 w-7" />
          <span className="absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#EA580C] text-white shadow-sm animate-bounce">
            <Lock className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-200 mb-2">
          <Sparkles className="h-3 w-3 text-[#EA580C]" />
          Login Required
        </div>

        <h3 className="text-lg font-extrabold text-[#14261C]">{t('account.cartLockTitle')}</h3>
        <p className="mt-1.5 text-xs font-medium text-slate-600 leading-relaxed">
          {t('account.cartLockDesc')}
        </p>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={() => openAuthModal('cart')}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#C2410C] transition-all active:scale-[0.98] cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>{t('account.cartLockCta')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCartLockPromptOpen(false)}
            className="w-full rounded-xl py-2 text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            {t('account.cartLockLater')}
          </button>
        </div>
      </div>
    </div>
  );
}
