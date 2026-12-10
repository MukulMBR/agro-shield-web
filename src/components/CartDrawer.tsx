import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCustomer } from '../context/CustomerContext';
import { useInventory } from '../context/InventoryContext';
import { SHOP_CONFIG } from '../config/shop';
import { PRODUCT_IMAGES } from '../data/products';
import { buildWhatsAppOrderUrl, findDeliveryZoneForVillage } from '../utils/agroCalc';
import { IndianFlagSvg } from './IndiaPhoneBadge';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { toWebpUrl } from '../data/imagePlaceholders';

export function CartDrawer() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const lang = isTe ? 'te' : 'en';
  const { items, subtotalInr, updateQty, clearCart, recheckCart, isCartOpen, setIsCartOpen } = useCart();
  const { profile, isVerifiedCustomer, setIsAuthModalOpen } = useCustomer();
  const { whatsappDigits, formattedPhone } = useInventory();

  const nameId = useId();
  const phoneId = useId();
  const villageId = useId();

  const [fulfillment, setFulfillment] = useState<'cod' | 'pickup'>('cod');
  const [farmerName, setFarmerName] = useState('');
  const [farmerPhone, setFarmerPhone] = useState('');
  const [village, setVillage] = useState('');
  const [recheckNotice, setRecheckNotice] = useState('');
  useLockBodyScroll(isCartOpen);

  useEffect(() => {
    if (!profile) return;
    if (profile.name && !farmerName) setFarmerName(profile.name);
    if (profile.phone && !farmerPhone) setFarmerPhone(profile.phone);
    if (profile.village && !village) setVillage(profile.village);
  }, [profile, farmerName, farmerPhone, village]);

  if (!isCartOpen) return null;

  const zone = findDeliveryZoneForVillage(village);
  const deliveryFee =
    fulfillment === 'pickup' || items.length === 0
      ? 0
      : zone
      ? subtotalInr >= zone.freeAboveInr
        ? 0
        : zone.feeInr
      : 50;

  const totalPayable = subtotalInr + deliveryFee;

  const whatsappUrl = buildWhatsAppOrderUrl({
    items,
    fulfillment,
    farmerName,
    farmerPhone,
    village,
    deliveryFee,
    lang,
    shopWhatsappNumber: whatsappDigits,
  });

  const missingDetails = !farmerName.trim() || !farmerPhone.trim();
  const hasName = farmerName.trim().length > 0;
  const hasPhone = farmerPhone.replace(/\D/g, '').length >= 10;
  const hasVillage = village.trim().length > 0;
  const readySteps = Number(hasName) + Number(hasPhone) + Number(hasVillage);

  return (
    <div
      data-lenis-prevent
      onClick={() => setIsCartOpen(false)}
      className="fixed inset-0 z-[1100] flex justify-end bg-slate-950/50 backdrop-blur-xs overscroll-contain"
    >
      <div
        role="dialog"
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl overscroll-contain"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-[#F6F8F4]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-emerald-700" />
            <h3 className="text-lg font-bold text-slate-900">{t('cart.title')}</h3>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 pb-8 space-y-4"
        >
          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
              {t('cart.empty')}
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((line) => {
                  const rawImg = line.product.imageUrl || PRODUCT_IMAGES[line.product.id];
                  const thumbUrl = toWebpUrl(rawImg) || rawImg;
                  return (
                  <div
                    key={`${line.product.id}-${line.pack.sizeLabel}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F9FBF9] p-3.5"
                  >
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt={isTe ? line.product.nameTe : line.product.nameEn}
                        className="h-12 w-12 shrink-0 rounded-xl border border-emerald-900/10 bg-[#F4F8F4] object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {isTe ? line.product.nameTe : line.product.nameEn}
                      </div>
                      <div className="text-xs text-slate-600">
                        {line.pack.sizeLabel} • ₹{line.pack.priceInr}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateQty(line.product.id, line.pack.sizeLabel, -1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono-tech text-sm font-bold text-slate-900">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateQty(line.product.id, line.pack.sizeLabel, 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  );
                })}

                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isTe ? 'బ్యాగ్ ఖాళీ చేయండి' : 'Clear Cart'}</span>
                </button>
              </div>

              {!isVerifiedCustomer && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
                      <span className="truncate">{t('account.cartBannerTitle')}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-amber-800 leading-snug">
                      {t('account.cartBannerDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      setIsAuthModalOpen(true);
                    }}
                    className="shrink-0 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#143527] cursor-pointer"
                  >
                    {t('account.cartBannerBtn')}
                  </button>
                </div>
              )}

              {/* Fulfillment Toggle & Farmer Details */}
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                  {t('cart.fulfillment')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillment('cod')}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-xs font-bold ${
                      fulfillment === 'cod'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {t('cart.cod')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('pickup')}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-xs font-bold ${
                      fulfillment === 'pickup'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {t('cart.pickup')}
                  </button>
                </div>

                <div>
                  <label htmlFor={nameId} className="sr-only">
                    {t('cart.farmerName')}
                  </label>
                  <input
                    id={nameId}
                    name="farmerName"
                    type="text"
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder={t('cart.farmerName')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor={phoneId} className="sr-only">
                    {t('cart.farmerPhone')}
                  </label>
                  <input
                    id={phoneId}
                    name="farmerPhone"
                    type="tel"
                    value={farmerPhone}
                    onChange={(e) => setFarmerPhone(e.target.value)}
                    placeholder={t('cart.farmerPhone')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor={villageId} className="sr-only">
                    {t('cart.village')}
                  </label>
                  <input
                    id={villageId}
                    name="farmerVillage"
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder={t('cart.village')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['Rachapalle', 'Nandaluru', 'Rajampet', 'Kodur'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setVillage(v)}
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                          village.toLowerCase() === v.toLowerCase()
                            ? 'border-emerald-700 bg-emerald-100 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {missingDetails && (
                  <p className="text-[11px] font-medium text-amber-800">{t('cart.validationWarn')}</p>
                )}
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-[#F6F8F4] p-5 space-y-3 safe-pb">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-700">
                <span>{t('cart.subtotal')}</span>
                <span className="font-mono-tech font-semibold">₹{subtotalInr}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>{t('cart.delivery')}</span>
                <span className="font-mono-tech font-bold text-emerald-700">
                  {deliveryFee === 0 ? t('cart.freeLabel') : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-slate-900">
                <span>{t('cart.total')}</span>
                <span className="font-mono-tech text-emerald-800">₹{totalPayable}</span>
              </div>
            </div>

                {recheckNotice && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                {recheckNotice}
              </div>
            )}

            {/* 3-Step Farmer Details Readiness Indicator */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <div className="flex items-center gap-2 text-slate-600">
                  <span className={`inline-flex items-center gap-0.5 ${hasName ? 'text-emerald-700' : ''}`}>
                    {hasName && <Check className="h-3 w-3" />}
                    {isTe ? 'పేరు' : 'Name'}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className={`inline-flex items-center gap-0.5 ${hasPhone ? 'text-emerald-700' : ''}`}>
                    {hasPhone && <Check className="h-3 w-3" />}
                    {isTe ? 'ఫోన్' : 'Mobile'}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className={`inline-flex items-center gap-0.5 ${hasVillage ? 'text-emerald-700' : ''}`}>
                    {hasVillage && <Check className="h-3 w-3" />}
                    {isTe ? 'గ్రామం' : 'Village'}
                  </span>
                </div>
                <span className={readySteps === 3 ? 'text-emerald-700' : 'text-amber-700'}>
                  {readySteps}/3 {readySteps === 3 ? (isTe ? 'సిద్ధం' : 'Ready') : ''}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    readySteps === 3 ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${(readySteps / 3) * 100}%` }}
                />
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                const removed = recheckCart();
                if (removed > 0) {
                  e.preventDefault();
                  setRecheckNotice(
                    isTe
                      ? 'గడువు ముగిసిన లేదా స్టాక్ లేని మందులు బ్యాగ్ నుండి తొలగించబడ్డాయి. దయచేసి మళ్లీ చూడండి.'
                      : 'Expired or out-of-stock pack(s) were removed from your cart. Please review before checkout.'
                  );
                } else {
                  setRecheckNotice('');
                }
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#C2410C]"
            >
              <MessageCircle className="h-5 w-5" />
              <span>{t('cart.checkoutWhatsapp')}</span>
            </a>
            <p className="text-[11px] text-center text-slate-600">{t('cart.complianceNote')}</p>
            <p className="inline-flex w-full items-center justify-center gap-1.5 text-[10px] text-center text-slate-600 font-mono-tech">
              <IndianFlagSvg className="h-3 w-4" />
              <span>{formattedPhone} • {isTe ? SHOP_CONFIG.brandTe : SHOP_CONFIG.brandEn}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
