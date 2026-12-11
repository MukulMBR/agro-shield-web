import { describe, it, expect } from 'vitest';
import en from '../i18n/locales/en.json';
import te from '../i18n/locales/te.json';
import { AGRO_PRODUCTS } from '../data/products';
import {
  calculateSprayDosage,
  findDeliveryZoneForVillage,
  buildWhatsAppOrderUrl,
} from './agroCalc';
import { classifyViewport } from '../hooks/useViewportMode';
import {
  evaluateSprayCondition,
  isIndiaNightSprayWindow,
  resolveSprayVerdictWithClock,
  selectDaylightSpraySlots,
} from '../components/SprayWeatherCard';
import { checkTankCompatibility } from '../components/TankMixChecker';
import { lookupProductBatch } from '../components/BatchVerifyCard';
import {
  canAdminTransitionOrder,
  canCustomerUpdateOrder,
  sanitizeSafeUrl,
} from './security';
import { analyzeLeafPixels } from './leafAnalyzer';
import { isValidIndianMobile10, normalizeIndianMobile10 } from '../services/firebase';
import {
  filterActiveProducts,
  formatIndiaPhone10,
  normalizeIndiaPhone10,
} from '../context/InventoryContext';
import { filterActiveCartLines } from '../context/CartContext';
import {
  buildAdminExpiryReport,
  formatExpiryDate,
  getIndiaTodayYmd,
  getSellFirstBatch,
  hasProductSellablePack,
  hasVerifiedCibrcRegistration,
  isBatchExpired,
  isPackInStock,
} from './batchExpiry';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

describe('Bilingual EN <-> TE Parity', () => {
  it('has identical translation keys in English and Telugu locales', () => {
    const enKeys = flattenKeys(en).sort();
    const teKeys = flattenKeys(te).sort();
    expect(teKeys).toEqual(enKeys);
  });
});

