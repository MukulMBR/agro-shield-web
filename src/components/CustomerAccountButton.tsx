import { useTranslation } from 'react-i18next';
import { PhoneCall, ShieldCheck, User } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';

export function CustomerAccountButton({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { profile, isVerifiedCustomer, needsMandatoryMobile, setIsAuthModalOpen } = useCustomer();

  const heightCls = compact ? 'min-h-[36px] px-2.5 text-[11px]' : 'min-h-[42px] px-3.5 text-xs';

  if (isVerifiedCustomer && profile) {
    const label = compact ? `+91 ${profile.phone.slice(-4)}` : `+91 ${profile.phone}`;
    return (
      <button
        type="button"
        data-account-target="true"
        onClick={() => setIsAuthModalOpen(true)}
        title={`+91 ${profile.phone}`}
        className={`inline-flex ${heightCls} items-center gap-1.5 rounded-xl border font-bold transition cursor-pointer ${
          compact
            ? 'border-emerald-500/50 bg-emerald-800 text-[#FDE047] hover:bg-emerald-700'
            : 'border-emerald-300 bg-emerald-50 text-[#1B4332] hover:bg-emerald-100'
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
        <span className="font-mono-tech whitespace-nowrap">{label}</span>
      </button>
    );
  }

  if (needsMandatoryMobile) {
    return (
      <button
        type="button"
        data-account-target="true"
        onClick={() => setIsAuthModalOpen(true)}
        className={`inline-flex ${heightCls} items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 font-extrabold text-amber-900 transition hover:bg-amber-100 cursor-pointer whitespace-nowrap`}
      >
        <PhoneCall className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        <span>{t('account.headerAddMobile')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-account-target="true"
      onClick={() => setIsAuthModalOpen(true)}
      className={`inline-flex ${heightCls} items-center gap-1.5 rounded-xl border font-bold transition cursor-pointer whitespace-nowrap ${
        compact
          ? 'border-emerald-700 bg-emerald-800/80 text-white hover:bg-emerald-700'
          : 'border-emerald-300 bg-white text-[#1B4332] hover:bg-emerald-50'
      }`}
    >
      <User className="h-3.5 w-3.5 shrink-0" />
      <span>{t('account.headerLogin')}</span>
    </button>
  );
}
