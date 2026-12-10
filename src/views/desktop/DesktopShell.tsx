import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Lock,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { SHOP_CONFIG } from '../../config/shop';
import { CROP_PROFILES } from '../../data/crops';
import { type ProductCategory } from '../../data/products';
import { setAppLanguage } from '../../i18n';
import { useCart } from '../../context/CartContext';
import { useCustomer } from '../../context/CustomerContext';
import { useInventory } from '../../context/InventoryContext';
import { useVoiceSearch } from '../../hooks/useVoiceSearch';
import { DesktopScrollShowcase } from './DesktopScrollShowcase';
import { ProductCard } from '../../components/ProductCard';
import { ScrollProgressBar } from '../../components/ScrollProgressBar';
import { DosageCalculatorPanel } from '../../components/DosageCalculatorPanel';
import { ShopLocationMap } from '../../components/ShopLocationMap';
import { ReviewsSection } from '../../components/ReviewsSection';
import { WhatsAppAdvisoryCard } from '../../components/WhatsAppAdvisoryCard';
import { CropIcon } from '../../components/CropIcon';
import { CustomerAccountButton } from '../../components/CustomerAccountButton';
import { SprayWeatherCard } from '../../components/SprayWeatherCard';
import { TankMixChecker } from '../../components/TankMixChecker';
import { BatchVerifyCard } from '../../components/BatchVerifyCard';
import { IndiaPhoneLink } from '../../components/IndiaPhoneBadge';
import { hasProductSellablePack } from '../../utils/batchExpiry';

const InteractiveBottleStudio = lazy(() =>
  import('../../components/InteractiveBottleStudio').then((m) => ({
    default: m.InteractiveBottleStudio,
  }))
);

interface DesktopShellProps {
  reducedMotion: boolean;
}

