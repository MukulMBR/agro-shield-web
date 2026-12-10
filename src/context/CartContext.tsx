import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { PRODUCT_IMAGES, type AgroProduct, type PackOption } from '../data/products';
import { useInventory } from './InventoryContext';
import { useCustomer } from './CustomerContext';
import { db, isFirebaseConfigured } from '../services/firebase';
import type { CartOrderLine } from '../utils/agroCalc';
import { getIndiaTodayYmd, isPackInStock } from '../utils/batchExpiry';
import { CartFlyOverlay, type FlyBallPayload } from '../components/CartFlyOverlay';

interface StoredCartTuple {
  productId: string;
  sizeLabel: string;
  quantity: number;
}

export function filterActiveCartLines(
  lines: CartOrderLine[],
  inventoryProducts: AgroProduct[],
  todayYmd: string = getIndiaTodayYmd()
): CartOrderLine[] {
  const productById = new Map(inventoryProducts.map((p) => [p.id, p]));
  return lines.filter((line) => {
    if (line.product.withdrawn) return false;
    const latestProd = productById.get(line.product.id);
    if (latestProd?.withdrawn) return false;
    const effectivePack =
      latestProd?.packs.find((pk) => pk.sizeLabel === line.pack.sizeLabel) ?? line.pack;
    return isPackInStock(effectivePack, todayYmd);
  });
}

interface CartContextValue {
  items: CartOrderLine[];
  totalCount: number;
  subtotalInr: number;
  addItem: (
    product: AgroProduct,
    pack: PackOption,
    quantity?: number,
    sourceEl?: HTMLElement | null
  ) => void;
  updateQty: (productId: string, sizeLabel: string, delta: number) => void;
  clearCart: () => void;
  recheckCart: () => number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { products, isAdmin } = useInventory();
  const { customerUser } = useCustomer();

