import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PRODUCT_IMAGES, type AgroProduct, type PackOption } from '../data/products';
import { useInventory } from './InventoryContext';
import type { CartOrderLine } from '../utils/agroCalc';
import { getIndiaTodayYmd, isPackInStock } from '../utils/batchExpiry';
import { CartFlyOverlay, type FlyBallPayload } from '../components/CartFlyOverlay';

const CART_STORAGE_KEY = 'agro_shield_cart_v1';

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
  const { products } = useInventory();

  const [items, setItems] = useState<CartOrderLine[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartOrderLine[];
        if (Array.isArray(parsed)) {
          return filterActiveCartLines(parsed, products, getIndiaTodayYmd());
        }
      }
    } catch {
      // Ignore invalid saved cart JSON
    }
    return [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [flyBalls, setFlyBalls] = useState<FlyBallPayload[]>([]);
  const ballIdRef = useRef(0);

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

      // Run next frame so newly mounted mobile bottom Cart pill is measurable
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
            ? tRect.left + 32 // Mobile bottom cart bar's bag icon side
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

  useEffect(() => {
    const onUnlock = () => setIsCartOpen(true);
    window.addEventListener('agro:cart-unlocked', onUnlock);
    return () => window.removeEventListener('agro:cart-unlocked', onUnlock);
  }, []);

  // Immediately strip any withdrawn or batch-expired product from saved or active cart
  useEffect(() => {
    const today = getIndiaTodayYmd();
    setItems((prev) => {
      const filtered = filterActiveCartLines(prev, products, today);
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [products]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const safe = filterActiveCartLines(items, products, getIndiaTodayYmd());
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota issues
    }
  }, [items, products]);

  const visibleItems = useMemo(
    () => filterActiveCartLines(items, products, getIndiaTodayYmd()),
    [items, products]
  );

  const recheckCart = (): number => {
    const today = getIndiaTodayYmd();
    let baseLines = items;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CartOrderLine[];
          if (Array.isArray(parsed) && parsed.length > baseLines.length) {
            baseLines = parsed;
          }
        }
      } catch {
        // Fallback to state items
      }
    }
    const valid = filterActiveCartLines(baseLines, products, today);
    const removedCount = baseLines.length - valid.length;
    if (removedCount > 0 || valid.length !== items.length) {
      setItems(valid);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(valid));
        } catch {
          // ignore
        }
      }
    }
    return removedCount;
  };

  const addItem = (
    product: AgroProduct,
    pack: PackOption,
    quantity = 1,
    sourceEl?: HTMLElement | null
  ) => {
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
        isCartOpen,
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
