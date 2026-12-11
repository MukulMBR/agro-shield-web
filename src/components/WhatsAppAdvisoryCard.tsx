import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Check, Loader2, MessageCircle, Plus, ScanSearch, Sparkles, X } from 'lucide-react';
import { CROP_PROFILES } from '../data/crops';
import type { ProductCategory } from '../data/products';
import { useCart } from '../context/CartContext';
import { useInventory } from '../context/InventoryContext';
import { buildWhatsAppAdvisoryUrl } from '../utils/agroCalc';
import { isPackInStock } from '../utils/batchExpiry';
import { analyzeLeafImageFile, type LeafScanResult } from '../utils/leafAnalyzer';
import { CropIcon } from './CropIcon';
import { SmartDropdown } from './SmartDropdown';

const SYMPTOM_CATEGORY_MAP: Record<'curl' | 'spots' | 'borer' | 'drop' | 'weeds', ProductCategory> = {
  curl: 'insecticide',
  spots: 'fungicide',
  borer: 'insecticide',
  drop: 'bio',
  weeds: 'herbicide',
};

export function WhatsAppAdvisoryCard() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { activeProducts: products, isAdmin, whatsappDigits } = useInventory();
  const { addItem } = useCart();
  const cropSelectId = useId();
  const symptomSelectId = useId();
  const acresInputId = useId();
  const cameraInputId = useId();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [cropId, setCropId] = useState(CROP_PROFILES[0].id);
  const [symptomKey, setSymptomKey] = useState<'curl' | 'spots' | 'borer' | 'drop' | 'weeds'>('curl');
  const [acres, setAcres] = useState('2');
  const [addedId, setAddedId] = useState<string | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<LeafScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    return () => {
      if (scanPreview) URL.revokeObjectURL(scanPreview);
    };
  }, [scanPreview]);

  const handleLeafPhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError('');
    setScanning(true);
    try {
      const { previewUrl, result } = await analyzeLeafImageFile(file);
      if (scanPreview) URL.revokeObjectURL(scanPreview);
      setScanPreview(previewUrl);
      setScanResult(result);
      setSymptomKey(result.suggestedSymptom);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to analyze leaf photo.');
    } finally {
      setScanning(false);
    }
  };

  const selectedCrop = CROP_PROFILES.find((c) => c.id === cropId) || CROP_PROFILES[0];

  const matchedSprays = useMemo(() => {
    const targetCat = SYMPTOM_CATEGORY_MAP[symptomKey];
    const primary = products.filter(
      (p) =>
        p.targetCrops.includes(cropId) &&
        p.category === targetCat &&
        p.packs.some((pk) => isPackInStock(pk))
    );
    if (primary.length > 0) return primary.slice(0, 2);
    return products
      .filter((p) => p.category === targetCat && p.packs.some((pk) => isPackInStock(pk)))
      .slice(0, 2);
  }, [products, cropId, symptomKey]);
  const whatsappHref = buildWhatsAppAdvisoryUrl({
    cropName: isTe ? `${selectedCrop.nameTe} (${selectedCrop.nameEn})` : selectedCrop.nameEn,
    symptomText: t(`advisory.symptoms.${symptomKey}`),
    acres,
    shopWhatsappNumber: whatsappDigits,
  });

  return (
    <div className="agro-card-soft rounded-3xl p-4 sm:p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
          <Camera className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900">{t('advisory.title')}</h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">{t('advisory.subtitle')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor={cropSelectId}
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            {t('advisory.cropLabel')}
          </label>
          <SmartDropdown
            id={cropSelectId}
            value={cropId}
            onChange={setCropId}
            modalTitle={t('advisory.cropLabel')}
            options={CROP_PROFILES.map((c) => ({
              value: c.id,
              label: isTe ? c.nameTe : c.nameEn,
              subtitle: (isTe ? c.keyPestsTe : c.keyPestsEn).slice(0, 2).join(' • '),
              icon: <CropIcon cropId={c.id} className="h-6 w-6" />,
            }))}
          />
        </div>

        <div>
          <label
            htmlFor={symptomSelectId}
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            {t('advisory.symptomLabel')}
          </label>
          <SmartDropdown
            id={symptomSelectId}
            value={symptomKey}
            onChange={(val) =>
              setSymptomKey(val as 'curl' | 'spots' | 'borer' | 'drop' | 'weeds')
            }
            modalTitle={t('advisory.symptomLabel')}
            options={(['curl', 'spots', 'borer', 'drop', 'weeds'] as const).map((k) => ({
              value: k,
              label: t(`advisory.symptoms.${k}`),
            }))}
          />
        </div>

        <div>
          <label
            htmlFor={acresInputId}
            className="block text-xs font-bold text-slate-700 mb-1"
          >
            {t('advisory.acresInput')}
          </label>
          <input
            id={acresInputId}
            name="advisoryAcres"
            type="number"
            min="0.5"
            step="0.5"
            value={acres}
            onChange={(e) => setAcres(e.target.value)}
            className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Camera AI Leaf Visual Pre-Check (100% Free & Offline) */}
      <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1B4332]">
              <ScanSearch className="h-4 w-4 text-[#EA580C]" />
              <span>
                {isTe
                  ? 'కెమెరా ఆకు స్కాన్ (AI ప్రి-చెక్ • బీటా)'
                  : 'Camera Leaf Visual Scanner (Free Beta Guide)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {isTe
                ? 'ఆకు ఫోటో తీయండి — మచ్చలు/పసుపు రంగును గుర్తించి సూచన చూపిస్తుంది.'
                : 'Snap or upload a leaf photo to detect spots or yellowing & pre-match store sprays.'}
            </p>
          </div>

          <input
            ref={cameraInputRef}
            id={cameraInputId}
            name="leafCameraUpload"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleLeafPhotoPicked}
            className="hidden"
          />
          <button
            type="button"
            disabled={scanning}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-100 cursor-pointer disabled:opacity-60"
          >
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4 text-[#EA580C]" />}
            <span>
              {scanning
                ? isTe
                  ? 'స్కాన్ చేస్తోంది...'
                  : 'Scanning...'
                : isTe
                  ? 'ఆకు ఫోటో తీయండి'
                  : 'Scan Leaf Photo'}
            </span>
          </button>
        </div>

        {scanError && (
          <p className="text-xs font-semibold text-rose-700">{scanError}</p>
        )}

        {scanPreview && scanResult && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-[#F4F8F4] p-3 text-xs">
            <img
              src={scanPreview}
              alt="Scanned crop leaf"
              className="h-14 w-14 shrink-0 rounded-lg border border-emerald-300 object-cover"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#1B4332]">
                  {isTe ? 'ప్రాథమిక దృశ్య ఫలితం:' : 'Visual Pre-Check Result:'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (scanPreview) URL.revokeObjectURL(scanPreview);
                    setScanPreview(null);
                    setScanResult(null);
                  }}
                  aria-label="Clear leaf scan"
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                {isTe ? scanResult.findingTe : scanResult.findingEn}
              </p>
            </div>
          </div>
        )}
      </div>

      {matchedSprays.length > 0 && (
        <div className="mt-4 rounded-2xl border border-emerald-900/10 bg-white p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            <Sparkles className="h-3.5 w-3.5 text-orange-600" />
            <span>
              {isTe
                ? `${selectedCrop.nameTe} లక్షణానికి కౌంటర్ సూచన`
                : `Instant Store Match for ${selectedCrop.nameEn}`}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {matchedSprays.map((prod) => {
              const pack = prod.packs.find((pk) => isPackInStock(pk)) || prod.packs[0];
              const isAdded = addedId === prod.id;
              return (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-900/10 bg-[#F7FAF7] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900">
                      {isTe ? prod.nameTe : prod.nameEn}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {pack.sizeLabel} • ₹{pack.priceInr} ({prod.dosagePerLiter} {prod.dosageUnit}/L)
                    </div>
                  </div>
                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        addItem(prod, pack, 1, e.currentTarget);
                        setAddedId(prod.id);
                        setTimeout(() => setAddedId(null), 1300);
                      }}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white transition ${
                        isAdded ? 'bg-emerald-700' : 'bg-[#EA580C] hover:bg-[#C2410C]'
                      }`}
                    >
                      {isAdded ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      <span>{isAdded ? (isTe ? 'జోడించబడింది' : 'Added') : isTe ? 'జోడించు' : 'Add'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="animate-once-pulse mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#166534]"
      >
        <MessageCircle className="h-5 w-5" />
        <span>{t('advisory.sendBtn')}</span>
      </a>
    </div>
  );
}
