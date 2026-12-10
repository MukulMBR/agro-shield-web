import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Crosshair,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tractor,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCustomer, type CustomerOrderRecord } from '../context/CustomerContext';
import { useInventory } from '../context/InventoryContext';
import { SHOP_CONFIG } from '../config/shop';
import { PRODUCT_IMAGES } from '../data/products';
import { buildWhatsAppOrderUrl, findDeliveryZoneForVillage } from '../utils/agroCalc';
import { IndianFlagSvg } from './IndiaPhoneBadge';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { toWebpUrl } from '../data/imagePlaceholders';
import type { PickedMapAddress } from './AddressMapPickerModal';
import { isValidIndianMobile10 } from '../services/firebase';

const AddressMapPickerModal = lazy(() =>
  import('./AddressMapPickerModal').then((m) => ({ default: m.AddressMapPickerModal }))
);
const LAST_VILLAGE_KEY = 'annapurna_last_village_v1';

type CheckoutStep = 'cart' | 'address' | 'payment' | 'confirmed';
type AddressTag = 'Home' | 'Farm' | 'Other';

export function CartDrawer() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const lang = isTe ? 'te' : 'en';
  const { items, subtotalInr, addItem, updateQty, clearCart, recheckCart, isCartOpen, setIsCartOpen } = useCart();
  const { customerUser, profile, isVerifiedCustomer, setIsAuthModalOpen, orders, recordOrder } = useCustomer();
  const { activeProducts, whatsappDigits, formattedPhone } = useInventory();

  const nameId = useId();
  const phoneId = useId();
  const houseId = useId();
  const streetId = useId();
  const villageId = useId();
  const pinId = useId();

  const [step, setStep] = useState<CheckoutStep>('cart');
  const [showOrdersTab, setShowOrdersTab] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<CustomerOrderRecord | null>(null);
  const [fulfillment, setFulfillment] = useState<'cod' | 'pickup'>('cod');
  const [farmerName, setFarmerName] = useState('');
  const [farmerPhone, setFarmerPhone] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [street, setStreet] = useState('');
  const [village, setVillage] = useState(() => {
    try {
      return localStorage.getItem(LAST_VILLAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [pincode, setPincode] = useState('');
  const [addressTag, setAddressTag] = useState<AddressTag>('Home');
  const [mapPinUrl, setMapPinUrl] = useState('');
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [recheckNotice, setRecheckNotice] = useState('');

  const isDrawerVisible = Boolean(customerUser && isCartOpen);
  useLockBodyScroll(isDrawerVisible);

  // Sync verified profile into checkout fields cleanly without overriding user edits
  useEffect(() => {
    if (!profile) return;
    if (profile.name && !farmerName) setFarmerName(profile.name);
    if (profile.phone && !farmerPhone) setFarmerPhone(profile.phone);
    if (profile.village && !village) setVillage(profile.village);
  }, [profile, farmerName, farmerPhone, village]);

  useEffect(() => {
    if (!village.trim()) return;
    try {
      localStorage.setItem(LAST_VILLAGE_KEY, village.trim());
    } catch {
      // Ignore storage quota issues
    }
  }, [village]);

  const handleClose = () => {
    setIsCartOpen(false);
    setShowOrdersTab(false);
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
  };

  if (!isDrawerVisible) return null;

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
  const fullHouseAddress = [houseNo.trim(), street.trim()].filter(Boolean).join(', ');

  const whatsappUrl = buildWhatsAppOrderUrl({
    items,
    fulfillment,
    farmerName,
    farmerPhone,
    village,
    houseAddress: fullHouseAddress,
    pincode: pincode.trim(),
    addressTag,
    mapPinUrl: mapPinUrl || undefined,
    paymentStatus:
      fulfillment === 'pickup'
        ? 'Pay at Store Counter'
        : 'Pay on Delivery (Online UPI skipped for now)',
    deliveryFee,
    lang,
    shopWhatsappNumber: whatsappDigits,
  });

  const handleApplyMapAddress = (picked: PickedMapAddress) => {
    if (picked.street) setStreet(picked.street);
    if (picked.village) setVillage(picked.village);
    if (picked.pincode) setPincode(picked.pincode);
    setMapPinUrl(picked.mapPinUrl);
    setMapPickerOpen(false);
  };

  const handleQuickGps = () => {
    if (!navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMapPinUrl(`https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
          );
          if (res.ok) {
            const data = (await res.json()) as {
              address?: {
                road?: string;
                neighbourhood?: string;
                suburb?: string;
                village?: string;
                hamlet?: string;
                town?: string;
                city?: string;
                county?: string;
                postcode?: string;
              };
            };
            const a = data.address;
            const autoStreet = [a?.road, a?.neighbourhood, a?.suburb].filter(Boolean).join(', ');
            const autoVillage = a?.village || a?.hamlet || a?.town || a?.city || a?.county || '';
            if (autoStreet) setStreet(autoStreet);
            if (autoVillage) setVillage(autoVillage);
            if (a?.postcode) setPincode(a.postcode);
          }
        } catch {
          // GPS pin URL still saved cleanly even offline
        } finally {
          setLocatingGps(false);
        }
      },
      () => setLocatingGps(false),
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  const hasValidDeliveryDetails =
    farmerName.trim().length > 0 &&
    isValidIndianMobile10(farmerPhone) &&
    houseNo.trim().length > 0 &&
    village.trim().length > 0;

  const finalizeAndClearCart = () => {
    const orderId = `AAS-${Date.now().toString().slice(-6)}`;
    const snapshot: CustomerOrderRecord = {
      id: orderId,
      createdAt: new Date().toISOString(),
      fulfillment,
      farmerName: farmerName.trim() || profile?.name || 'Farmer',
      farmerPhone: farmerPhone.trim() || profile?.phone || '',
      village: village.trim(),
      houseAddress: fulfillment === 'cod' ? fullHouseAddress : undefined,
      pincode: fulfillment === 'cod' && pincode.trim() ? pincode.trim() : undefined,
      addressTag: fulfillment === 'cod' ? addressTag : undefined,
      mapPinUrl: fulfillment === 'cod' && mapPinUrl ? mapPinUrl : undefined,
      paymentStatus:
        fulfillment === 'pickup'
          ? 'Store Counter Self-Pickup'
          : 'Pay on Delivery (Online UPI skipped)',
      subtotalInr,
      deliveryFee,
      totalPayable,
      whatsappUrl,
      items: items.map((line) => ({
        productId: line.product.id,
        nameEn: line.product.nameEn,
        nameTe: line.product.nameTe,
        sizeLabel: line.pack.sizeLabel,
        quantity: line.quantity,
        priceInr: line.pack.priceInr,
      })),
    };

    void recordOrder(snapshot);
    setConfirmedOrder(snapshot);
    clearCart();
    setStep('confirmed');
  };

  const handlePickupConfirm = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const removed = recheckCart();
    if (removed > 0) {
      e.preventDefault();
      setRecheckNotice(
        isTe
          ? 'గడువు ముగిసిన లేదా స్టాక్ లేని మందులు బ్యాగ్ నుండి తొలగించబడ్డాయి. దయచేసి మళ్లీ చూడండి.'
          : 'Expired or out-of-stock pack(s) were removed from your cart. Please review before checkout.'
      );
      return;
    }
    setRecheckNotice('');
    finalizeAndClearCart();
  };

  const handleConfirmSkippedPaymentOrder = () => {
    const removed = recheckCart();
    if (removed > 0) {
      setStep('cart');
      setRecheckNotice(
        isTe
          ? 'గడువు ముగిసిన లేదా స్టాక్ లేని మందులు బ్యాగ్ నుండి తొలగించబడ్డాయి. దయచేసి మళ్లీ చూడండి.'
          : 'Expired or out-of-stock pack(s) were removed from your cart. Please review.'
      );
      return;
    }
    setRecheckNotice('');
    finalizeAndClearCart();
  };

  return (
    <>
      <div
        data-lenis-prevent
        className="fixed inset-0 z-[1000] flex justify-end bg-slate-950/55 backdrop-blur-xs overscroll-contain"
        onClick={handleClose}
      >
        <div
          role="dialog"
          aria-label={t('cart.title')}
          data-lenis-prevent
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white text-slate-900 shadow-2xl overscroll-contain animate-in slide-in-from-right duration-200"
        >
          {/* Top Bar */}
          <div className="border-b border-slate-200 bg-[#F6F8F4] px-5 py-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-emerald-700" />
                <h3 className="text-lg font-extrabold text-slate-900">{t('cart.title')}</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowOrdersTab((v) => !v)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition cursor-pointer ${
                    showOrdersTab
                      ? 'border-[#1B4332] bg-[#1B4332] text-white'
                      : 'border-emerald-300 bg-white text-[#1B4332] hover:bg-emerald-50'
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>
                    {isTe ? 'నా ఆర్డర్లు' : 'My Orders'} ({orders.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close cart"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Swiggy/Zomato Style Progress Stepper for Delivery */}
            {!showOrdersTab && items.length > 0 && fulfillment === 'cod' && step !== 'confirmed' && (
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                {[
                  { id: 'cart' as const, num: 1, label: t('checkout.stepCart') },
                  { id: 'address' as const, num: 2, label: t('checkout.stepAddress') },
                  { id: 'payment' as const, num: 3, label: t('checkout.stepPayment') },
                ].map((s, idx) => {
                  const active = step === s.id;
                  const passed =
                    (step === 'address' && idx === 0) ||
                    (step === 'payment' && idx < 2);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={idx === 2 && !hasValidDeliveryDetails}
                      onClick={() => {
                        if (idx === 0) setStep('cart');
                        if (idx === 1) setStep('address');
                        if (idx === 2 && hasValidDeliveryDetails) setStep('payment');
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-xs'
                          : passed
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                          passed ? 'bg-[#16A34A] text-white' : 'bg-black/10'
                        }`}
                      >
                        {passed ? <Check className="h-2.5 w-2.5" /> : s.num}
                      </span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div
            data-lenis-prevent
            className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 pb-8 space-y-4"
          >
            {showOrdersTab ? (
              /* ORDER HISTORY TAB */
              <div className="space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-[#1B4332]">
                    {isTe ? 'మీ గత ఆర్డర్లు' : 'Your Previous Orders'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowOrdersTab(false)}
                    className="text-xs font-bold text-[#EA580C] hover:underline cursor-pointer"
                  >
                    {isTe ? 'బ్యాగ్‌కు వెళ్ళండి' : 'Back to Cart'}
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-medium text-slate-600">
                    {isTe
                      ? 'ఇంకా ఎటువంటి ఆర్డర్లు లేవు. ఆర్డర్ చేసిన వెంటనే ఇక్కడ కనిపిస్తుంది.'
                      : 'No orders placed yet. Your confirmed orders will appear right here.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tech font-extrabold text-[#1B4332]">
                            #{ord.id}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                            {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>

                        <div className="space-y-0.5 text-slate-700">
                          {ord.items.map((it, idx) => (
                            <div key={`${it.productId}-${idx}`} className="flex justify-between">
                              <span className="truncate pr-2">
                                {isTe ? it.nameTe : it.nameEn} ({it.sizeLabel}) × {it.quantity}
                              </span>
                              <span className="font-mono-tech font-bold shrink-0">
                                ₹{it.priceInr * it.quantity}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between border-t border-emerald-200/70 pt-2">
                          <div>
                            <div className="font-extrabold text-slate-900">
                              {isTe ? 'మొత్తం' : 'Total'}: ₹{ord.totalPayable}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {ord.fulfillment === 'pickup' ? t('cart.pickup') : t('cart.cod')}
                              {ord.village ? ` • ${ord.village}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                ord.items.forEach((it) => {
                                  const prod = activeProducts.find((p) => p.id === it.productId);
                                  const pk = prod?.packs.find((p) => p.sizeLabel === it.sizeLabel);
                                  if (prod && pk) {
                                    addItem(prod, pk, it.quantity);
                                  }
                                });
                                setShowOrdersTab(false);
                                setStep('cart');
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>{isTe ? 'మళ్ళీ ఆర్డర్' : 'Reorder'}</span>
                            </button>
                            <a
                              href={ord.whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#15803D]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : step === 'confirmed' && confirmedOrder ? (
              /* Animated Order Celebration View (rendered even after active cart is cleared!) */
              <div className="py-4 text-center space-y-5 animate-in fade-in zoom-in-95 duration-300">
                <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping" />
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#16A34A] to-[#1B4332] text-white shadow-[0_12px_32px_rgba(22,163,74,0.4)]">
                    <CheckCircle2 className="h-10 w-10" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-900">
                    <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                    <span>#{confirmedOrder.id}</span>
                  </div>
                  <h4 className="text-xl font-extrabold text-[#14261C]">
                    {t('checkout.orderConfirmedTitle')}
                  </h4>
                  <p className="text-xs font-medium text-slate-600 max-w-xs mx-auto leading-relaxed">
                    {t('checkout.orderConfirmedSub')}
                  </p>
                </div>

                {/* Order Recap Box */}
                <div className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-4 text-left space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-extrabold text-[#1B4332]">
                    <span className="inline-flex items-center gap-1.5">
                      {confirmedOrder.fulfillment === 'pickup' ? (
                        <Store className="h-4 w-4 text-[#EA580C]" />
                      ) : (
                        <Truck className="h-4 w-4 text-[#16A34A]" />
                      )}
                      {confirmedOrder.fulfillment === 'pickup' ? t('cart.pickup') : t('cart.cod')}
                    </span>
                    <span className="font-mono-tech text-sm">₹{confirmedOrder.totalPayable}</span>
                  </div>

                  <div className="border-t border-emerald-200/70 pt-2 space-y-1 text-slate-700">
                    <div>
                      <span className="font-bold">{confirmedOrder.farmerName}</span> • +91{' '}
                      {confirmedOrder.farmerPhone}
                    </div>
                    {confirmedOrder.fulfillment === 'cod' && (
                      <div className="text-slate-600">
                        <span className="font-bold text-emerald-900">
                          [{confirmedOrder.addressTag || 'Home'}]
                        </span>{' '}
                        {[confirmedOrder.houseAddress, confirmedOrder.village, confirmedOrder.pincode]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    )}
                    {confirmedOrder.mapPinUrl && confirmedOrder.fulfillment === 'cod' && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A34A]">
                        <MapPin className="h-3 w-3" />
                        {t('checkout.mapPinAttached')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={confirmedOrder.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-lg hover:bg-[#15803D] transition-all active:scale-[0.98]"
                  >
                    <MessageCircle className="h-5 w-5" />
                    <span>{t('checkout.sendConfirmedWa')}</span>
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('cart');
                        setConfirmedOrder(null);
                        setShowOrdersTab(true);
                      }}
                      className="rounded-xl border border-emerald-200 py-2.5 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer"
                    >
                      {isTe ? 'నా ఆర్డర్లు చూడండి' : 'View My Orders'}
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      {isTe ? 'పూర్తయింది' : 'Done'}
                    </button>
                  </div>
                </div>
              </div>
            ) : items.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                  {t('cart.empty')}
                </div>
                {orders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOrdersTab(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 py-3 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-100 cursor-pointer"
                  >
                    <ClipboardList className="h-4 w-4" />
                    <span>
                      {isTe
                        ? `మీ గత ఆర్డర్లు చూడండి (${orders.length})`
                        : `View Your Previous Orders (${orders.length})`}
                    </span>
                  </button>
                )}
              </div>
            ) : step === 'cart' ? (
              /* STEP 1: ITEMS & FULFILLMENT MODE */
              <div className="space-y-4 animate-in fade-in duration-200">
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

                {/* Items List */}
                <div className="space-y-2.5">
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
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 cursor-pointer"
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
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isTe ? 'బ్యాగ్ ఖాళీ చేయండి' : 'Clear Cart'}</span>
                  </button>
                </div>

                {/* Swiggy/Zomato Mode Selector */}
                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    {t('cart.fulfillment')}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFulfillment('cod')}
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                        fulfillment === 'cod'
                          ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-md scale-[1.01]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <Truck className={`h-4 w-4 ${fulfillment === 'cod' ? 'text-[#FDE047]' : 'text-emerald-700'}`} />
                      <span className="text-xs font-extrabold leading-tight">{t('cart.cod')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillment('pickup')}
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                        fulfillment === 'pickup'
                          ? 'border-[#1B4332] bg-[#1B4332] text-white shadow-md scale-[1.01]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <Store className={`h-4 w-4 ${fulfillment === 'pickup' ? 'text-[#FDE047]' : 'text-[#EA580C]'}`} />
                      <span className="text-xs font-extrabold leading-tight">{t('cart.pickup')}</span>
                    </button>
                  </div>

                  {fulfillment === 'pickup' && (
                    <div className="space-y-2.5 pt-1 animate-in fade-in duration-200">
                      <p className="rounded-xl border border-emerald-200 bg-white p-3 text-xs font-medium text-emerald-900">
                        {t('checkout.selfPickupNote')}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          id={`${nameId}-pickup`}
                          name="pickupFarmerName"
                          aria-label={t('cart.farmerName')}
                          type="text"
                          value={farmerName}
                          onChange={(e) => setFarmerName(e.target.value)}
                          placeholder={t('cart.farmerName')}
                          className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                        <input
                          id={`${phoneId}-pickup`}
                          name="pickupFarmerPhone"
                          aria-label={t('cart.farmerPhone')}
                          type="tel"
                          value={farmerPhone}
                          onChange={(e) => setFarmerPhone(e.target.value)}
                          placeholder={t('cart.farmerPhone')}
                          className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : step === 'address' ? (
              /* STEP 2: SWIGGY/ZOMATO HOUSE ADDRESS + OPTIONAL MAP AUTO-FILL */
              <div className="space-y-4 animate-in slide-in-from-right-4 duration-200">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep('cart')}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{t('checkout.backToCart')}</span>
                  </button>
                  {mapPinUrl && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                      <MapPin className="h-3 w-3 text-[#16A34A]" />
                      {t('checkout.mapPinAttached')}
                    </span>
                  )}
                </div>

                {/* Optional Map & GPS Auto-Fill Box */}
                <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-amber-50/40 p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMapPickerOpen(true)}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#143527] cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 text-[#FDE047]" />
                      <span>{t('checkout.selectMapBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickGps}
                      disabled={locatingGps}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
                    >
                      {locatingGps ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Crosshair className="h-4 w-4 text-[#EA580C]" />
                      )}
                      <span>{locatingGps ? t('checkout.locating') : t('checkout.useGpsBtn')}</span>
                    </button>
                  </div>
                </div>

                {/* Address Tag Pills */}
                <div className="flex items-center gap-2">
                  {[
                    { id: 'Home' as const, icon: Home, label: t('checkout.tagHome') },
                    { id: 'Farm' as const, icon: Tractor, label: t('checkout.tagFarm') },
                    { id: 'Other' as const, icon: MapPin, label: t('checkout.tagOther') },
                  ].map((tag) => {
                    const Icon = tag.icon;
                    const active = addressTag === tag.id;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => setAddressTag(tag.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                          active
                            ? 'border-[#1B4332] bg-emerald-100 text-[#1B4332]'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tag.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Receiver Contact + House Address Inputs */}
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F9FBF9] p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor={nameId} className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('cart.farmerName')} *
                      </label>
                      <input
                        id={nameId}
                        type="text"
                        value={farmerName}
                        onChange={(e) => setFarmerName(e.target.value)}
                        placeholder={t('cart.farmerName')}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor={phoneId} className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('cart.farmerPhone')} *
                      </label>
                      <input
                        id={phoneId}
                        type="tel"
                        value={farmerPhone}
                        onChange={(e) => setFarmerPhone(e.target.value)}
                        placeholder={t('cart.farmerPhone')}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor={houseId} className="block text-[11px] font-bold text-slate-700 mb-1">
                      {t('checkout.houseLabel')}
                    </label>
                    <input
                      id={houseId}
                      type="text"
                      value={houseNo}
                      onChange={(e) => setHouseNo(e.target.value)}
                      placeholder={t('checkout.housePlaceholder')}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor={streetId} className="block text-[11px] font-bold text-slate-700 mb-1">
                      {t('checkout.streetLabel')}
                    </label>
                    <input
                      id={streetId}
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder={t('checkout.streetPlaceholder')}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label htmlFor={villageId} className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('cart.village')} *
                      </label>
                      <input
                        id={villageId}
                        type="text"
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        placeholder={t('cart.village')}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor={pinId} className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('checkout.pincodeLabel')}
                      </label>
                      <input
                        id={pinId}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder={t('checkout.pincodePlaceholder')}
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono-tech text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {['Nandaluru', 'Rajampet', 'Railway Kodur', 'Adapur'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setVillage(v)}
                        className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                          village.toLowerCase() === v.toLowerCase()
                            ? 'border-emerald-700 bg-emerald-100 text-emerald-950'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>

                  {!hasValidDeliveryDetails && (
                    <p className="text-[11px] font-medium text-amber-800">{t('checkout.addressMissing')}</p>
                  )}
                </div>
              </div>
            ) : (
              /* STEP 3: PAYMENT PAGE (UPI COMING SOON — SKIP FOR NOW) + FULL ORDER SUMMARY */
              <div className="space-y-4 animate-in slide-in-from-right-4 duration-200">
                <button
                  type="button"
                  onClick={() => setStep('address')}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B4332] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t('checkout.backToAddress')}</span>
                </button>

                {/* Delivery & Order Summary Card */}
                <div className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="inline-flex items-center gap-1.5 font-extrabold text-[#1B4332]">
                        <PackageCheck className="h-4 w-4 text-[#16A34A]" />
                        <span>{farmerName} (+91 {farmerPhone})</span>
                      </div>
                      <p className="text-slate-700 font-medium">
                        <span className="font-bold text-emerald-900">[{addressTag}]</span>{' '}
                        {[fullHouseAddress, village, pincode].filter(Boolean).join(', ')}
                      </p>
                      {mapPinUrl && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A34A]">
                          <MapPin className="h-3 w-3" />
                          {t('checkout.mapPinAttached')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-emerald-200 pt-2 space-y-1">
                    {items.map((l) => (
                      <div key={`${l.product.id}-${l.pack.sizeLabel}`} className="flex justify-between text-slate-700">
                        <span className="truncate pr-2">
                          {isTe ? l.product.nameTe : l.product.nameEn} ({l.pack.sizeLabel}) × {l.quantity}
                        </span>
                        <span className="font-mono-tech font-bold shrink-0">
                          ₹{l.pack.priceInr * l.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Page Card (Online UPI Coming Soon / Skip for Now) */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {t('checkout.paymentTitle')}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 opacity-75">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700">
                        <CreditCard className="h-4 w-4 text-slate-500" />
                        <span>{t('checkout.upiTitle')}</span>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                        Coming Soon
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{t('checkout.upiSoon')}</p>
                  </div>

                  <div className="rounded-2xl border-2 border-[#16A34A] bg-emerald-50/70 p-4 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B4332]">
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                        <span>{t('checkout.skipPayTitle')}</span>
                      </div>
                      <span className="rounded-full bg-[#16A34A] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        Selected
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-emerald-900/90 leading-relaxed">
                      {t('checkout.skipPayDesc')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Bottom Pricing & Primary CTA */}
          {!showOrdersTab && items.length > 0 && step !== 'confirmed' && (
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

              {step === 'cart' && fulfillment === 'pickup' && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handlePickupConfirm}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#C2410C]"
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>{t('checkout.confirmPickupWa')}</span>
                </a>
              )}

              {step === 'cart' && fulfillment === 'cod' && (
                <button
                  type="button"
                  onClick={() => setStep('address')}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#143527] cursor-pointer"
                >
                  <span>{t('checkout.proceedAddress')}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {step === 'address' && (
                <button
                  type="button"
                  disabled={!hasValidDeliveryDetails}
                  onClick={() => setStep('payment')}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#C2410C] disabled:opacity-50 cursor-pointer"
                >
                  <span>{t('checkout.continuePayment')}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {step === 'payment' && (
                <button
                  type="button"
                  onClick={handleConfirmSkippedPaymentOrder}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#15803D] active:scale-[0.99] cursor-pointer"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>{t('checkout.placeOrderBtn')}</span>
                </button>
              )}

              <p className="inline-flex w-full items-center justify-center gap-1.5 text-[10px] text-center text-slate-600 font-mono-tech">
                <IndianFlagSvg className="h-3 w-4" />
                <span>{formattedPhone} • {isTe ? SHOP_CONFIG.brandTe : SHOP_CONFIG.brandEn}</span>
              </p>
            </div>
          )}
        </div>
      </div>

      {mapPickerOpen && (
        <Suspense fallback={null}>
          <AddressMapPickerModal
            open={mapPickerOpen}
            onClose={() => setMapPickerOpen(false)}
            onConfirm={handleApplyMapAddress}
          />
        </Suspense>
      )}
    </>
  );
}
