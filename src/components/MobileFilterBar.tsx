import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bug,
  Check,
  ChevronDown,
  FlaskConical,
  Layers,
  Scissors,
  ShieldCheck,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import { CROP_PROFILES } from '../data/crops';
import type { AgroProduct, ProductCategory } from '../data/products';
import { CropIcon } from './CropIcon';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { hasProductSellablePack } from '../utils/batchExpiry';

interface MobileFilterBarProps {
  selectedCrop: string;
  onSelectCrop: (cropId: string) => void;
  selectedCat: 'all' | ProductCategory;
  onSelectCat: (cat: 'all' | ProductCategory) => void;
  products: AgroProduct[];
  filteredCount: number;
  hasSearchQuery: boolean;
  onResetAll: () => void;
}

type SheetKind = 'crop' | 'category' | null;

const CATEGORY_META: {
  id: 'all' | ProductCategory;
  icon: typeof Layers;
  tintClass: string;
}[] = [
    { id: 'all', icon: Layers, tintClass: 'bg-emerald-100 text-emerald-800' },
    { id: 'insecticide', icon: Bug, tintClass: 'bg-amber-100 text-amber-800' },
    { id: 'fungicide', icon: ShieldCheck, tintClass: 'bg-sky-100 text-sky-800' },
    { id: 'herbicide', icon: Scissors, tintClass: 'bg-rose-100 text-rose-800' },
    { id: 'bio', icon: Sparkles, tintClass: 'bg-lime-100 text-lime-800' },
  ];

