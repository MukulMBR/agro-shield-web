import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, Check, Plus, ShieldCheck, Volume2 } from 'lucide-react';
import { PRODUCT_IMAGES, type AgroProduct } from '../data/products';
import { ToxicityBadge } from './ToxicityBadge';
import { ProductBottleSvg } from './ProductBottleSvg';
import { useCart } from '../context/CartContext';
import { useInventory } from '../context/InventoryContext';
import { IMAGE_BLUR_PLACEHOLDERS, toWebpUrl } from '../data/imagePlaceholders';
import { formatExpiryDate, getSellFirstBatch, hasVerifiedCibrcRegistration, isPackInStock } from '../utils/batchExpiry';
import { speakCropText } from '../utils/speech';

interface ProductCardProps {
  product: AgroProduct;
  onQuickCalculate: (productId: string) => void;
  mobileLayout?: boolean;
}

export function ProductCard({
  product,
  onQuickCalculate,
  mobileLayout = false,
}: ProductCardProps) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { addItem } = useCart();
  const { isAdmin, setIsAdminOpen } = useInventory();

  const [packIdx, setPackIdx] = useState(() => {
    const firstAvailable = product.packs.findIndex((p) => isPackInStock(p));
    return firstAvailable >= 0 ? firstAvailable : 0;
  });
  const [justAdded, setJustAdded] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [shaking, setShaking] = useState(false);

  const triggerShake = () => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 240);
  };

  const selectedPack = product.packs[packIdx] || product.packs[0];
  const discountPct =
    selectedPack.mrpInr > selectedPack.priceInr
      ? Math.round(((selectedPack.mrpInr - selectedPack.priceInr) / selectedPack.mrpInr) * 100)
      : 0;

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    addItem(product, selectedPack, 1, e.currentTarget);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleSpeakProduct = () => {
    const name = isTe ? product.nameTe : product.nameEn;
    const dose = isTe ? product.dosagePerAcreTe : product.dosagePerAcreEn;
    const speechText = isTe
      ? `${name}. మోతాదు: ${dose}. కోత విరామం: ${product.phiDays} ${product.phiDays === 1 ? t('catalog.day') : t('catalog.days')}.`
      : `${name}. Dose: ${dose}. Harvest waiting period: ${product.phiDays} ${product.phiDays === 1 ? t('catalog.day') : t('catalog.days')}.`;
    speakCropText(speechText, isTe);
  };

  const phiUnit = product.phiDays === 1 ? t('catalog.day') : t('catalog.days');
  const imgSrc = product.imageUrl || PRODUCT_IMAGES[product.id];
  const fastSrc = toWebpUrl(imgSrc) || imgSrc;
  const blurSrc = imgSrc ? IMAGE_BLUR_PLACEHOLDERS[imgSrc] : undefined;
  const allOutOfStock = product.packs.every((p) => !isPackInStock(p));
  const packOutOfStock = !isPackInStock(selectedPack);
  const sellFirstBatch = packOutOfStock ? null : getSellFirstBatch(selectedPack);
  const showCibrcBadge = hasVerifiedCibrcRegistration(product);

  return (
    <article className="agro-card hover-lift group flex flex-col justify-between rounded-2xl p-4 sm:p-5">
      <div>
        {/* Top Metadata Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-900">
              {t(`catalog.${product.category}`)}
            </span>
            {discountPct > 0 && (
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">
                {t('catalog.saveTag')} {discountPct}%
              </span>
            )}
          </div>
          <ToxicityBadge level={product.toxicity} compact={mobileLayout} />
        </div>

        {/* Studio Product Image Showcase (0ms inline blur-up preview while ~4 KB WebP finishes) */}
        <div className="relative mb-3.5 flex h-44 sm:h-48 w-full items-center justify-center overflow-hidden rounded-2xl border border-emerald-900/10 bg-[#EDF3EE] p-2.5">
          {!imgLoaded && blurSrc && (
            <img
              src={blurSrc}
              alt=""
              aria-hidden="true"
              className="h-40 w-40 sm:h-44 sm:w-44 rounded-xl object-cover blur-[6px] scale-105 opacity-95"
            />
          )}
          {!imgLoaded && !blurSrc && (
            <div className="flex items-center justify-center">
              <ProductBottleSvg
                accentHex={product.accentHex}
                category={product.category}
                label={selectedPack.sizeLabel}
              />
            </div>
          )}
          {fastSrc && (
            <img
              src={fastSrc}
              alt={isTe ? product.nameTe : product.nameEn}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onLoad={() => setImgLoaded(true)}
              className={`h-40 w-40 sm:h-44 sm:w-44 rounded-xl border border-emerald-900/10 object-cover shadow-xs transition-opacity duration-200 ${
                imgLoaded ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'
              } ${packOutOfStock ? 'opacity-50 grayscale' : 'group-hover:scale-105'}`}
            />
          )}
          <span className="z-10 absolute bottom-2.5 right-2.5 rounded-lg border border-emerald-900/15 bg-white/95 px-2.5 py-0.5 font-mono-tech text-[11px] font-bold text-emerald-900 shadow-xs">
            {selectedPack.sizeLabel}
          </span>
          {(allOutOfStock || packOutOfStock) ? (
            <span className="z-10 absolute top-2.5 left-2.5 rounded-lg bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
              {t('catalog.outOfStock')}
            </span>
          ) : (product.badgeEn || product.badgeTe) && (
            <span className="z-10 absolute top-2.5 left-2.5 rounded-lg bg-amber-100/95 border border-amber-300/80 px-2 py-0.5 text-[10px] font-bold text-amber-950">
              {isTe ? product.badgeTe : product.badgeEn}
            </span>
          )}
        </div>

        {/* Product Title & Active Ingredient */}
        <div>
          <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
            {isTe ? product.nameTe : product.nameEn}
          </h4>
          <p className="mt-0.5 text-xs font-medium text-emerald-800 leading-relaxed">
            {isTe ? product.activeIngredientTe : product.activeIngredientEn}
          </p>
          {showCibrcBadge && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span>{t('catalog.cibrcVerified')} ({product.cibrcCode})</span>
            </div>
          )}
        </div>

        {/* Target Pests Chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(isTe ? product.targetPestsTe : product.targetPestsEn).slice(0, 3).map((pest) => (
            <span
              key={pest}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              {pest}
            </span>
          ))}
        </div>

        {/* Dosage + PHI Block */}
        <div className="mt-3.5 rounded-xl border border-emerald-900/10 bg-[#F4F8F4] p-3 space-y-1.5 text-xs">
          <div className="flex items-start justify-between gap-3">
            <span className="shrink-0 font-medium text-slate-600">{t('catalog.dosage')}:</span>
            <span className="text-right font-semibold text-emerald-950 leading-snug">
              {isTe ? product.dosagePerAcreTe : product.dosagePerAcreEn}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="shrink-0 font-medium text-slate-600">{t('catalog.phi')}:</span>
            <span className="font-mono-tech font-semibold text-slate-800">
              {product.phiDays} {phiUnit}
            </span>
          </div>
          {sellFirstBatch && (
            <div className="flex items-center justify-between gap-3">
              <span className="shrink-0 font-medium text-slate-600">
                {isTe ? 'గడువు తేదీ:' : 'Batch Expiry:'}
              </span>
              <span className="font-mono-tech font-semibold text-emerald-900">
                {formatExpiryDate(sellFirstBatch.expiryDate)}
              </span>
            </div>
          )}
        </div>

        <p className="mt-2.5 text-[11px] text-slate-600 leading-relaxed">
          {isTe ? product.safetyNoteTe : product.safetyNoteEn}
        </p>
      </div>

      {/* Pack Selection & Actions */}
      <div className="mt-4 pt-3 border-t border-slate-200 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {product.packs.map((pk, idx) => {
            const pkAvailable = isPackInStock(pk);
            return (
            <button
              key={pk.sizeLabel}
              type="button"
              onClick={() => {
                setPackIdx(idx);
                if (!pkAvailable) triggerShake();
              }}
              className={`min-h-[38px] rounded-lg border px-3 py-1 text-xs font-bold transition ${
                !pkAvailable
                  ? idx === packIdx
                    ? 'border-rose-500 bg-rose-50 text-rose-700 line-through'
                    : 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                  : idx === packIdx
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-600'
              }`}
            >
              {pk.sizeLabel}
            </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono-tech text-xl font-bold text-slate-900">
              ₹{selectedPack.priceInr}
            </span>
            <span className="ml-2 text-xs text-slate-500 line-through">
              {t('catalog.mrp')} ₹{selectedPack.mrpInr}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSpeakProduct}
              title={t('voice.readDose')}
              aria-label={t('voice.readDose')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-emerald-800 transition hover:bg-emerald-50 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onQuickCalculate(product.id)}
              title={t('catalog.calcDose')}
              aria-label={t('catalog.calcDose')}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-emerald-700/30 bg-emerald-50 px-2.5 text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Calculator className="h-4 w-4" />
            </button>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => setIsAdminOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-900 cursor-pointer"
              >
                <span>{isTe ? 'స్టాక్ మార్చండి' : 'Manage Stock'}</span>
              </button>
            ) : (
              <button
                type="button"
                aria-disabled={packOutOfStock}
                onClick={(e) => {
                  if (packOutOfStock) {
                    triggerShake();
                    return;
                  }
                  handleAdd(e);
                }}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition ${
                  shaking ? 'animate-nudge' : ''
                } ${
                  packOutOfStock
                    ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                    : justAdded
                    ? 'bg-emerald-700 text-white active:scale-95 btn-sheen'
                    : 'bg-[#EA580C] text-white hover:bg-[#C2410C] active:scale-95 btn-sheen'
                }`}
              >
                {packOutOfStock ? (
                  <span>{t('catalog.outOfStock')}</span>
                ) : justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{isTe ? 'జోడించబడింది' : 'Added'}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>{t('catalog.addToCart')}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