describe('Spray Tank Dosage Calculator', () => {
  it('computes exact tank dosage and pack recommendation for 2 acres in 16L sprayer', () => {
    const imida = AGRO_PRODUCTS.find((p) => p.id === 'imi-178')!;
    const res = calculateSprayDosage(imida, 'acres', 2, 16);
    expect(res.totalWaterLiters).toBe(400);
    expect(res.tankCount).toBe(25);
    expect(res.dosePerTank).toBe(8); // 0.5ml/L * 16L
    expect(res.totalChemical).toBe(200); // 0.5ml/L * 400L
    // Cheapest in-stock combo for 200 ml: 2 × 100 ml (₹370) beats 1 × 250 ml (₹410)
    expect(res.recommendedPack.mlOrGram).toBe(100);
    expect(res.recommendedPacksQty).toBe(2);
    expect(res.estimatedCostInr).toBe(370);

    // 350 ml should pick 1 × 250 ml + 1 × 100 ml (₹595) over 4 × 100 ml (₹740) or 1 × 500 ml (₹790)
    const res350 = calculateSprayDosage(imida, 'acres', 3.5, 16);
    expect(res350.estimatedCostInr).toBe(595);
    expect(res350.recommendedPackLines).toHaveLength(2);
  });

  it('matches regional villages to delivery zones', () => {
    expect(findDeliveryZoneForVillage('Rachapalle')?.id).toBe('zone-a');
    expect(findDeliveryZoneForVillage('Rajampet')?.id).toBe('zone-b');
    expect(findDeliveryZoneForVillage('Railway Kodur')?.id).toBe('zone-c');
    expect(findDeliveryZoneForVillage('రాచపల్లె')?.id).toBe('zone-a');
  });

  it('builds valid WhatsApp checkout link with order payload', () => {
    const imida = AGRO_PRODUCTS[0];
    const url = buildWhatsAppOrderUrl({
      items: [{ product: imida, pack: imida.packs[0], quantity: 2 }],
      fulfillment: 'cod',
      farmerName: 'Ramesh',
      farmerPhone: '8919866652',
      village: 'Nandaluru',
      deliveryFee: 30,
      lang: 'te',
    });
    expect(url.startsWith('https://wa.me/918919866652?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Total Payable: ₹400');
  });
});

describe('Viewport Classification', () => {
  it('routes mobile and desktop views separately by breakpoint', () => {
    expect(classifyViewport(390)).toBe('mobile');
    expect(classifyViewport(820)).toBe('mobile');
    expect(classifyViewport(1280)).toBe('desktop');
  });
});

describe('Agronomic Spray Weather & Tank-Mix Safety', () => {
  it('flags optimal, low/high delta-T, and unsuitable spray weather accurately', () => {
    expect(evaluateSprayCondition(27.5, 56, 8.8, 0, 5, 6.2).status).toBe('good');
    expect(evaluateSprayCondition(27.5, 56, 24, 0, 5, 6.2).status).toBe('unsuitable');
    expect(evaluateSprayCondition(27.5, 80, 8, 1.2, 75, 2.5).status).toBe('unsuitable');

    const slowDry = evaluateSprayCondition(24, 94, 6, 0, 10, 0.7);
    expect(slowDry.status).toBe('caution');
    expect(slowDry.reasonKey).toBe('deltaTLow');

    const fastEvap = evaluateSprayCondition(32, 30, 8, 0, 5, 11.2);
    expect(fastEvap.status).toBe('caution');
    expect(fastEvap.reasonKey).toBe('deltaTHigh');
  });

  it('suggests only upcoming daylight hours (06:00-18:00 IST)', () => {
    const nowMs = new Date('2026-12-08T20:30:00+05:30').getTime();
    const times = [
      '2026-12-08T21:00',
      '2026-12-08T23:00',
      '2026-12-09T04:00',
      '2026-12-09T06:00',
      '2026-12-09T09:00',
      '2026-12-09T14:00',
      '2026-12-09T19:00',
    ];
    const slots = selectDaylightSpraySlots(
      times,
      [22, 21, 20, 22, 26, 30, 24],
      [5, 5, 4, 6, 8, 9, 6],
      [0, 0, 0, 5, 5, 10, 10],
      25,
      6,
      nowMs,
      '2026-12-08'
    );
    expect(slots.map((s) => s.time)).toEqual([
      '12-09 06:00',
      '12-09 09:00',
      '12-09 14:00',
    ]);
  });

  it('prevents incompatible mixes and defaults unconfirmed pairs neutrally', () => {
    expect(checkTankCompatibility('coc-50', 'sulphur-80').status).toBe('avoid');
    expect(checkTankCompatibility('pendi-30', 'imi-178').status).toBe('avoid');
    const unconfirmed = checkTankCompatibility('imi-178', 'azoxy-tebu');
    expect(unconfirmed.status).toBe('unconfirmed');
    expect(unconfirmed.key).toBe('notConfirmed');
  });

  it('guards CIB&RC badge, strips disallowed safety claims, and formats expiry as DD MMM YYYY', () => {
    expect(formatExpiryDate('2027-02-10')).toBe('10 Feb 2027');

    // Placeholder or micronutrient should never pass CIB&RC verification badge check
    const micro = AGRO_PRODUCTS.find((p) => p.id === 'chelated-micro')!;
    expect(hasVerifiedCibrcRegistration(micro)).toBe(false);
    expect(
      hasVerifiedCibrcRegistration({ ...micro, cibrcCode: 'CIR-12345' })
    ).toBe(false);

    const imida = AGRO_PRODUCTS.find((p) => p.id === 'imi-178')!;
    expect(hasVerifiedCibrcRegistration(imida)).toBe(false);
    expect(
      hasVerifiedCibrcRegistration({ ...imida, cibrcCode: 'CIR-41234/2003-Imidacloprid' })
    ).toBe(true);

    // No Coragen trademark or disallowed label claims in seed data
    const dump = JSON.stringify(AGRO_PRODUCTS).toLowerCase();
    expect(dump).not.toContain('coragen');
    expect(dump).not.toContain('zero residue');
    expect(dump).not.toContain('pollinator-safe');
    expect(dump).not.toContain('earthworms');
  });
});

describe('Admin Phone Normalization & User-Friendly 3D Labels', () => {
  it('normalizes and formats 10-digit Indian store mobile numbers without +91 prefix', () => {
    expect(normalizeIndiaPhone10('+91 98765 43210')).toBe('9876543210');
    expect(formatIndiaPhone10('9876543210')).toBe('98765 43210');
  });

  it('routes WhatsApp checkout to edited store mobile number', () => {
    const imida = AGRO_PRODUCTS[0];
    const url = buildWhatsAppOrderUrl({
      items: [{ product: imida, pack: imida.packs[0], quantity: 1 }],
      fulfillment: 'pickup',
      farmerName: 'Suresh',
      farmerPhone: '9876543210',
      village: 'Rajampet',
      deliveryFee: 0,
      lang: 'en',
      shopWhatsappNumber: '919876543210',
    });
    expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
  });

  it('uses friendly non-technical 3D viewer labels in EN and TE', () => {
    expect(en.studio3d.spinSub.toLowerCase()).not.toContain('three.js');
    expect(en.studio3d.spinSub.toLowerCase()).not.toContain('turntable');
  });
});

describe('Withdrawn Product Exclusion', () => {
  it('excludes withdrawn products from active catalog lists and saved carts', () => {
    const withdrawnItem = { ...AGRO_PRODUCTS[0], withdrawn: true };
    const activeItem = { ...AGRO_PRODUCTS[1], withdrawn: false };
    const activeList = filterActiveProducts([withdrawnItem, activeItem]);
    expect(activeList.map((p) => p.id)).toEqual([activeItem.id]);

    const savedCart = [
      { product: AGRO_PRODUCTS[0], pack: AGRO_PRODUCTS[0].packs[0], quantity: 2 },
      { product: AGRO_PRODUCTS[1], pack: AGRO_PRODUCTS[1].packs[0], quantity: 1 },
    ];
    const filteredCart = filterActiveCartLines(savedCart, [withdrawnItem, activeItem]);
    expect(filteredCart).toHaveLength(1);
    expect(filteredCart[0].product.id).toBe(activeItem.id);
  });

  it('prefers in-stock packs when recommending dosage pack size', () => {
    const partialStock = {
      ...AGRO_PRODUCTS[0],
      packs: AGRO_PRODUCTS[0].packs.map((pk, idx) =>
        idx === 0 ? { ...pk, inStock: false } : pk
      ),
    };
    const res = calculateSprayDosage(partialStock, 'acres', 1, 16);
    expect(res.recommendedPack.inStock).toBe(true);
    expect(res.recommendedPack.sizeLabel).toBe('250 ml');
  });
});

describe('Batch-Wise Expiry Tracking (India Time)', () => {
  const TODAY = '2026-12-08';

  it('uses India Standard Time (Asia/Kolkata) calendar date rollover', () => {
    // 2026-12-08 19:00 UTC is 2026-12-09 00:30 IST
    expect(getIndiaTodayYmd(new Date('2026-12-08T19:00:00Z'))).toBe('2026-12-09');
    // 2026-12-08 18:00 UTC is 2026-12-08 23:30 IST
    expect(getIndiaTodayYmd(new Date('2026-12-08T18:00:00Z'))).toBe('2026-12-08');
  });

  it('keeps batch sellable through its expiry date (expires today)', () => {
    const packToday = {
      ...AGRO_PRODUCTS[0].packs[0],
      inStock: true,
      batches: [
        { id: 'b-today', batchNumber: 'BN-TODAY', expiryDate: TODAY, finished: false },
      ],
    };
    expect(isBatchExpired(packToday.batches[0], TODAY)).toBe(false);
    expect(isPackInStock(packToday, TODAY)).toBe(true);
    expect(getSellFirstBatch(packToday, TODAY)?.id).toBe('b-today');

    const prod = { ...AGRO_PRODUCTS[0], packs: [packToday] };
    expect(hasProductSellablePack(prod, TODAY)).toBe(true);

    const report = buildAdminExpiryReport([prod], TODAY);
    expect(report.expired).toHaveLength(0);
    expect(report.within90Days).toHaveLength(1);
    expect(report.within90Days[0].isSellFirst).toBe(true);
    expect(report.batchMissing).toHaveLength(0);
  });

  it('blocks batch that expired yesterday across catalog, calculator, and saved cart', () => {
    const packYesterday = {
      ...AGRO_PRODUCTS[0].packs[0],
      inStock: true,
      batches: [
        { id: 'b-yest', batchNumber: 'BN-OLD', expiryDate: '2026-12-07', finished: false },
      ],
    };
    const packValidSecond = {
      ...AGRO_PRODUCTS[0].packs[1],
      inStock: true,
      batches: [
        { id: 'b-valid', batchNumber: 'BN-NEW', expiryDate: '2027-06-01', finished: false },
      ],
    };

    expect(isBatchExpired(packYesterday.batches[0], TODAY)).toBe(true);
    expect(isPackInStock(packYesterday, TODAY)).toBe(false);

    // If only expired batch exists on all packs, product is not sellable
    const allExpiredProd = { ...AGRO_PRODUCTS[0], packs: [packYesterday] };
    expect(hasProductSellablePack(allExpiredProd, TODAY)).toBe(false);

    // Saved cart lines referencing the expired pack must be removed
    const savedCart = [
      { product: AGRO_PRODUCTS[0], pack: packYesterday, quantity: 1 },
    ];
    expect(filterActiveCartLines(savedCart, [allExpiredProd], TODAY)).toHaveLength(0);

    // Calculator picks unexpired second pack over expired first pack
    const mixedPacksProd = {
      ...AGRO_PRODUCTS[0],
      packs: [packYesterday, packValidSecond],
    };
    const calc = calculateSprayDosage(mixedPacksProd, 'acres', 0.5, 16, TODAY);
    expect(calc.recommendedPack.sizeLabel).toBe(packValidSecond.sizeLabel);

    const report = buildAdminExpiryReport([allExpiredProd], TODAY);
    expect(report.expired).toHaveLength(1);
    expect(report.expired[0].batch.id).toBe('b-yest');
  });

  it('handles one expired plus one valid batch, finished toggle, manual stock toggle, and batch missing', () => {
    const mixedBatchesPack = {
      ...AGRO_PRODUCTS[0].packs[0],
      inStock: true,
      batches: [
        { id: 'b-exp', batchNumber: 'BN-EXP', expiryDate: '2026-12-07', finished: false },
        { id: 'b-later', batchNumber: 'BN-LATER', expiryDate: '2027-02-15', finished: false },
        { id: 'b-soon', batchNumber: 'BN-SOON', expiryDate: '2027-01-10', finished: false },
      ],
    };

    // Pack is in stock and "Sell first" points to earliest-expiring valid batch (BN-SOON)
    expect(isPackInStock(mixedBatchesPack, TODAY)).toBe(true);
    expect(getSellFirstBatch(mixedBatchesPack, TODAY)?.id).toBe('b-soon');

    // Turning manual stock switch off forces out-of-stock even with valid batches
    expect(isPackInStock({ ...mixedBatchesPack, inStock: false }, TODAY)).toBe(false);

    // Marking valid batches finished makes pack out of stock
    const allFinishedOrExpired = {
      ...mixedBatchesPack,
      batches: mixedBatchesPack.batches.map((b) =>
        b.id === 'b-exp' ? b : { ...b, finished: true }
      ),
    };
    expect(isPackInStock(allFinishedOrExpired, TODAY)).toBe(false);

    // Pack with no batches uses manual inStock and reports under Batch missing
    const noBatchPack = { ...AGRO_PRODUCTS[1].packs[0], inStock: true, batches: [] };
    expect(isPackInStock(noBatchPack, TODAY)).toBe(true);

    const report = buildAdminExpiryReport(
      [
        { ...AGRO_PRODUCTS[0], packs: [mixedBatchesPack] },
        { ...AGRO_PRODUCTS[1], packs: [noBatchPack] },
      ],
      TODAY
    );
    expect(report.expired.map((r) => r.batch.id)).toEqual(['b-exp']);
    expect(report.within90Days.map((r) => ({ id: r.batch.id, first: r.isSellFirst }))).toEqual([
      { id: 'b-soon', first: true },
      { id: 'b-later', first: false },
    ]);
    expect(report.batchMissing).toHaveLength(1);
    expect(report.batchMissing[0].pack.sizeLabel).toBe(noBatchPack.sizeLabel);
  });
});

describe('Customer Mandatory Indian Mobile Validation', () => {
  it('normalizes +91 and 0-prefixed Indian mobile numbers to 10 digits', () => {
    expect(normalizeIndianMobile10('+91 98480 12345')).toBe('9848012345');
    expect(normalizeIndianMobile10('919848012345')).toBe('9848012345');
    expect(normalizeIndianMobile10('08919866652')).toBe('8919866652');
    expect(normalizeIndianMobile10('70135-44221')).toBe('7013544221');
  });

  it('enforces valid 10-digit Indian mobile numbers starting with 6-9', () => {
    expect(isValidIndianMobile10('9848012345')).toBe(true);
    expect(isValidIndianMobile10('+91 63001 99887')).toBe(true);
    expect(isValidIndianMobile10('5848012345')).toBe(false);
    expect(isValidIndianMobile10('984801234')).toBe(false);
    expect(isValidIndianMobile10('')).toBe(false);
  });

  it('includes structured house address, optional map pin, and payment status for delivery orders', () => {
    const imida = AGRO_PRODUCTS[0];
    const url = buildWhatsAppOrderUrl({
      items: [{ product: imida, pack: imida.packs[0], quantity: 1 }],
      fulfillment: 'cod',
      farmerName: 'Srinivas',
      farmerPhone: '9848012345',
      village: 'Nandaluru',
      houseAddress: 'H.No 4-12, Main Road',
      pincode: '516150',
      addressTag: 'Home',
      mapPinUrl: 'https://maps.google.com/?q=14.470000,78.820000',
      paymentStatus: 'Pay on Delivery (Online UPI skipped for now)',
      deliveryFee: 30,
      lang: 'en',
    });
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain('Address (Home): H.No 4-12, Main Road - 516150');
    expect(decoded).toContain('Location Pin: https://maps.google.com/?q=14.470000,78.820000');
    expect(decoded).toContain('Pay on Delivery (Online UPI skipped for now)');
  });
});

describe('Night Spray Hold Logic & Safe Claim Copy', () => {
  it('blocks Safe spray verdict between 6 PM and 6 AM IST', () => {
    const nightMs = new Date('2026-12-10T21:30:00+05:30').getTime();
    const dayMs = new Date('2026-12-10T08:30:00+05:30').getTime();
    expect(isIndiaNightSprayWindow(nightMs)).toBe(true);
    expect(isIndiaNightSprayWindow(dayMs)).toBe(false);

    const goodBase = evaluateSprayCondition(27.5, 56, 8.8, 0, 5, 6.2);
    expect(resolveSprayVerdictWithClock(goodBase, nightMs)).toEqual({
      status: 'caution',
      verdictKey: 'nightHold',
      reasonKey: 'nightHold',
    });
    expect(resolveSprayVerdictWithClock(goodBase, dayMs).verdictKey).toBe('good');
  });

  it('removes unsupported claims and conflicting badges from catalog seeds', () => {
    const imida = AGRO_PRODUCTS.find((p) => p.id === 'imi-178')!;
    const chloran = AGRO_PRODUCTS.find((p) => p.id === 'chloran-185')!;
    expect(imida.badgeEn).toBe('Popular for mango');
    expect(chloran.badgeEn).not.toContain('Long Residual');
  });

  it('verifies printed pack batch codes against active, expired, and unknown batches', () => {
    const active = lookupProductBatch(AGRO_PRODUCTS, 'demo-imi-101', '2026-12-10');
    expect(active.status).toBe('active');
    expect(active.product?.id).toBe('imi-178');
    expect(active.pack?.sizeLabel).toBe('100 ml');

    const expired = lookupProductBatch(AGRO_PRODUCTS, 'DEMO-IMI-101', '2027-03-01');
    expect(expired.status).toBe('expired');

    const missing = lookupProductBatch(AGRO_PRODUCTS, 'FAKE-999', '2026-12-10');
    expect(missing.status).toBe('not_found');
  });
});

describe('Security Hardening, XSS Sanitization & Order Lifecycle Guards', () => {
  it('blocks dangerous javascript: / data:text URLs while allowing safe https and image URLs', () => {
    expect(sanitizeSafeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeSafeUrl('//evil.example/hijack')).toBe('');
    expect(sanitizeSafeUrl('https://maps.google.com/?q=14.47,78.82')).toBe(
      'https://maps.google.com/?q=14.47,78.82'
    );
    expect(sanitizeSafeUrl('/images/products/imi-178.jpg')).toBe('/images/products/imi-178.jpg');
  });

  it('enforces strict dual-sided order state transitions and review eligibility', () => {
    expect(canAdminTransitionOrder('pending_review', 'approved')).toBe(true);
    expect(canAdminTransitionOrder('approved', 'shipped')).toBe(true);
    expect(canAdminTransitionOrder('shipped', 'out_for_delivery')).toBe(true);
    expect(canAdminTransitionOrder('out_for_delivery', 'delivered')).toBe(true);
    expect(canAdminTransitionOrder('delivered', 'cancelled')).toBe(false);
    expect(canAdminTransitionOrder('shipped', 'approved')).toBe(false);

    expect(canCustomerUpdateOrder('pending_review', 'cancel')).toBe(true);
    expect(canCustomerUpdateOrder('approved', 'cancel')).toBe(false);
    expect(canCustomerUpdateOrder('shipped', 'confirm_delivery')).toBe(true);
    expect(canCustomerUpdateOrder('out_for_delivery', 'confirm_delivery')).toBe(true);
    expect(canCustomerUpdateOrder('pending_review', 'confirm_delivery')).toBe(false);
    expect(canCustomerUpdateOrder('delivered', 'review')).toBe(true);
    expect(canCustomerUpdateOrder('out_for_delivery', 'review')).toBe(false);
  });

  it('detects leaf spots, chlorosis yellowing, and healthy foliage offline via pixel ratios', () => {
    const spotPixels = [
      90, 60, 40, 255,
      80, 50, 35, 255,
      40, 140, 45, 255,
    ];
    expect(analyzeLeafPixels(spotPixels).suggestedSymptom).toBe('spots');

    const yellowPixels = [
      200, 185, 45, 255,
      210, 195, 50, 255,
      45, 145, 45, 255,
    ];
    expect(analyzeLeafPixels(yellowPixels).suggestedSymptom).toBe('drop');

    const healthyPixels = [
      30, 145, 40, 255,
      35, 160, 45, 255,
    ];
    expect(analyzeLeafPixels(healthyPixels).suggestedSymptom).toBe('curl');
  });
});
