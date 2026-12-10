import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, ShieldCheck, Truck } from 'lucide-react';
import { SHOP_CONFIG } from '../config/shop';
import { findDeliveryZoneForVillage } from '../utils/agroCalc';
import { SmartDropdown } from './SmartDropdown';

export function ShopLocationMap({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const villageSelectId = useId();

  const allVillages = SHOP_CONFIG.deliveryZones.flatMap((z) =>
    z.villagesEn.map((enName, idx) => ({
      en: enName,
      te: z.villagesTe[idx] || enName,
    }))
  );

  const [selectedVillage, setSelectedVillage] = useState<string>(() => {
    try {
      return localStorage.getItem('annapurna_last_village_v1') || allVillages[0]?.en || 'Nandaluru';
    } catch {
      return allVillages[0]?.en || 'Nandaluru';
    }
  });
  const handleVillageChange = (val: string) => {
    setSelectedVillage(val);
    try {
      localStorage.setItem('annapurna_last_village_v1', val);
    } catch {
      // Ignore storage quota issues
    }
  };
  const matchedZone = findDeliveryZoneForVillage(selectedVillage);

  return (
    <div className="agro-card rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <Truck className="h-4 w-4" />
            <span>{isTe ? 'ప్రాంతీయ డెలివరీ జోన్లు' : 'Regional Dispatch & Delivery Tiers'}</span>
          </div>
          <h3 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900">{t('map.title')}</h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            {t('map.subtitle')}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/20 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <span>{isTe ? SHOP_CONFIG.hoursTe : SHOP_CONFIG.hoursEn}</span>
        </div>
      </div>

      <div className={compact ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-5'}>
        <div className={compact ? '' : 'lg:col-span-6'}>
          <div className="rounded-2xl border border-slate-200 bg-[#F4F8F4] p-4 h-full flex flex-col justify-between">
            <div>
              <label
                htmlFor={villageSelectId}
                className="block text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2"
              >
                {t('map.checkVillage')}
              </label>
              <SmartDropdown
                id={villageSelectId}
                value={selectedVillage}
                onChange={handleVillageChange}
                modalTitle={t('map.checkVillage')}
                searchable
                options={allVillages.map((v) => {
                  const z = findDeliveryZoneForVillage(v.en);
                  return {
                    value: v.en,
                    label: isTe ? `${v.te} (${v.en})` : `${v.en} (${v.te})`,
                    subtitle: z ? (isTe ? z.etaTe : z.etaEn) : undefined,
                    badge: z ? `₹${z.feeInr}` : undefined,
                    icon: <MapPin className="h-4 w-4 text-emerald-700" />,
                  };
                })}
              />
            </div>

            {matchedZone && (
              <div className="mt-4 space-y-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm">
                <div className="flex items-center gap-2 font-bold text-emerald-950">
                  <Truck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{isTe ? matchedZone.nameTe : matchedZone.nameEn}</span>
                </div>
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">{t('map.etaLabel')}: </span>
                  {isTe ? matchedZone.etaTe : matchedZone.etaEn}
                </div>
                <div className="text-xs font-semibold text-orange-800">
                  {t('map.feeLabel')}: ₹{matchedZone.feeInr} ({t('map.freeAboveText', { amount: matchedZone.freeAboveInr })})
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={`${compact ? '' : 'lg:col-span-6'} flex flex-col justify-between gap-2.5`}>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('map.zonesTitle')}
          </div>
          {SHOP_CONFIG.deliveryZones.map((zone) => {
            const isSelected = matchedZone?.id === zone.id;
            return (
              <div
                key={zone.id}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-xs transition ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span>{isTe ? zone.nameTe : zone.nameEn}</span>
                <span className="font-mono-tech font-bold text-emerald-800">₹{zone.feeInr}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