export function DesktopShell({ reducedMotion }: DesktopShellProps) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { totalCount, subtotalInr, setIsCartOpen } = useCart();
  const { customerUser, lowDataMode, setCartLockPromptOpen } = useCustomer();
  const { activeProducts: products, isAdmin, isLoading: productsLoading, shopPhone, formattedPhone } = useInventory();
  const searchInputId = useId();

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

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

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
    <div className="min-h-screen bg-[#F6F8F4] text-slate-900">
      {/* Top BigHaat/KisanShop Style Trust Utility Strip */}
      <div className="bg-[#14532D] text-emerald-50 text-xs py-2 px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <span className="font-medium truncate">{t('topbar.trust')}</span>
          <IndiaPhoneLink
            phone10={shopPhone}
            formattedPhone={formattedPhone}
            variant="topbar"
          />
        </div>
      </div>

      {/* Main Sticky Agri-Store Header */}
      <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-white/85 backdrop-blur-xl shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#15803D] to-[#14532D] text-white shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900 leading-tight">
                {isTe ? SHOP_CONFIG.brandTe : SHOP_CONFIG.brandEn}
              </div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{isTe ? SHOP_CONFIG.taglineTe : SHOP_CONFIG.taglineEn}</span>
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-5 text-sm font-semibold text-slate-700">
            <button type="button" onClick={() => scrollTo('hero-telemetry')} className="hover:text-emerald-800 transition">
              {t('nav.home')}
            </button>
            <button type="button" onClick={() => scrollTo('catalog-section')} className="hover:text-emerald-800 transition">
              {t('nav.catalog')}
            </button>
            <button type="button" onClick={() => scrollTo('calculator-section')} className="hover:text-emerald-800 transition">
              {t('nav.calculator')}
            </button>
            <button type="button" onClick={() => scrollTo('map-section')} className="hover:text-emerald-800 transition">
              {t('nav.map')}
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {/* Language Toggle EN / TE */}
            <div className="flex items-center rounded-xl border border-emerald-700/25 bg-emerald-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAppLanguage('en')}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  !isTe ? 'bg-emerald-800 text-white shadow-xs' : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setAppLanguage('te')}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  isTe ? 'bg-emerald-800 text-white shadow-xs' : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                తెలుగు
              </button>
            </div>

            {/* Customer Account Pill */}
            <CustomerAccountButton />

            {/* Cart Trigger (hidden for Admin; gated behind Login for shoppers) */}
            {!isAdmin && (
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
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#C2410C] cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{t('nav.cart')}</span>
                {!customerUser ? (
                  <Lock className="h-3.5 w-3.5 text-amber-200" />
                ) : (
                  totalCount > 0 && (
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono-tech text-[11px] font-bold text-orange-800">
                      {totalCount} • ₹{subtotalInr}
                    </span>
                  )
                )}
              </button>
            )}
          </div>
        </div>
        <ScrollProgressBar />
      </header>

      {/* Daylight Storefront Hero */}
      <DesktopScrollShowcase
        onJumpCatalog={() => scrollTo('catalog-section')}
        onJumpCalc={() => scrollTo('calculator-section')}
        onJumpAdvisory={() => scrollTo('advisory-section')}
        reducedMotion={reducedMotion}
      />

      {/* Interactive 360° 3D Product Inspector (skipped in Low-Data Mode to save ~550 KB WebGL download) */}
      {!lowDataMode && (
        <Suspense
          fallback={
            <section className="mx-auto max-w-7xl px-6 py-4">
              <div className="agro-card-soft rounded-3xl p-6 min-h-[340px] flex items-center justify-center text-sm font-semibold text-emerald-800 animate-pulse">
                Loading 360° Bottle Inspector...
              </div>
            </section>
          }
        >
          <InteractiveBottleStudio
            reducedMotion={reducedMotion}
            onQuickCalculate={(id) => {
              setCalcProductId(id);
              scrollTo('calculator-section');
            }}
          />
        </Suspense>
      )}

      {/* Crop Selection Strip with Real Botanical Icons */}
      <section className="mx-auto max-w-7xl px-6 py-6">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{t('crops.title')}</h2>
            <p className="text-sm text-slate-600">{t('crops.subtitle')}</p>
          </div>
          {selectedCrop !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCrop('all')}
              className="text-xs font-bold text-emerald-800 hover:underline"
            >
              {t('crops.all')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {CROP_PROFILES.map((crop) => {
            const active = selectedCrop === crop.id;
            const sprayCount = products.filter(
              (p) => p.targetCrops.includes(crop.id) && hasProductSellablePack(p)
            ).length;
            return (
              <button
                key={crop.id}
                type="button"
                onClick={() => {
                  setSelectedCrop(active ? 'all' : crop.id);
                  scrollTo('catalog-section');
                }}
                className={`group flex flex-col justify-between text-left rounded-2xl border p-4 transition-all hover-lift ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 shadow-md ring-1 ring-emerald-700/20'
                    : 'agro-card hover:border-emerald-600/50'
                }`}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F7F2] border border-emerald-900/10 group-hover:scale-105 transition-transform">
                      <CropIcon cropId={crop.id} className="h-8 w-8" />
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-emerald-800 text-white'
                          : 'bg-emerald-50 border border-emerald-200/80 text-emerald-800'
                      }`}
                    >
                      {isTe ? `${sprayCount} మందులు` : `${sprayCount} Sprays`}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm leading-snug min-h-[2.4rem]">
                    {isTe ? crop.nameTe : crop.nameEn}
                  </div>
                </div>
                <div className="mt-1.5 text-[11px] text-slate-600 line-clamp-2">
                  {(isTe ? crop.keyPestsTe : crop.keyPestsEn).slice(0, 2).join(' • ')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Catalog Storefront Grid */}
      <section id="catalog-section" className="scroll-mt-28 mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{t('catalog.title')}</h2>
            <p className="text-sm text-slate-600">{t('catalog.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <label htmlFor={searchInputId} className="sr-only">
                {t('catalog.searchPlaceholder')}
              </label>
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id={searchInputId}
                name="productSearchDesktop"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={voice.listening ? t('voice.listening') : t('catalog.searchPlaceholder')}
                className="w-full sm:w-96 min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none shadow-xs"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-10 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {voice.isSupported && (
                <button
                  type="button"
                  onClick={voice.startListening}
                  title={t('voice.micTitle')}
                  aria-label={t('voice.micTitle')}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    voice.listening
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {voice.listening && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-rose-500/60 animate-ping"
                    />
                  )}
                  <Mic className="relative z-10 h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              {(['all', 'insecticide', 'fungicide', 'herbicide', 'bio'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCat(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    selectedCat === cat
                      ? 'bg-emerald-800 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {cat === 'all' ? t('catalog.allCategories') : t(`catalog.${cat}`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {productsLoading && products.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Loading products">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <div key={k} className="agro-card rounded-2xl p-5 space-y-3 animate-pulse">
                <div className="h-44 rounded-2xl bg-slate-200/80" />
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-200" />
                <div className="h-10 rounded-xl bg-slate-200" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="agro-card rounded-3xl p-10 text-center text-slate-600">
            {t('catalog.noResults')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickCalculate={(id) => {
                  setCalcProductId(id);
                  scrollTo('calculator-section');
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Calculator Section */}
      <section id="calculator-section" className="scroll-mt-28 mx-auto max-w-7xl px-6 py-8 space-y-6">
        <DosageCalculatorPanel
          selectedProductId={calcProductId}
          onSelectProductId={setCalcProductId}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SprayWeatherCard />
          <TankMixChecker />
        </div>
        <BatchVerifyCard />
      </section>

      {/* WhatsApp Crop Photo Advisory */}
      <section id="advisory-section" className="scroll-mt-28 mx-auto max-w-7xl px-6 py-6">
        <WhatsAppAdvisoryCard />
      </section>

      {/* Verified Farmer Reviews */}
      <ReviewsSection />

      {/* Shop Location & Delivery Map */}
      <section id="map-section" className="scroll-mt-28 mx-auto max-w-7xl px-6 py-8">
        <ShopLocationMap />
      </section>

      {/* Regulatory Compliance Footer */}
      <footer className="mt-10 bg-[#14532D] py-8 px-6 text-emerald-100">
        <div className="mx-auto max-w-7xl grid grid-cols-1 md:grid-cols-12 gap-6 text-xs">
          <div className="md:col-span-6 space-y-1.5">
            <div className="font-bold text-white text-base">
              {isTe ? SHOP_CONFIG.brandTe : SHOP_CONFIG.brandEn}
            </div>
            <p>{isTe ? SHOP_CONFIG.addressTe : SHOP_CONFIG.addressEn}</p>
            <p className="text-emerald-200">{isTe ? SHOP_CONFIG.hoursTe : SHOP_CONFIG.hoursEn}</p>
          </div>
          <div className="md:col-span-6 space-y-1.5 md:text-right">
            {!SHOP_CONFIG.compliance.apRetailLicense.toUpperCase().includes('PENDING') && (
              <div className="font-mono-tech font-semibold text-amber-300">
                {t('footer.licenseLabel')}: {SHOP_CONFIG.compliance.apRetailLicense}
              </div>
            )}
            <p className="text-emerald-100/90">
              {isTe ? SHOP_CONFIG.compliance.actReferenceTe : SHOP_CONFIG.compliance.actReferenceEn}
            </p>
            <div className="flex flex-wrap items-center md:justify-end gap-3 pt-1">
              <p className="font-semibold text-amber-200">{t('footer.verifiedNotice')}</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
