import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, Check, Move3d, Plus, RotateCw } from 'lucide-react';
import { FloatingBottle3D, type Bottle3DTheme } from './FloatingBottle3D';
import { useInventory } from '../context/InventoryContext';
import { useCart } from '../context/CartContext';
import { isPackInStock } from '../utils/batchExpiry';

const BOTTLE_THEMES: Record<string, Bottle3DTheme> = {
  'imi-178': {
    id: 'imi-178',
    brandTitle: 'IMIDASHIELD 17.8%',
    subLabel: 'Imidacloprid • Systemic',
    packText: '250 ml',
    bodyColor: '#F8FAFC',
    labelBg: '#14532D',
    accentColor: '#F59E0B',
    capColor: '#EA580C',
  },
  'azoxy-tebu': {
    id: 'azoxy-tebu',
    brandTitle: 'BLIGHTGUARD DUO',
    subLabel: 'Azoxystrobin + Tebuconazole',
    packText: '250 ml',
    bodyColor: '#E2E8F0',
    labelBg: '#0F766E',
    accentColor: '#0284C7',
    capColor: '#0E7490',
  },
  'chloran-185': {
    id: 'chloran-185',
    brandTitle: 'CHLORANTRANILIPROLE',
    subLabel: 'Chlorantraniliprole 18.5% w/w SC',
    packText: '150 ml',
    bodyColor: '#F0FDF4',
    labelBg: '#166534',
    accentColor: '#22C55E',
    capColor: '#15803D',
  },
  'neem-bio-1500': {
    id: 'neem-bio-1500',
    brandTitle: 'NEEMVEDA 1500',
    subLabel: 'Azadirachtin Botanical',
    packText: '500 ml',
    bodyColor: '#78350F',
    labelBg: '#14532D',
    accentColor: '#10B981',
    capColor: '#166534',
  },
};

export function InteractiveBottleStudio({
  onQuickCalculate,
  reducedMotion = false,
}: {
  onQuickCalculate: (id: string) => void;
  reducedMotion?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { activeProducts: products } = useInventory();
  const { addItem } = useCart();

  const featuredIds = ['imi-178', 'azoxy-tebu', 'chloran-185', 'neem-bio-1500'];
  const featuredProducts = featuredIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const [activeId, setActiveId] = useState(featuredProducts[0]?.id || 'imi-178');
  const [justAdded, setJustAdded] = useState(false);

  const activeProduct = featuredProducts.find((p) => p.id === activeId) || featuredProducts[0];
  const theme = BOTTLE_THEMES[activeId] || BOTTLE_THEMES['imi-178'];
  if (!activeProduct) return null;

  const primaryPack = activeProduct.packs.find((p) => isPackInStock(p)) || activeProduct.packs[0];
  const primaryInStock = Boolean(primaryPack && isPackInStock(primaryPack));

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!primaryInStock || !primaryPack) return;
    addItem(activeProduct, primaryPack, 1, e.currentTarget);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <section className="mx-auto max-w-7xl px-6 py-4">
      <div className="agro-card-soft agro-card-holo rounded-3xl p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Interactive 360° 3D Agri-Scanner HUD Stage */}
          <div className="lg:col-span-5 relative overflow-hidden flex flex-col items-center justify-center rounded-2xl border border-emerald-900/15 hud-grid-bg bg-gradient-to-b from-[#ECFDF5] via-[#F7FEE7] to-[#E6F2E8] p-4 min-h-[340px]">
            {/* Scanner corner brackets */}
            <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 rounded-tl-md border-t-2 border-l-2 border-emerald-600/45" />
            <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 h-4 w-4 rounded-tr-md border-t-2 border-r-2 border-emerald-600/45" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-emerald-600/45" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-emerald-600/45" />

            {/* Slow ambient orbital reticle behind 3D bottle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="h-56 w-56 rounded-full border border-dashed border-emerald-600/20 animate-orbit-slow" />
            </div>

            <div className="relative z-10 self-start inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-emerald-900/15 px-3 py-1 text-[11px] font-bold text-emerald-900 shadow-2xs backdrop-blur-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
              <Move3d className="h-3.5 w-3.5 text-emerald-700" />
              <span>{t('studio3d.dragHint')}</span>
            </div>

            <FloatingBottle3D
              theme={theme}
              reducedMotion={reducedMotion}
              className="relative z-10 h-[290px] w-full max-w-[340px]"
            />

            <div className="relative z-10 mt-1 flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-900/10">
              <RotateCw className="h-3 w-3 text-emerald-700" />
              <span>{t('studio3d.spinSub')}</span>
            </div>
          </div>

          {/* Right: Interactive Bottle Selector & Instant Specs */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {t('studio3d.eyebrow')}
              </div>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
                {t('studio3d.title')}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{t('studio3d.subtitle')}</p>
            </div>

            {/* Interactive Formulation Pills */}
            <div className="flex flex-wrap gap-2">
              {featuredProducts.map((prod) => {
                const isSelected = prod.id === activeProduct.id;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => setActiveId(prod.id)}
                    className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      isSelected
                        ? 'border-emerald-800 bg-emerald-800 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-600'
                    }`}
                  >
                    {isTe ? prod.nameTe : prod.nameEn}
                  </button>
                );
              })}
            </div>

            {/* Live Selected Formulation Details */}
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-lg font-bold text-slate-900">
                    {isTe ? activeProduct.nameTe : activeProduct.nameEn}
                  </div>
                  <div className="text-xs font-semibold text-emerald-800">
                    {isTe ? activeProduct.activeIngredientTe : activeProduct.activeIngredientEn}
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono-tech text-xl font-bold text-slate-900">
                    ₹{primaryPack.priceInr}
                  </span>
                  <span className="ml-1.5 text-xs text-slate-500">({primaryPack.sizeLabel})</span>
                </div>
              </div>

              <div className="text-xs text-slate-600">
                <span className="font-bold text-slate-800">{t('catalog.dosage')}: </span>
                {isTe ? activeProduct.dosagePerAcreTe : activeProduct.dosagePerAcreEn}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={!primaryInStock}
                  onClick={handleAdd}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-sm transition ${
                    !primaryInStock
                      ? 'cursor-not-allowed bg-slate-300 text-slate-600'
                      : justAdded
                      ? 'bg-emerald-700'
                      : 'bg-[#EA580C] hover:bg-[#C2410C]'
                  }`}
                >
                  {!primaryInStock ? (
                    <span>{t('catalog.outOfStock')}</span>
                  ) : justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>{isTe ? 'జోడించబడింది!' : 'Added!'}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>
                        {t('catalog.addToCart')} ({primaryPack.sizeLabel})
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onQuickCalculate(activeProduct.id)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  <Calculator className="h-4 w-4" />
                  <span>{t('catalog.calcDose')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
