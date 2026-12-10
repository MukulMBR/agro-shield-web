import { useTranslation } from 'react-i18next';
import { PhoneCall, Settings2, ShieldCheck, User, Zap, ZapOff } from 'lucide-react';
import { useCustomer } from '../context/CustomerContext';
import { useInventory } from '../context/InventoryContext';

export function CustomerAccountButton({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const {
    customerUser,
    profile,
    isVerifiedCustomer,
    needsMandatoryMobile,
    setIsAuthModalOpen,
    lowDataMode,
    setLowDataMode,
  } = useCustomer();
  const { isAdmin, setIsAdminOpen } = useInventory();

  const heightCls = compact ? 'min-h-[38px] px-2.5 text-[11px]' : 'min-h-[42px] px-3.5 text-xs';

  const displayName =
    profile?.name?.trim() ||
    customerUser?.displayName?.trim() ||
    customerUser?.email?.split('@')[0] ||
    (compact ? 'Account' : 'My Account');

  const compactFirstName = displayName.split(/\s+/)[0] || displayName;

  const lowDataToggle = (
    <button
      type="button"
      onClick={() => setLowDataMode(!lowDataMode)}
      aria-pressed={lowDataMode}
      title={lowDataMode ? 'Low-Data Mode ON (click for full animations)' : 'Switch to Low-Data Mode'}
      className={`inline-flex ${compact ? 'min-h-[38px] px-2 text-[11px]' : 'min-h-[42px] px-2.5 text-xs'} items-center gap-1 rounded-xl border font-bold transition cursor-pointer ${
        lowDataMode
          ? 'border-amber-400 bg-amber-100 text-amber-950'
          : compact
            ? 'border-emerald-700 bg-emerald-800/70 text-emerald-100 hover:bg-emerald-700'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {lowDataMode ? <ZapOff className="h-3.5 w-3.5 text-amber-700" /> : <Zap className="h-3.5 w-3.5" />}
      {!compact && <span className="hidden xl:inline">{lowDataMode ? 'Lite' : '3G Lite'}</span>}
    </button>
  );

  const adminShortcut = isAdmin ? (
    <button
      type="button"
      onClick={() => setIsAdminOpen(true)}
      className={`inline-flex ${heightCls} items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-100 font-extrabold text-amber-950 transition hover:bg-amber-200 cursor-pointer whitespace-nowrap`}
      title="Open Admin Page"
    >
      <Settings2 className="h-3.5 w-3.5 shrink-0 text-amber-800" />
      <span>{compact ? 'Admin' : 'Admin Page'}</span>
    </button>
  ) : null;

  if (customerUser && (isVerifiedCustomer || needsMandatoryMobile || isAdmin)) {
    return (
      <div className="inline-flex items-center gap-1.5">
        {lowDataToggle}
        {adminShortcut}
        <button
          type="button"
          data-account-target="true"
          onClick={() => setIsAuthModalOpen(true)}
          title={
            needsMandatoryMobile
              ? `${displayName} • ${t('account.headerAddMobile')}`
              : `${displayName} • My Orders`
          }
          className={`inline-flex ${heightCls} items-center gap-1.5 rounded-xl border font-bold transition cursor-pointer ${
            needsMandatoryMobile
              ? compact
                ? 'border-amber-400 bg-amber-100 text-amber-950'
                : 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
              : compact
                ? 'border-emerald-500/50 bg-emerald-800 text-[#FDE047] hover:bg-emerald-700'
                : 'border-emerald-300 bg-emerald-50 text-[#1B4332] hover:bg-emerald-100'
          }`}
        >
          {needsMandatoryMobile ? (
            <PhoneCall className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
          )}
          <span className="max-w-[78px] sm:max-w-[130px] truncate">
            {compact ? compactFirstName : displayName}
          </span>
          {needsMandatoryMobile && !compact && (
            <span className="rounded-full bg-amber-200/80 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-900">
              +91?
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      {lowDataToggle}
      {adminShortcut}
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
    </div>
  );
}
