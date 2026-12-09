import type { AgroProduct, BatchEntry, PackOption } from '../data/products';

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Formats a YYYY-MM-DD expiry date as "10 Feb 2027".
 */
export function formatExpiryDate(ymd: string): string {
  if (!YMD_REGEX.test(ymd)) return ymd;
  const [y, m, d] = ymd.split('-').map(Number);
  const mon = MONTHS_SHORT[m - 1];
  if (!mon) return ymd;
  return `${String(d).padStart(2, '0')} ${mon} ${y}`;
}

/**
 * Shows "CIB&RC Verified" ONLY when a real registration number (containing digits)
 * is entered in Admin, and NEVER for micronutrients or fertilisers.
 */
export function hasVerifiedCibrcRegistration(product: AgroProduct): boolean {
  const haystack = `${product.nameEn} ${product.activeIngredientEn} ${product.cibrcCode}`;
  if (
    product.id === 'chelated-micro' ||
    /(micronutrient|fertili[sz]er|\bfco\b)/i.test(haystack)
  ) {
    return false;
  }
  const code = (product.cibrcCode || '').trim();
  if (!code || !/\d/.test(code)) return false;
  if (/verified standard|botanical registered|pending|placeholder/i.test(code)) {
    return false;
  }
  return true;
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in India Standard Time (Asia/Kolkata).
 */
export function getIndiaTodayYmd(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Adds a number of calendar days to a YYYY-MM-DD string using UTC date math.
 */
export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isValidYmd(ymd: string): boolean {
  return YMD_REGEX.test(ymd);
}

/**
 * A batch is expired once today's India date is strictly past its expiryDate.
 * Through expiryDate itself (expiryDate === todayYmd), it is NOT expired.
 */
export function isBatchExpired(
  batch: BatchEntry,
  todayYmd: string = getIndiaTodayYmd()
): boolean {
  if (!isValidYmd(batch.expiryDate)) return false;
  return batch.expiryDate < todayYmd;
}

/**
 * A batch is sellable only if it is not finished, has a valid YYYY-MM-DD date,
 * and expires today or later in India time.
 */
export function isBatchSellable(
  batch: BatchEntry,
  todayYmd: string = getIndiaTodayYmd()
): boolean {
  if (batch.finished) return false;
  if (!isValidYmd(batch.expiryDate)) return false;
  return batch.expiryDate >= todayYmd;
}

/**
 * Returns the earliest-expiring sellable batch for a pack ("Sell first"), or null.
 */
export function getSellFirstBatch(
  pack: PackOption,
  todayYmd: string = getIndiaTodayYmd()
): BatchEntry | null {
  if (!pack.batches || pack.batches.length === 0) return null;
  const sellable = pack.batches
    .filter((b) => isBatchSellable(b, todayYmd))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  return sellable[0] ?? null;
}

/**
 * Effective pack availability:
 * - Manual toggle `pack.inStock` must be true.
 * - If the pack has batches, at least one batch must be unexpired and not finished.
 * - If the pack has no batches, falls back to manual `pack.inStock`.
 */
export function isPackInStock(
  pack: PackOption,
  todayYmd: string = getIndiaTodayYmd()
): boolean {
  if (!pack.inStock) return false;
  if (!pack.batches || pack.batches.length === 0) return true;
  return pack.batches.some((b) => isBatchSellable(b, todayYmd));
}

export function hasProductSellablePack(
  product: AgroProduct,
  todayYmd: string = getIndiaTodayYmd()
): boolean {
  if (product.withdrawn) return false;
  return product.packs.some((pk) => isPackInStock(pk, todayYmd));
}

export interface ExpiryBatchRow {
  product: AgroProduct;
  pack: PackOption;
  batch: BatchEntry;
  sellFirstBatchId: string | null;
  isSellFirst: boolean;
}

export interface MissingBatchRow {
  product: AgroProduct;
  pack: PackOption;
}

export interface AdminExpiryReport {
  expired: ExpiryBatchRow[];
  within90Days: ExpiryBatchRow[];
  batchMissing: MissingBatchRow[];
}

/**
 * Groups inventory batches into Expired, Within 90 days, and Batch missing for Admin view.
 */
export function buildAdminExpiryReport(
  products: AgroProduct[],
  todayYmd: string = getIndiaTodayYmd()
): AdminExpiryReport {
  const cutoff90 = addDaysYmd(todayYmd, 90);
  const expired: ExpiryBatchRow[] = [];
  const within90Days: ExpiryBatchRow[] = [];
  const batchMissing: MissingBatchRow[] = [];

  for (const product of products) {
    for (const pack of product.packs) {
      const batches = pack.batches || [];
      if (batches.length === 0) {
        batchMissing.push({ product, pack });
        continue;
      }

      const sellFirst = getSellFirstBatch(pack, todayYmd);
      const sellFirstBatchId = sellFirst?.id ?? null;

      for (const batch of batches) {
        if (batch.finished) continue;
        if (!isValidYmd(batch.expiryDate)) continue;

        if (batch.expiryDate < todayYmd) {
          expired.push({
            product,
            pack,
            batch,
            sellFirstBatchId,
            isSellFirst: false,
          });
        } else if (batch.expiryDate <= cutoff90) {
          within90Days.push({
            product,
            pack,
            batch,
            sellFirstBatchId,
            isSellFirst: sellFirstBatchId === batch.id,
          });
        }
      }
    }
  }

  expired.sort((a, b) => a.batch.expiryDate.localeCompare(b.batch.expiryDate));
  within90Days.sort((a, b) => a.batch.expiryDate.localeCompare(b.batch.expiryDate));

  return { expired, within90Days, batchMissing };
}
