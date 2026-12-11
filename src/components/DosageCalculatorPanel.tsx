import { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, CheckCircle2, Plus, ShieldAlert, ShoppingBag, Volume2 } from 'lucide-react';
import { type AgroProduct } from '../data/products';
import { calculateSprayDosage } from '../utils/agroCalc';
import { useCart } from '../context/CartContext';
import { useCustomer } from '../context/CustomerContext';
import { useInventory } from '../context/InventoryContext';
import { SmartDropdown } from './SmartDropdown';
import { isPackInStock } from '../utils/batchExpiry';
import { speakCropText } from '../utils/speech';

interface DosageCalculatorPanelProps {
  selectedProductId?: string;
  onSelectProductId?: (id: string) => void;
  compact?: boolean;
}

export function DosageCalculatorPanel({
  selectedProductId,
  onSelectProductId,
  compact = false,
}: DosageCalculatorPanelProps) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { addItem, setIsCartOpen } = useCart();
  const { customerUser, setCartLockPromptOpen } = useCustomer();
  const { activeProducts: products, isAdmin } = useInventory();
  const selectId = useId();

  const [internalId, setInternalId] = useState(products[0]?.id || 'imi-178');
  const activeId = selectedProductId || internalId;
  const setActiveId = (id: string) => {
    setInternalId(id);
    onSelectProductId?.(id);
  };

  const product: AgroProduct | undefined =
    products.find((p) => p.id === activeId) || products[0];

  const [mode, setMode] = useState<'acres' | 'tanks'>('acres');
  const [value, setValue] = useState<number>(2);
  const [tankSize, setTankSize] = useState<number>(16);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [tankAnimFill, setTankAnimFill] = useState(0);

  const calc = useMemo(
    () => (product ? calculateSprayDosage(product, mode, value, tankSize) : null),
    [product, mode, value, tankSize]
  );

  // Target percentage visibly fills based on tank capacity & total chemical demand so every tap animates smoothly
  const targetTankFill = useMemo(() => {
    if (!calc || !product) return 30;
    const basePct =
      tankSize >= 200
        ? 92
        : tankSize >= 20
        ? 76
        : tankSize >= 16
        ? 64
        : 54;
    const doseBoost = Math.min(18, Math.round((value / (mode === 'acres' ? 5 : 20)) * 18));
    return Math.min(94, Math.max(36, Math.round(basePct * 0.8 + doseBoost)));
  }, [calc, product, tankSize, value, mode]);

  useEffect(() => {
    setTankAnimFill(14);
    const timer = window.setTimeout(() => setTankAnimFill(targetTankFill), 45);
    return () => window.clearTimeout(timer);
  }, [targetTankFill, activeId, mode, value, tankSize]);

  if (!product || !calc) return null;

  const recommendedInStock = calc.recommendedPackLines.every((line) => isPackInStock(line.pack));

  const handleAddRecommended = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!recommendedInStock) return;
    calc.recommendedPackLines.forEach((line, idx) => {
      addItem(product, line.pack, line.quantity, idx === 0 ? e.currentTarget : null);
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleSpeakDose = () => {
    const prodName = isTe ? product.nameTe : product.nameEn;
    const unitLabel = calc.unit === 'ml' ? (isTe ? 'మిల్లీలీటర్లు' : 'ml') : isTe ? 'గ్రాములు' : 'grams';
    const text = isTe
      ? `${prodName}. ఒక ${tankSize} లీటర్ల ట్యాంక్‌కు ${calc.dosePerTank} ${unitLabel} కలపండి. మొత్తం ${calc.tankCount} ట్యాంకులకు ${calc.totalChemical} ${unitLabel} అవసరం.`
      : `${prodName}. Mix ${calc.dosePerTank} ${unitLabel} per ${tankSize} liter tank. Total needed for ${calc.tankCount} tanks is ${calc.totalChemical} ${unitLabel}.`;
    speakCropText(text, isTe);
  };

  return (
    <div className="agro-card rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <Calculator className="h-4 w-4" />
            <span>{t('calculator.eyebrow')}</span>
          </div>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">
            {t('calculator.title')}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">{t('calculator.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={handleSpeakDose}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-700/25 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
        >
          <Volume2 className="h-4 w-4 text-emerald-700" />
          <span>{t('voice.readDose')}</span>
        </button>
      </div>

      <div className={compact ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'}>
        {/* Inputs */}
        <div className={`${compact ? '' : 'lg:col-span-6'} space-y-4`}>
          <div>
            <label
              htmlFor={selectId}
              className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5"
            >
              {t('calculator.selectProduct')}
            </label>
            <SmartDropdown
              id={selectId}
              value={product.id}
              onChange={setActiveId}
              modalTitle={t('calculator.selectProduct')}
              searchable
              options={products.map((p) => ({
                value: p.id,
                label: isTe ? p.nameTe : p.nameEn,
                subtitle: isTe ? p.activeIngredientTe : p.activeIngredientEn,
                badge: `${p.dosagePerLiter} ${p.dosageUnit}/L`,
              }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('acres');
                setValue(2);
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-bold transition ${
                mode === 'acres'
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {t('calculator.modeAcres')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('tanks');
                setValue(10);
              }}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-sm font-bold transition ${
                mode === 'tanks'
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {t('calculator.modeTanks')}
            </button>
          </div>

          {/* Stepper Value */}
          <div>
            <div className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              {mode === 'acres' ? t('calculator.acresLabel') : t('calculator.tanksLabel')}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease amount"
                onClick={() => setValue((v) => Math.max(mode === 'acres' ? 0.5 : 1, v - (mode === 'acres' ? 0.5 : 1)))}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-300 bg-slate-50 text-xl font-bold text-slate-900 hover:bg-slate-100 active:scale-95"
              >
                −
              </button>
              <div className="flex-1 rounded-xl border border-emerald-700/30 bg-emerald-50 py-2.5 text-center font-mono-tech text-lg font-bold text-emerald-950">
                {value} {mode === 'acres' ? (isTe ? 'ఎకరాలు' : 'Acres') : isTe ? 'ట్యాంకులు' : 'Tanks'}
              </div>
              <button
                type="button"
                aria-label="Increase amount"
                onClick={() => setValue((v) => v + (mode === 'acres' ? 0.5 : 1))}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-300 bg-slate-50 text-xl font-bold text-slate-900 hover:bg-slate-100 active:scale-95"
              >
                +
              </button>
            </div>
          </div>

          {/* Tank Size Pills */}
          <div>
            <div className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              {t('calculator.tankSizeLabel')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { size: 15, label: t('calculator.tank15') },
                { size: 16, label: t('calculator.tank16') },
                { size: 20, label: t('calculator.tank20') },
                { size: 200, label: t('calculator.tank200') },
              ].map((opt) => (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => setTankSize(opt.size)}
                  className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                    tankSize === opt.size
                      ? 'border-emerald-700 bg-emerald-100 text-emerald-950'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Calculation Results */}
        <div className={`${compact ? '' : 'lg:col-span-6'} flex flex-col justify-between gap-4 rounded-2xl border border-emerald-900/10 bg-[#F4F8F4] p-4`}>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-900/10 bg-white p-3.5 shadow-xs flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {t('calculator.resultPerTank')}
                </div>
                <div className="mt-1 font-mono-tech text-2xl font-bold text-emerald-800">
                  {calc.dosePerTank} {calc.unit}
                </div>
                <div className="text-[11px] font-medium text-slate-600">
                  {t('calculator.perTankSub', { size: tankSize })}
                </div>
              </div>
              {/* Smooth CSS sprayer tank + nozzle mist proportional to dose per tank */}
              <div className="flex flex-col items-center gap-0.5 shrink-0" aria-hidden="true">
                <svg viewBox="0 0 24 10" className="h-2.5 w-6 text-emerald-500 animate-pulse">
                  <circle cx="12" cy="1.5" r="1.4" fill="currentColor" />
                  <path
                    d="M12 2.5 L6 8.5 M12 2.5 L12 9 M12 2.5 L18 8.5"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeDasharray="1.5 1.5"
                    fill="none"
                  />
                </svg>
                <div className="relative h-14 w-8 overflow-hidden rounded-lg border-2 border-emerald-700/40 bg-emerald-50 shadow-inner">
                  <div
                    className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-emerald-700 via-emerald-500 to-teal-300 transition-[height] duration-700 ease-out"
                    style={{ height: `${tankAnimFill}%` }}
                  >
                    <div className="h-1.5 w-full bg-white/60 animate-pulse" />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-900/10 bg-white p-3.5 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t('calculator.resultTotalChem')}
              </div>
              <div className="mt-1 font-mono-tech text-2xl font-bold text-emerald-800">
                {calc.totalChemical} {calc.unit}
              </div>
              <div className="text-[11px] font-medium text-slate-600">
                {t('calculator.tanksTotalSub', { count: calc.tankCount, water: calc.totalWaterLiters })}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>{t('calculator.resultPacks')}</span>
              <span className="font-mono-tech text-sm font-bold text-orange-700">₹{calc.estimatedCostInr}</span>
            </div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {calc.recommendedPackLines
                .map((l) => `${l.quantity} × ${l.pack.sizeLabel}`)
                .join(' + ')}{' '}
              ({isTe ? product.nameTe : product.nameEn})
            </div>

            {!isAdmin && (
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={!recommendedInStock}
                  onClick={handleAddRecommended}
                  className={`flex-1 min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold shadow-sm transition ${
                    !recommendedInStock
                      ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                      : 'bg-[#EA580C] text-white hover:bg-[#C2410C] active:scale-[0.98]'
                  }`}
                >
                  {!recommendedInStock ? (
                    <span>{t('catalog.outOfStock')}</span>
                  ) : addedFeedback ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{isTe ? 'జోడించబడింది!' : 'Added to Cart!'}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 shrink-0" />
                      <span>{isTe ? 'ప్యాక్ కార్ట్‌లో వేయండి' : 'Add Pack to Cart'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!customerUser) {
                      setCartLockPromptOpen(true);
                    } else {
                      setIsCartOpen(true);
                    }
                  }}
                  className="min-h-[46px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4 text-emerald-700" />
                  <span>{t('nav.cart')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-medium text-amber-950">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{t('calculator.safetyReminder')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
