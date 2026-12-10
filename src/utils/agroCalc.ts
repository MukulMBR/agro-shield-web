import { AGRO_PRODUCTS, type AgroProduct, type PackOption } from '../data/products';
import { SHOP_CONFIG, type DeliveryZone } from '../config/shop';
import { getIndiaTodayYmd, isPackInStock } from './batchExpiry';

export interface RecommendedPackLine {
  pack: PackOption;
  quantity: number;
}

export interface DosageCalculationResult {
  dosePerTank: number;
  totalChemical: number;
  totalWaterLiters: number;
  tankCount: number;
  unit: 'ml' | 'g';
  recommendedPack: PackOption;
  recommendedPacksQty: number;
  recommendedPackLines: RecommendedPackLine[];
  estimatedCostInr: number;
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Finds the cheapest combination of candidate packs whose combined size covers requiredAmount.
 */
export function findCheapestPackCombination(
  candidatePacks: PackOption[],
  requiredAmount: number
): { lines: RecommendedPackLine[]; totalCostInr: number } {
  const valid = candidatePacks.filter((p) => p.mlOrGram > 0);
  if (valid.length === 0) {
    return { lines: [], totalCostInr: 0 };
  }

  // Exact integer GCD DP up to requiredAmount + maxPack
  const step = valid.reduce((acc, p) => gcdInt(acc, p.mlOrGram), Math.round(valid[0].mlOrGram));
  const weights = valid.map((p) => Math.max(1, Math.round(p.mlOrGram / step)));
  const maxW = Math.max(...weights);
  const reqW = Math.max(1, Math.ceil(requiredAmount / step));
  const limit = reqW + maxW;

  // Guard if pack granularity is unusually tiny compared to requiredAmount
  if (limit <= 6000) {
    const INF = Number.MAX_SAFE_INTEGER;
    const dpCost = new Array<number>(limit + 1).fill(INF);
    const dpCount = new Array<number>(limit + 1).fill(INF);
    const parentU = new Array<number>(limit + 1).fill(-1);
    const parentPack = new Array<number>(limit + 1).fill(-1);

    dpCost[0] = 0;
    dpCount[0] = 0;

    for (let u = 0; u <= limit; u++) {
      if (dpCost[u] === INF) continue;
      for (let i = 0; i < valid.length; i++) {
        const nextU = u + weights[i];
        if (nextU > limit) continue;
        const candCost = dpCost[u] + valid[i].priceInr;
        const candCount = dpCount[u] + 1;
        if (
          candCost < dpCost[nextU] ||
          (candCost === dpCost[nextU] && candCount < dpCount[nextU])
        ) {
          dpCost[nextU] = candCost;
          dpCount[nextU] = candCount;
          parentU[nextU] = u;
          parentPack[nextU] = i;
        }
      }
    }

    let bestU = -1;
    for (let u = reqW; u <= limit; u++) {
      if (dpCost[u] === INF) continue;
      if (
        bestU === -1 ||
        dpCost[u] < dpCost[bestU] ||
        (dpCost[u] === dpCost[bestU] && dpCount[u] < dpCount[bestU])
      ) {
        bestU = u;
      }
    }

    if (bestU !== -1) {
      const counts = new Array<number>(valid.length).fill(0);
      let cur = bestU;
      while (cur > 0 && parentPack[cur] !== -1) {
        counts[parentPack[cur]] += 1;
        cur = parentU[cur];
      }
      const lines: RecommendedPackLine[] = valid
        .map((pack, i) => ({ pack, quantity: counts[i] }))
        .filter((l) => l.quantity > 0)
        .sort((a, b) => b.pack.mlOrGram - a.pack.mlOrGram);

      return { lines, totalCostInr: dpCost[bestU] };
    }
  }

  // Fallback for extreme values: cheapest single-pack multiple
  let bestSingle = valid[0];
  let bestCost = Number.MAX_SAFE_INTEGER;
  let bestQty = 1;
  for (const p of valid) {
    const qty = Math.max(1, Math.ceil(requiredAmount / p.mlOrGram));
    const cost = qty * p.priceInr;
    if (cost < bestCost) {
      bestCost = cost;
      bestSingle = p;
      bestQty = qty;
    }
  }
  return { lines: [{ pack: bestSingle, quantity: bestQty }], totalCostInr: bestCost };
}

/**
 * Computes exact sprayer tank dosage and recommends the cheapest in-stock pack combination.
 * Standard AP foliar spray assumes ~200 liters spray volume per acre unless specified by tank count.
 */
export function calculateSprayDosage(
  product: AgroProduct,
  mode: 'acres' | 'tanks',
  value: number,
  tankCapacityLiters: number,
  todayYmd: string = getIndiaTodayYmd()
): DosageCalculationResult {
  const safeVal = Math.max(0.25, value);
  const safeCap = Math.max(10, tankCapacityLiters);

  const totalWaterLiters =
    mode === 'acres' ? Math.round(safeVal * 200) : Math.round(safeVal * safeCap);

  const tankCount =
    mode === 'acres'
      ? Math.max(1, Math.ceil(totalWaterLiters / safeCap))
      : Math.max(1, Math.ceil(safeVal));

  const dosePerTank = Number((product.dosagePerLiter * safeCap).toFixed(1));
  const totalChemical = Number((product.dosagePerLiter * totalWaterLiters).toFixed(1));

  const availablePacks = product.packs.filter((p) => isPackInStock(p, todayYmd));
  const candidatePacks = availablePacks.length > 0 ? availablePacks : product.packs;
  const combo = findCheapestPackCombination(candidatePacks, totalChemical);
  const primary = combo.lines[0] ?? { pack: candidatePacks[0] ?? product.packs[0], quantity: 1 };

  return {
    dosePerTank,
    totalChemical,
    totalWaterLiters,
    tankCount,
    unit: product.dosageUnit,
    recommendedPack: primary.pack,
    recommendedPacksQty: primary.quantity,
    recommendedPackLines: combo.lines.length > 0 ? combo.lines : [primary],
    estimatedCostInr: combo.totalCostInr || primary.pack.priceInr * primary.quantity,
  };
}

export function findDeliveryZoneForVillage(villageName: string): DeliveryZone | null {
  const q = villageName.trim().toLowerCase();
  if (!q) return null;
  for (const zone of SHOP_CONFIG.deliveryZones) {
    const matchEn = zone.villagesEn.some((v) => v.toLowerCase() === q);
    const matchTe = zone.villagesTe.some((v) => v.toLowerCase() === q);
    if (matchEn || matchTe) return zone;
  }
  return null;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface CartOrderLine {
  product: AgroProduct;
  pack: PackOption;
  quantity: number;
}

export function buildWhatsAppOrderUrl(params: {
  items: CartOrderLine[];
  fulfillment: 'cod' | 'pickup';
  farmerName: string;
  farmerPhone: string;
  village: string;
  houseAddress?: string;
  pincode?: string;
  addressTag?: 'Home' | 'Farm' | 'Other';
  mapPinUrl?: string;
  paymentStatus?: string;
  deliveryFee: number;
  lang: 'en' | 'te';
  shopWhatsappNumber?: string;
}): string {
  const subtotal = params.items.reduce((acc, i) => acc + i.pack.priceInr * i.quantity, 0);
  const total = subtotal + params.deliveryFee;

  const lines = params.items.map((item, idx) => {
    const name = params.lang === 'te' ? `${item.product.nameTe} (${item.product.nameEn})` : item.product.nameEn;
    return `${idx + 1}. ${name} [${item.pack.sizeLabel}] x ${item.quantity} = ₹${item.pack.priceInr * item.quantity}`;
  });

  const modeLabel =
    params.fulfillment === 'cod' ? 'Home / Farm Delivery' : 'Store Counter Self-Pickup';

  const msgLines = [
    `*${SHOP_CONFIG.brandEn} — New Agro Order*`,
    `Mode: ${modeLabel}`,
    `Farmer: ${params.farmerName || 'N/A'}`,
    `Phone: ${params.farmerPhone || 'N/A'}`,
    `Village/Area: ${params.village || 'Regional Area'}`,
  ];

  if (params.fulfillment === 'cod') {
    if (params.houseAddress) {
      msgLines.push(
        `Address (${params.addressTag || 'Home'}): ${params.houseAddress}${params.pincode ? ` - ${params.pincode}` : ''}`
      );
    }
    if (params.mapPinUrl) {
      msgLines.push(`Location Pin: ${params.mapPinUrl}`);
    }
    msgLines.push(
      `Payment: ${params.paymentStatus || 'Pay on Delivery (Online UPI skipped for now)'}`
    );
  }

  msgLines.push(
    ``,
    `*Items:*`,
    ...lines,
    ``,
    `Subtotal: ₹${subtotal}`,
    `Delivery: ₹${params.deliveryFee}`,
    `*Total Payable: ₹${total}*`
  );

  const msg = msgLines.join('\n');

  const targetWa = params.shopWhatsappNumber || SHOP_CONFIG.whatsappNumber;
  return `https://wa.me/${targetWa}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsAppAdvisoryUrl(params: {
  cropName: string;
  symptomText: string;
  acres: string;
  shopWhatsappNumber?: string;
}): string {
  const msg = [
    `*${SHOP_CONFIG.brandEn} — Crop Photo Advisory Request*`,
    `Crop: ${params.cropName}`,
    `Symptom: ${params.symptomText}`,
    `Approx Acres: ${params.acres || '1'}`,
    ``,
    `Namaste! I am attaching my crop leaf/field photo right below in this WhatsApp chat for exact spray advice.`,
  ].join('\n');
  const targetWa = params.shopWhatsappNumber || SHOP_CONFIG.whatsappNumber;
  return `https://wa.me/${targetWa}?text=${encodeURIComponent(msg)}`;
}

export function getDefaultProduct(): AgroProduct {
  return AGRO_PRODUCTS[0];
}
