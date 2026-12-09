import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, HelpCircle, FlaskConical, XCircle } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { SmartDropdown } from './SmartDropdown';

export function checkTankCompatibility(idA: string, idB: string) {
  if (idA === idB) {
    return { status: 'same' as const, key: 'sameProduct' };
  }
  const pair = [idA, idB].sort().join('|');

  // Copper Oxychloride (alkaline/copper) should not be mixed directly with Sulphur or Calcium/EC herbicides
  if (pair.includes('coc-50') && pair.includes('sulphur-80')) {
    return { status: 'avoid' as const, key: 'copperSulphur' };
  }
  if (pair.includes('coc-50') && (pair.includes('pendi-30') || pair.includes('chelated-micro'))) {
    return { status: 'avoid' as const, key: 'copperAlkaline' };
  }
  // Never tank-mix pre-emergence herbicides with foliar insecticides/fungicides/nutrients
  if (pair.includes('pendi-30')) {
    return { status: 'avoid' as const, key: 'herbicideSeparate' };
  }
  // Sulphur + Oil (Neem EC) can scorch leaves under warm Rayalaseema sun
  if (pair.includes('sulphur-80') && pair.includes('neem-bio-1500')) {
    return { status: 'caution' as const, key: 'sulphurOil' };
  }
  return { status: 'unconfirmed' as const, key: 'notConfirmed' };
}

export function TankMixChecker() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { activeProducts: products } = useInventory();
  const idA = useId();
  const idB = useId();

  const [prodA, setProdA] = useState(products[0]?.id || 'imi-178');
  const [prodB, setProdB] = useState(products[1]?.id || 'azoxy-tebu');

  const activeA = products.some((p) => p.id === prodA) ? prodA : products[0]?.id || '';
  const activeB = products.some((p) => p.id === prodB)
    ? prodB
    : products[1]?.id || products[0]?.id || '';

  const result = useMemo(() => checkTankCompatibility(activeA, activeB), [activeA, activeB]);
  if (products.length === 0) return null;

  const cardStyle =
    result.status === 'avoid'
      ? 'border-rose-300 bg-rose-50 text-rose-950'
      : result.status === 'caution'
      ? 'border-amber-300 bg-amber-50 text-amber-950'
      : 'border-slate-300 bg-slate-100 text-slate-800';

  const Icon =
    result.status === 'avoid'
      ? XCircle
      : result.status === 'caution'
      ? AlertTriangle
      : HelpCircle;

  return (
    <div className="agro-card rounded-3xl p-4 sm:p-5 space-y-4">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
          <FlaskConical className="h-3.5 w-3.5" />
          <span>{t('tankMix.eyebrow')}</span>
        </div>
        <h3 className="mt-1 text-lg font-bold text-slate-900">{t('tankMix.title')}</h3>
        <p className="text-xs text-slate-600">{t('tankMix.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={idA} className="block text-xs font-bold text-slate-700 mb-1">
            {t('tankMix.productA')}
          </label>
          <SmartDropdown
            id={idA}
            value={activeA}
            onChange={setProdA}
            modalTitle={t('tankMix.productA')}
            searchable
            options={products.map((p) => ({
              value: p.id,
              label: isTe ? p.nameTe : p.nameEn,
              subtitle: isTe ? p.activeIngredientTe : p.activeIngredientEn,
            }))}
          />
        </div>

        <div>
          <label htmlFor={idB} className="block text-xs font-bold text-slate-700 mb-1">
            {t('tankMix.productB')}
          </label>
          <SmartDropdown
            id={idB}
            value={activeB}
            onChange={setProdB}
            modalTitle={t('tankMix.productB')}
            searchable
            options={products.map((p) => ({
              value: p.id,
              label: isTe ? p.nameTe : p.nameEn,
              subtitle: isTe ? p.activeIngredientTe : p.activeIngredientEn,
            }))}
          />
        </div>
      </div>

      <div className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-semibold ${cardStyle}`}>
        <Icon className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{t(`tankMix.notes.${result.key}`)}</span>
      </div>
    </div>
  );
}
