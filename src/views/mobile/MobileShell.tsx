import { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Calculator,
  Camera,
  CheckCircle2,
  FlaskConical,
  Home,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { SHOP_CONFIG } from '../../config/shop';
import { CROP_PROFILES } from '../../data/crops';
import { ScrollProgressBar } from '../../components/ScrollProgressBar';
import { type ProductCategory } from '../../data/products';
import { setAppLanguage } from '../../i18n';
import { useCart } from '../../context/CartContext';
import { useCustomer } from '../../context/CustomerContext';
import { useInventory } from '../../context/InventoryContext';
import { useVoiceSearch } from '../../hooks/useVoiceSearch';
import { ProductCard } from '../../components/ProductCard';
import { DosageCalculatorPanel } from '../../components/DosageCalculatorPanel';
import { ShopLocationMap } from '../../components/ShopLocationMap';
import { ReviewsSection } from '../../components/ReviewsSection';
import { WhatsAppAdvisoryCard } from '../../components/WhatsAppAdvisoryCard';
import { CustomerAccountButton } from '../../components/CustomerAccountButton';
import { CropIcon } from '../../components/CropIcon';
import { SprayWeatherCard } from '../../components/SprayWeatherCard';
import { TankMixChecker } from '../../components/TankMixChecker';
import { BatchVerifyCard } from '../../components/BatchVerifyCard';
import { MobileFilterBar } from '../../components/MobileFilterBar';
import { IMAGE_BLUR_PLACEHOLDERS } from '../../data/imagePlaceholders';
import { hasProductSellablePack } from '../../utils/batchExpiry';

type MobileTab = 'home' | 'catalog' | 'calc' | 'map' | 'advisory';

interface MobileShellProps {
  reducedMotion: boolean;
}

export function MobileShell({ reducedMotion }: MobileShellProps) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { totalCount, subtotalInr, setIsCartOpen } = useCart();
  const { customerUser, setCartLockPromptOpen } = useCustomer();
  const { activeProducts: products, isAdmin, setIsAdminOpen, isLoading: productsLoading, shopPhone, whatsappDigits } = useInventory();
  const mobileSearchId = useId();

  const [tab, setTab] = useState<MobileTab>('home');
  const [selectedCrop, setSelectedCrop] = useState<string>(() => {
    try {
      return localStorage.getItem('annapurna_last_crop_v1') || 'all';
    } catch {
      return 'all';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('annapurna_last_crop_v1', selectedCrop);
    } catch {
      // Ignore storage quota issues
    }
  }, [selectedCrop]);
  const [selectedCat, setSelectedCat] = useState<'all' | ProductCategory>('all');
  const [query, setQuery] = useState('');
  const [calcProductId, setCalcProductId] = useState(products[0]?.id || 'imi-178');
  const voice = useVoiceSearch(isTe ? 'te' : 'en', (spoken) => setQuery(spoken));

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCrop !== 'all' && !p.targetCrops.includes(selectedCrop)) return false;
      if (selectedCat !== 'all' && p.category !== selectedCat) return false;
      if (!q) return true;
      const haystack = [
        p.nameEn,
        p.nameTe,
        p.activeIngredientEn,
        p.activeIngredientTe,
        ...p.targetPestsEn,
        ...p.targetPestsTe,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [products, selectedCrop, selectedCat, query]);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F6F8F4] text-slate-900 pb-36">
      {/* Compact Forest-Green Trust Banner */}
      <div className="bg-[#14532D] px-3.5 py-1.5 text-[11px] font-semibold text-emerald-50 text-center truncate">
        {isTe ? 'అధీకృత డిస్ట్రిబ్యూటర్లు • ప్రతి బిల్లుపై బ్యాచ్ నంబర్' : 'Authorised Distributors • Batch on Every Bill'}
      </div>

      {/* Compact Thumb-Friendly Mobile Header */}
      <header className="sticky top-0 z-40 w-full border-b border-emerald-950/10 bg-white/85 backdrop-blur-xl px-3 py-2.5 shadow-xs">
        <div className="flex w-full items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803D] to-[#14532D] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] sm:text-sm font-bold text-slate-900">
                {isTe ? SHOP_CONFIG.brandTe : SHOP_CONFIG.brandEn}
              </div>
              <div className="truncate text-[10px] font-semibold text-emerald-800">
                {isTe ? 'ఆధునిక పంట రక్షణ • ఆంధ్రప్రదేశ్' : 'Crop Protection • Andhra Pradesh'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setAppLanguage(isTe ? 'en' : 'te')}
              className="min-h-[38px] rounded-xl border border-emerald-700 bg-emerald-800 px-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {isTe ? 'EN' : 'తెలుగు'}
            </button>

            <CustomerAccountButton compact />

            {!isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (!customerUser) {
                    setCartLockPromptOpen(true);
                  } else {
                    setIsCartOpen(true);
                  }
                }}
                aria-label={t('nav.cart')}
                className="relative flex min-h-[38px] items-center gap-1 rounded-xl bg-[#EA580C] px-2.5 text-xs font-bold text-white shadow-xs cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                {!customerUser ? (
                  <Lock className="h-3 w-3 text-amber-200" />
                ) : (
                  totalCount > 0 && (
                    <span className="font-mono-tech text-[11px]">{totalCount}</span>
                  )
                )}
              </button>
            )}
          </div>
        </div>
        <ScrollProgressBar />
      </header>

      {/* Main Mobile Tab Viewport */}
      <main className="mx-auto w-full max-w-lg min-w-0 overflow-x-hidden px-3.5 pt-4 space-y-4">
        {tab === 'home' && (
          <>
            {/* Visual-First Animated Farm & Product Hero (0ms blur-up backdrop while WebP loads) */}
            <section className="agro-card w-full min-w-0 overflow-hidden rounded-3xl">
              <div
                className="relative h-48 w-full overflow-hidden bg-[#E4EDE4] bg-cover bg-right"
                style={{
                  backgroundImage: `url("${IMAGE_BLUR_PLACEHOLDERS['/images/hero-agro-banner.jpg']}")`,
                }}
              >
                <img
                  src="/images/hero-agro-banner.webp"
                  alt="Annapurna Agro Shield Nandaluru mango orchard and bottles"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className={`h-full w-full object-cover object-right ${
                    reducedMotion ? '' : 'animate-ken-burns'
                  }`}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(20, 83, 45, 0.08) 0%, rgba(20, 83, 45, 0.45) 100%)',
                  }}
                />
                <div className="absolute top-3 left-3 inline-flex max-w-[90%] items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-emerald-900 shadow-xs">
                  <BadgeCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">{t('hero.badge')}</span>
                </div>
              </div>

              <div className="p-4 space-y-3 bg-gradient-to-b from-white to-[#F4F8F4]">
                <h1 className="text-[21px] font-bold text-slate-900 leading-snug break-words">
                  {t('hero.title')}
                </h1>

                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-emerald-950">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-emerald-900/10">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    {t('hero.trust1')}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-emerald-900/10">
                    <Truck className="h-3.5 w-3.5 text-orange-600" />
                    {t('hero.trust2')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 w-full">
                  <button
                    type="button"
                    onClick={() => setTab('catalog')}
                    className="min-h-[48px] min-w-0 rounded-xl bg-[#EA580C] px-2.5 py-2 text-xs font-bold text-white leading-tight shadow-sm"
                  >
                    {t('hero.ctaExplore')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('advisory')}
                    className="min-h-[48px] min-w-0 rounded-xl border border-emerald-800 bg-emerald-800 px-2.5 py-2 text-xs font-bold text-white leading-tight shadow-sm"
                  >
                    {t('nav.advisory')}
                  </button>
                </div>
              </div>
            </section>

            {/* Horizontal Swipeable Crop Selector */}
            <section className="w-full min-w-0 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{t('crops.title')}</h2>
                <span className="text-[11px] font-semibold text-emerald-800">{isTe ? 'స్వైప్ చేయండి →' : 'Swipe →'}</span>
              </div>
              <div className="flex w-full max-w-full gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {CROP_PROFILES.map((crop) => {
                  const sprayCount = products.filter(
                    (p) => p.targetCrops.includes(crop.id) && hasProductSellablePack(p)
                  ).length;
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      onClick={() => {
                        setSelectedCrop(crop.id);
                        setTab('catalog');
                      }}
                      className="w-[158px] shrink-0 flex flex-col justify-between text-left agro-card rounded-2xl p-3 active:scale-95 transition"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F7F2] border border-emerald-900/10">
                            <CropIcon cropId={crop.id} className="h-7 w-7" />
                          </div>
                          <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            {isTe ? `${sprayCount} మందులు` : `${sprayCount} Sprays`}
                          </span>
                        </div>
                        <div className="text-[13px] font-bold text-slate-900 leading-tight line-clamp-2 min-h-[2rem]">
                          {isTe ? crop.nameTe : crop.nameEn}
                        </div>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600 line-clamp-1">
                        {(isTe ? crop.keyPestsTe : crop.keyPestsEn)[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Live Nandaluru Spray Weather right on Mobile Home */}
            <SprayWeatherCard />
          </>
        )}

        {tab === 'catalog' && (
          <section className="space-y-4">
            <div className="relative">
              <label htmlFor={mobileSearchId} className="sr-only">
                {t('catalog.searchPlaceholder')}
              </label>
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id={mobileSearchId}
                name="productSearchMobile"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  voice.listening ? t('voice.listening') : t('catalog.searchPlaceholder')
                }
                className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none shadow-xs"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-11 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={voice.startListening}
                  title={t('voice.micTitle')}
                  aria-label={t('voice.micTitle')}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-xl transition ${
                    voice.listening
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {voice.listening && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-rose-500/60 animate-ping"
                    />
                  )}
                  <Mic className="relative z-10 h-4 w-4" />
                </button>
              )}
            </div>

            <MobileFilterBar
              selectedCrop={selectedCrop}
              onSelectCrop={setSelectedCrop}
              selectedCat={selectedCat}
              onSelectCat={setSelectedCat}
              products={products}
              filteredCount={filteredProducts.length}
              hasSearchQuery={query.trim() !== ''}
              onResetAll={() => {
                setSelectedCrop('all');
                setSelectedCat('all');
                setQuery('');
              }}
            />

            <div className="space-y-4">
              {productsLoading && products.length === 0 ? (
                [0, 1, 2].map((k) => (
                  <div key={k} className="agro-card rounded-2xl p-4 space-y-3 animate-pulse">
                    <div className="h-40 rounded-2xl bg-slate-200/80" />
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-9 rounded-xl bg-slate-200" />
                  </div>
                ))
              ) : filteredProducts.length === 0 ? (
                <div className="agro-card rounded-2xl p-6 text-center text-sm text-slate-600">
                  {t('catalog.noResults')}
                </div>
              ) : (
                filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    mobileLayout
                    onQuickCalculate={(id) => {
                      setCalcProductId(id);
                      setTab('calc');
                    }}
                  />
                ))
              )}
            </div>
          </section>
        )}

        {tab === 'calc' && (
          <div className="space-y-4">
            <DosageCalculatorPanel
              selectedProductId={calcProductId}
              onSelectProductId={setCalcProductId}
              compact
            />
            <SprayWeatherCard />
            <TankMixChecker />
            <BatchVerifyCard />
          </div>
        )}

        {tab === 'map' && <ShopLocationMap compact />}

        {tab === 'advisory' && (
          <div className="space-y-4">
            <WhatsAppAdvisoryCard />
            <ReviewsSection compact />
            <div className="agro-card rounded-2xl p-4 text-xs text-slate-600 space-y-2">
              {!SHOP_CONFIG.compliance.apRetailLicense.toUpperCase().includes('PENDING') && (
                <div className="font-mono-tech font-bold text-emerald-800">
                  {t('footer.licenseLabel')}: {SHOP_CONFIG.compliance.apRetailLicense}
                </div>
              )}
              <p>{isTe ? SHOP_CONFIG.compliance.actReferenceTe : SHOP_CONFIG.compliance.actReferenceEn}</p>
              <p className="font-semibold text-amber-800">{t('footer.verifiedNotice')}</p>
            </div>
          </div>
        )}
      </main>

      {/* Sticky 48px Mobile Quick Action Bar (Call / WhatsApp / Cart) */}
      <div className="fixed bottom-[62px] left-2 right-2 z-40 mx-auto max-w-lg">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-emerald-950/15 bg-white/95 p-1.5 backdrop-blur-md shadow-[0_8px_24px_rgba(20,83,45,0.16)]">
          <a
            href={`tel:+91${shopPhone}`}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-50 text-xs font-extrabold text-[#14532D] active:scale-[0.98]"
          >
            <Phone className="h-4 w-4 text-emerald-700" />
            <span>{isTe ? 'కాల్' : 'Call'}</span>
          </a>
          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] text-xs font-extrabold text-white active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp</span>
          </a>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-2 text-xs font-extrabold text-amber-300 active:scale-[0.98] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Admin</span>
            </button>
          ) : (
            <button
              type="button"
              data-cart-target="true"
              onClick={() => {
                if (!customerUser) {
                  setCartLockPromptOpen(true);
                } else {
                  setIsCartOpen(true);
                }
              }}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-2 text-xs font-extrabold text-white active:scale-[0.98] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              {!customerUser ? (
                <>
                  <span>{t('nav.cart')}</span>
                  <Lock className="h-3 w-3 text-amber-200" />
                </>
              ) : totalCount > 0 ? (
                <span className="truncate font-mono-tech">
                  {totalCount} • ₹{subtotalInr}
                </span>
              ) : (
                <span>{t('nav.cart')}</span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Thumb-Zone Bottom Dock (>=48px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-emerald-950/10 bg-white/90 backdrop-blur-xl safe-pb shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
          {[
            { id: 'home' as const, icon: Home, label: t('nav.home') },
            { id: 'catalog' as const, icon: FlaskConical, label: t('nav.catalog') },
            { id: 'calc' as const, icon: Calculator, label: t('nav.calculator') },
            { id: 'map' as const, icon: MapPin, label: t('nav.map') },
            { id: 'advisory' as const, icon: Camera, label: t('nav.advisory') },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                className={`relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-bold transition-all duration-200 ${
                  active ? 'text-[#15803D] bg-emerald-50/75' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-[2.5px] w-7 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_8px_rgba(16,185,129,0.55)] transition-all duration-200 ${
                    active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                  }`}
                />
                <Icon className={`h-5 w-5 transition-transform duration-200 ${active ? 'scale-110 -translate-y-0.5' : ''}`} />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
