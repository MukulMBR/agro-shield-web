import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  QrCode,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { AgroProduct, BatchEntry, PackOption } from '../data/products';
import { useInventory } from '../context/InventoryContext';
import { useCart } from '../context/CartContext';
import { formatExpiryDate, getIndiaTodayYmd, isBatchExpired } from '../utils/batchExpiry';

export interface BatchLookupMatch {
  status: 'active' | 'expired' | 'finished' | 'not_found';
  product?: AgroProduct;
  pack?: PackOption;
  batch?: BatchEntry;
}

/** Verify a batch number against active store inventory and expiry rules. */
export function lookupProductBatch(
  products: AgroProduct[],
  rawBatch: string,
  todayYmd: string = getIndiaTodayYmd()
): BatchLookupMatch {
  const q = rawBatch.trim().toLowerCase();
  if (!q) return { status: 'not_found' };

  for (const product of products) {
    if (product.withdrawn) continue;
    for (const pack of product.packs) {
      for (const batch of pack.batches ?? []) {
        if ((batch.batchNumber || '').trim().toLowerCase() === q) {
          if (batch.finished) {
            return { status: 'finished', product, pack, batch };
          }
          if (isBatchExpired(batch, todayYmd)) {
            return { status: 'expired', product, pack, batch };
          }
          return { status: 'active', product, pack, batch };
        }
      }
    }
  }
  return { status: 'not_found' };
}

export function BatchVerifyCard() {
  const { i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { activeProducts: products, isAdmin } = useInventory();
  const { addItem } = useCart();
  const batchInputId = useId();

  const [batchCode, setBatchCode] = useState('');
  const [addedPack, setAddedPack] = useState(false);

  const sampleBatches = useMemo(() => {
    const samples: string[] = [];
    for (const p of products) {
      for (const pk of p.packs) {
        for (const b of pk.batches ?? []) {
          if (b.batchNumber && !b.finished && samples.length < 3) {
            samples.push(b.batchNumber);
            break;
          }
        }
        if (samples.length >= 3) break;
      }
      if (samples.length >= 3) break;
    }
    return samples;
  }, [products]);

  const match = useMemo(
    () => lookupProductBatch(products, batchCode),
    [products, batchCode]
  );

  return (
    <div className="agro-card rounded-3xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <QrCode className="h-4 w-4" />
            <span>{isTe ? 'బ్యాచ్ & గడువు తనిఖీ' : 'BATCH & EXPIRY VERIFIER'}</span>
          </div>
          <h3 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
            {isTe
              ? 'మీ సీసా బ్యాచ్ నంబర్‌ను తనిఖీ చేయండి'
              : 'Verify Your Pack Batch & Expiry Date'}
          </h3>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
            {isTe
              ? 'సీసాపై ఉన్న బ్యాచ్ కోడ్‌ను నమోదు చేసి, అది స్టోర్‌లో ఉన్న అసలైన బ్యాచ్ & గడువు తేదీలో ఉందో లేదో చూడండి.'
              : 'Enter the batch code printed on your bottle/pouch to verify store batch records and expiry safety.'}
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        <label htmlFor={batchInputId} className="sr-only">
          {isTe ? 'బ్యాచ్ నంబర్' : 'Batch Number'}
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            id={batchInputId}
            name="batchLookupCode"
            type="text"
            value={batchCode}
            onChange={(e) => {
              setBatchCode(e.target.value);
              setAddedPack(false);
            }}
            placeholder={
              isTe
                ? 'ఉదా: DEMO-IMI-101 నమోదు చేయండి...'
                : 'Enter printed batch code (e.g. DEMO-IMI-101)...'
            }
            className="w-full min-h-[48px] rounded-2xl border border-emerald-200 bg-[#F9FBF9] pl-10 pr-4 text-sm font-mono-tech font-semibold text-slate-900 uppercase placeholder:normal-case placeholder:text-slate-400 focus:border-[#1B4332] focus:bg-white focus:outline-none"
          />
        </div>

        {sampleBatches.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-slate-500">
              {isTe ? 'ఉదాహరణలు:' : 'Try sample:'}
            </span>
            {sampleBatches.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setBatchCode(code);
                  setAddedPack(false);
                }}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono-tech font-bold text-[#1B4332] hover:bg-emerald-100 cursor-pointer"
              >
                {code}
              </button>
            ))}
          </div>
        )}
      </div>

      {batchCode.trim() && (
        <div className="animate-in fade-in duration-150">
          {match.status === 'active' && match.product && match.pack && match.batch ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-extrabold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  <span>
                    {isTe ? 'సరైన యాక్టివ్ బ్యాచ్ నిర్ధారించబడింది' : 'Active Verified Batch Match'}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {isTe ? match.product.nameTe : match.product.nameEn} ({match.pack.sizeLabel} • ₹
                  {match.pack.priceInr})
                </div>
                <div className="font-mono-tech font-semibold text-emerald-800">
                  {isTe ? 'గడువు తేదీ' : 'Expiry'}: {formatExpiryDate(match.batch.expiryDate)}
                </div>
              </div>

              {!isAdmin && (
                <button
                  type="button"
                  onClick={(e) => {
                    addItem(match.product!, match.pack!, 1, e.currentTarget);
                    setAddedPack(true);
                    setTimeout(() => setAddedPack(false), 1400);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#C2410C] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>{addedPack ? (isTe ? 'జోడించబడింది' : 'Added') : isTe ? 'బ్యాగ్‌లో వేయండి' : 'Add Pack'}</span>
                </button>
              )}
            </div>
          ) : match.status === 'expired' && match.product && match.batch ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <div>
                <div className="font-extrabold">
                  {isTe ? 'హెచ్చరిక: గడువు ముగిసిన బ్యాచ్!' : 'Warning: Expired Batch!'}
                </div>
                <p className="mt-0.5 font-medium">
                  {(isTe ? match.product.nameTe : match.product.nameEn)} —{' '}
                  {formatExpiryDate(match.batch.expiryDate)}
                </p>
              </div>
            </div>
          ) : match.status === 'finished' && match.product && match.batch ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <div className="font-extrabold">
                  {isTe ? 'పాత బ్యాచ్ (స్టాక్ అయిపోయింది)' : 'Archived Batch (Sold Out)'}
                </div>
                <p className="mt-0.5 font-medium">
                  {(isTe ? match.product.nameTe : match.product.nameEn)} •{' '}
                  {isTe ? 'గడువు' : 'Expiry'}: {formatExpiryDate(match.batch.expiryDate)}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <div className="font-extrabold">
                  {isTe ? 'ఈ బ్యాచ్ కోడ్ జాబితాలో కనబడలేదు' : 'Batch code not found in active catalog'}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {isTe
                    ? 'కొత్త సీసా బ్యాచ్ కోసం షాప్ కౌంటర్ ఫోన్ లేదా వాట్సాప్‌లో సరిచూసుకోండి.'
                    : 'Please check the spelling or confirm freshly arrived batches directly with the shop.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