export function MobileFilterBar({
  selectedCrop,
  onSelectCrop,
  selectedCat,
  onSelectCat,
  products,
  filteredCount,
  hasSearchQuery,
  onResetAll,
}: MobileFilterBarProps) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const [openSheet, setOpenSheet] = useState<SheetKind>(null);
  useLockBodyScroll(Boolean(openSheet));

  const activeCropObj = CROP_PROFILES.find((c) => c.id === selectedCrop);
  const activeCropLabel = activeCropObj
    ? isTe
      ? activeCropObj.nameTe
      : activeCropObj.nameEn
    : t('crops.all');

  const activeCatLabel =
    selectedCat === 'all' ? t('catalog.allCategories') : t(`catalog.${selectedCat}`);

  const hasActiveFilter = selectedCrop !== 'all' || selectedCat !== 'all' || hasSearchQuery;

  const sellableProducts = products.filter((p) => hasProductSellablePack(p));

  const countForCrop = (cropId: string) =>
    cropId === 'all'
      ? sellableProducts.length
      : sellableProducts.filter((p) => p.targetCrops.includes(cropId)).length;

  const countForCat = (cat: 'all' | ProductCategory) =>
    cat === 'all' ? sellableProducts.length : sellableProducts.filter((p) => p.category === cat).length;

  return (
    <>
      {/* Sleek 2-Button Interactive Trigger Bar (Never overflows container width) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpenSheet('crop')}
          className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left shadow-2xs transition active:scale-[0.98] ${selectedCrop !== 'all'
              ? 'border-emerald-700 bg-emerald-800 text-white'
              : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-600/40'
            }`}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${selectedCrop !== 'all' ? 'bg-white/95' : 'bg-[#EEF6EF]'
              }`}
          >
            {selectedCrop !== 'all' ? (
              <CropIcon cropId={selectedCrop} className="h-5 w-5" />
            ) : (
              <Sprout className="h-4 w-4 text-emerald-700" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`block text-[9px] font-extrabold uppercase tracking-wider ${selectedCrop !== 'all' ? 'text-emerald-200' : 'text-slate-400'
                }`}
            >
              {isTe ? 'పంట' : 'Crop'}
            </span>
            <span className="block truncate text-xs font-bold leading-tight">
              {activeCropLabel}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${openSheet === 'crop' ? 'rotate-180' : ''
              } ${selectedCrop !== 'all' ? 'text-emerald-200' : 'text-slate-400'}`}
          />
        </button>

        <button
          type="button"
          onClick={() => setOpenSheet('category')}
          className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left shadow-2xs transition active:scale-[0.98] ${selectedCat !== 'all'
              ? 'border-orange-600 bg-orange-50 text-orange-950'
              : 'border-slate-200 bg-white text-slate-900 hover:border-orange-500/40'
            }`}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${selectedCat !== 'all' ? 'bg-orange-600 text-white' : 'bg-orange-50 text-orange-700'
              }`}
          >
            <FlaskConical className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`block text-[9px] font-extrabold uppercase tracking-wider ${selectedCat !== 'all' ? 'text-orange-700' : 'text-slate-400'
                }`}
            >
              {isTe ? 'రకం' : 'Category'}
            </span>
            <span className="block truncate text-xs font-bold leading-tight">
              {activeCatLabel}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 transition-transform ${openSheet === 'category' ? 'rotate-180' : ''
              } ${selectedCat !== 'all' ? 'text-orange-700' : 'text-slate-400'}`}
          />
        </button>
      </div>

      {/* Product Count + Reset Chip */}
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 px-0.5">
        <span>
          {isTe
            ? `${filteredCount} మందులు చూపిస్తున్నాము`
            : `Showing ${filteredCount} product${filteredCount === 1 ? '' : 's'}`}
        </span>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 active:scale-95"
          >
            <X className="h-3 w-3" />
            <span>{isTe ? 'ఫిల్టర్ క్లియర్' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* Attractive Contained Mobile Bottom-Sheet Filter Drawer */}
      {openSheet && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-[1050] flex items-end justify-center bg-slate-950/50 backdrop-blur-xs overscroll-contain"
          onClick={() => setOpenSheet(null)}
        >
          <div
            role="dialog"
            data-lenis-prevent
            className="animate-sheet-up w-full max-w-lg rounded-t-3xl border-t border-emerald-900/10 bg-white shadow-2xl overflow-hidden overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2.5 pb-1 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-slate-300" />
            </div>

            {/* Header + Tab Switcher */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setOpenSheet('crop')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${openSheet === 'crop'
                      ? 'bg-emerald-800 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {isTe ? 'పంట వారీగా' : 'By Crop'}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenSheet('category')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${openSheet === 'category'
                      ? 'bg-[#EA580C] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {isTe ? 'మందు రకం' : 'By Category'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOpenSheet(null)}
                aria-label="Close filter sheet"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Options List (handles 20+ future crops/categories cleanly) */}
            <div
              data-lenis-prevent
              className="max-h-[55vh] overflow-y-auto overscroll-contain p-4 space-y-2 safe-pb"
            >
              {openSheet === 'crop' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCrop('all');
                      setOpenSheet(null);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${selectedCrop === 'all'
                        ? 'border-emerald-700 bg-emerald-50/90'
                        : 'border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                        <Sprout className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {t('crops.all')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isTe ? 'అన్ని పంటల మందులు చూడండి' : 'Browse full store catalog'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {countForCrop('all')}
                      </span>
                      {selectedCrop === 'all' && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </button>

                  {CROP_PROFILES.map((crop) => {
                    const active = selectedCrop === crop.id;
                    return (
                      <button
                        key={crop.id}
                        type="button"
                        onClick={() => {
                          onSelectCrop(crop.id);
                          setOpenSheet(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${active
                            ? 'border-emerald-700 bg-emerald-50/90'
                            : 'border-slate-200 bg-white hover:border-emerald-300'
                          }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-900/10 bg-[#F2F7F2]">
                            <CropIcon cropId={crop.id} className="h-7 w-7" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {isTe ? crop.nameTe : crop.nameEn}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {(isTe ? crop.keyPestsTe : crop.keyPestsEn).slice(0, 2).join(' • ')}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                            {countForCrop(crop.id)}
                          </span>
                          {active && (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-white">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </>
              ) : (
                CATEGORY_META.map((cat) => {
                  const Icon = cat.icon;
                  const active = selectedCat === cat.id;
                  const label =
                    cat.id === 'all' ? t('catalog.allCategories') : t(`catalog.${cat.id}`);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCat(cat.id);
                        setOpenSheet(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${active
                          ? 'border-orange-600 bg-orange-50/90'
                          : 'border-slate-200 bg-white hover:border-orange-300'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cat.tintClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-bold text-slate-900 truncate">{label}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          {countForCat(cat.id)}
                        </span>
                        {active && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EA580C] text-white">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