  const [items, setItems] = useState<CartOrderLine[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [flyBalls, setFlyBalls] = useState<FlyBallPayload[]>([]);
  const ballIdRef = useRef(0);
  const activeUid = customerUser?.uid ?? null;
  const loadedUidRef = useRef<string | null>(null);

  const handleBallDone = useCallback((id: number) => {
    setFlyBalls((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const launchVolleyballFly = useCallback(
    (sourceEl: HTMLElement | null | undefined, product: AgroProduct) => {
      if (typeof window === 'undefined' || !sourceEl) return;
      if (document.documentElement.dataset.lowData === 'true') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      const sRect = sourceEl.getBoundingClientRect();
      if (sRect.width === 0 && sRect.height === 0) return;

      const startX = sRect.left + sRect.width / 2;
      const startY = sRect.top + sRect.height / 2;
      const imgUrl = product.imageUrl || PRODUCT_IMAGES[product.id];

      requestAnimationFrame(() => {
        const targets = Array.from(
          document.querySelectorAll<HTMLElement>('[data-cart-target="true"]')
        );
        const visibleEl = targets.find((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        const tRect = visibleEl ? visibleEl.getBoundingClientRect() : null;

        const endX = tRect
          ? tRect.width > 200
            ? tRect.left + 32
            : tRect.left + tRect.width / 2
          : window.innerWidth < 900
          ? window.innerWidth / 2
          : window.innerWidth - 64;

        const endY = tRect
          ? tRect.top + tRect.height / 2
          : window.innerWidth < 900
          ? window.innerHeight - 104
          : 72;

        const id = ++ballIdRef.current;
        setFlyBalls((prev) => [...prev, { id, startX, startY, endX, endY, imageUrl: imgUrl }]);
      });
    },
    []
  );

  // Isolate cart strictly per authenticated UID: clear on logout / account switch & hydrate from customer's Firestore cart
  useEffect(() => {
    // Wipe legacy unscoped localStorage cart so accounts never bleed into each other
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('agro_shield_cart_v1');
      } catch {
        // Ignore storage access errors
      }
    }

    let cancelled = false;
    loadedUidRef.current = null;

    if (!activeUid || isAdmin) {
      setItems([]);
      setIsCartOpen(false);
      loadedUidRef.current = activeUid;
      return;
    }

    // Clear previous user's items immediately before async load
    setItems([]);

    const hydrateUidCart = async () => {
      if (isFirebaseConfigured && db) {
        try {
          const snap = await getDoc(doc(db, 'customers', activeUid));
          if (cancelled) return;
          if (snap.exists()) {
            const rawList = (snap.data() as { cartItems?: StoredCartTuple[] }).cartItems;
            if (Array.isArray(rawList)) {
              const restored: CartOrderLine[] = [];
              for (const row of rawList) {
                const prod = products.find((p) => p.id === row.productId);
                const pk = prod?.packs.find((p) => p.sizeLabel === row.sizeLabel);
                if (prod && pk && row.quantity > 0) {
                  restored.push({ product: prod, pack: pk, quantity: Math.min(100, row.quantity) });
                }
              }
              setItems(filterActiveCartLines(restored, products, getIndiaTodayYmd()));
            }
          }
        } catch {
          // Ignore transient offline read
        }
      }
      if (!cancelled) {
        loadedUidRef.current = activeUid;
      }
    };

    void hydrateUidCart();
    return () => {
      cancelled = true;
    };
  }, [activeUid, isAdmin, products]);

  // Listen to Cart unlock after Login Please modal
  useEffect(() => {
    const onUnlock = () => {
      if (!isAdmin) setIsCartOpen(true);
    };
    window.addEventListener('agro:cart-unlocked', onUnlock);
    return () => window.removeEventListener('agro:cart-unlocked', onUnlock);
  }, [isAdmin]);

  // Strip withdrawn or batch-expired items automatically
  useEffect(() => {
    const today = getIndiaTodayYmd();
    setItems((prev) => {
      const filtered = filterActiveCartLines(prev, products, today);
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [products]);

  // Persist user's cart strictly under their own Firestore profile (`customers/{uid}.cartItems`)
  useEffect(() => {
    if (!activeUid || isAdmin || loadedUidRef.current !== activeUid) return;
    if (!isFirebaseConfigured || !db) return;

    const compact: StoredCartTuple[] = items.map((line) => ({
      productId: line.product.id,
      sizeLabel: line.pack.sizeLabel,
      quantity: Math.min(100, Math.max(1, line.quantity)),
    }));
    void setDoc(doc(db, 'customers', activeUid), { cartItems: compact }, { merge: true }).catch(
      () => {
        // Ignore transient offline save error
      }
    );
  }, [items, activeUid, isAdmin]);

  const visibleItems = useMemo(
    () => (isAdmin ? [] : filterActiveCartLines(items, products, getIndiaTodayYmd())),
    [items, products, isAdmin]
  );

  const recheckCart = (): number => {
    const today = getIndiaTodayYmd();
    const valid = filterActiveCartLines(items, products, today);
    const removedCount = items.length - valid.length;
    if (removedCount > 0) {
      setItems(valid);
    }
    return removedCount;
  };

  const addItem = (
    product: AgroProduct,
    pack: PackOption,
    quantity = 1,
    sourceEl?: HTMLElement | null
  ) => {
    if (isAdmin) return;
    const today = getIndiaTodayYmd();
    if (product.withdrawn) return;
    const latest = products.find((p) => p.id === product.id);
    if (latest?.withdrawn) return;
    const effectivePack =
      latest?.packs.find((pk) => pk.sizeLabel === pack.sizeLabel) ?? pack;
    if (!isPackInStock(effectivePack, today)) return;

    launchVolleyballFly(sourceEl, latest || product);

    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.product.id === product.id && i.pack.sizeLabel === pack.sizeLabel
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { product, pack, quantity }];
    });
  };

  const updateQty = (productId: string, sizeLabel: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.product.id === productId && i.pack.sizeLabel === sizeLabel
            ? { ...i, quantity: i.quantity + delta }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const clearCart = () => setItems([]);

  const totalCount = visibleItems.reduce((acc, i) => acc + i.quantity, 0);
  const subtotalInr = visibleItems.reduce((acc, i) => acc + i.pack.priceInr * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items: visibleItems,
        totalCount,
        subtotalInr,
        addItem,
        updateQty,
        clearCart,
        recheckCart,
        isCartOpen: isAdmin ? false : isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
      <CartFlyOverlay balls={flyBalls} onComplete={handleBallDone} />
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
