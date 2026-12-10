/** Security helpers: protocol validation, PII scrubbing, order schema, and transition guards. */

export type OrderStatus =
  | 'pending_review'
  | 'approved'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface CustomerOrderItem {
  productId: string;
  nameEn: string;
  nameTe: string;
  sizeLabel: string;
  quantity: number;
  priceInr: number;
}

export interface CustomerOrderRecord {
  id: string;
  userId?: string;
  createdAt: string;
  updatedAt?: string;
  status: OrderStatus;
  fulfillment: 'cod' | 'pickup';
  farmerName: string;
  farmerPhone: string;
  village: string;
  houseAddress?: string;
  pincode?: string;
  addressTag?: 'Home' | 'Farm' | 'Other';
  mapPinUrl?: string;
  paymentStatus: string;
  subtotalInr: number;
  deliveryFee: number;
  totalPayable: number;
  whatsappUrl: string;
  items: CustomerOrderItem[];
  adminNote?: string;
  approvedAt?: string;
  shippedAt?: string;
  outForDeliveryAt?: string;
  deliveredAt?: string;
  customerRating?: number;
  customerReview?: string;
  reviewedAt?: string;
}

export interface PublicReviewRecord {
  id: string;
  userId: string;
  farmerFirstName: string;
  village: string;
  rating: number;
  comment: string;
  productNames: string[];
  createdAt: string;
}

export const ORDER_STATUS_FLOW: readonly OrderStatus[] = [
  'pending_review',
  'approved',
  'shipped',
  'out_for_delivery',
  'delivered',
];

const SAFE_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:']);

/** Prevent `javascript:` / unsafe scheme injection in dynamic URLs (`imageUrl`, map links, etc.). */
export function sanitizeSafeUrl(raw: string | undefined | null, fallback = ''): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    // Reject malformed URLs
  }
  return fallback;
}

/** Validate admin-transition legality from current status to target status. */
export function canAdminTransitionOrder(current: OrderStatus, next: OrderStatus): boolean {
  if (current === next) return false;
  if (next === 'cancelled') return current !== 'delivered';
  const curIdx = ORDER_STATUS_FLOW.indexOf(current);
  const nextIdx = ORDER_STATUS_FLOW.indexOf(next);
  return curIdx >= 0 && nextIdx > curIdx;
}

/** Validate whether a customer is permitted to submit a transition or rating on their own order. */
export function canCustomerUpdateOrder(
  current: OrderStatus,
  action: 'cancel' | 'confirm_delivery' | 'review'
): boolean {
  if (action === 'cancel') return current === 'pending_review';
  if (action === 'confirm_delivery') {
    return current === 'shipped' || current === 'out_for_delivery';
  }
  return current === 'delivered';
}

const LEGACY_PII_PREFIXES = [
  'annapurna_customer_profile_v1_',
  'annapurna_customer_orders_v1_',
];

/** Remove sensitive cached customer PII and legacy inventory dumps from browser localStorage. */
export function scrubSensitiveLocalStorage(options?: { clearCartAndVillage?: boolean }): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (LEGACY_PII_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.push('agro_shield_products_v1');
    if (options?.clearCartAndVillage) {
      keysToRemove.push('agro_shield_cart_v1', 'annapurna_last_village_v1');
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}
