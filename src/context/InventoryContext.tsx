import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { AGRO_PRODUCTS, PRODUCT_IMAGES, type AgroProduct } from '../data/products';
import {
  auth,
  db,
  storage,
  isFirebaseConfigured,
  isAuthorizedAdminEmail,
} from '../services/firebase';
import {
  canAdminTransitionOrder,
  sanitizeSafeUrl,
  scrubSensitiveLocalStorage,
  type CustomerOrderRecord,
  type OrderStatus,
} from '../utils/security';

const LOCAL_STORAGE_KEY = 'agro_shield_products_v1';
const LOCAL_PHONE_KEY = 'agro_shield_shop_phone_v1';
const LOCAL_ADMIN_KEY = 'agro_shield_local_admin_unlocked';
const DEFAULT_PHONE_10 = '8919866652';

export function normalizeIndiaPhone10(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function formatIndiaPhone10(phone10: string): string {
  const clean = normalizeIndiaPhone10(phone10);
  if (clean.length === 10) {
    return `${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return clean || `${DEFAULT_PHONE_10.slice(0, 5)} ${DEFAULT_PHONE_10.slice(5)}`;
}

function withDefaultImages(list: AgroProduct[]): AgroProduct[] {
  const seedById = new Map(AGRO_PRODUCTS.map((p) => [p.id, p]));
  return list.map((p) => {
    const seed = seedById.get(p.id);
    const cleanedNameEn =
      p.id === 'chloran-185' && /Coragen-Grade Shield/i.test(p.nameEn) && seed
        ? seed.nameEn
        : p.nameEn;
    const cleanedNameTe =
      p.id === 'chloran-185' && /కోరాజెన్-గ్రేడ్/i.test(p.nameTe) && seed
        ? seed.nameTe
        : p.nameTe;
    const hasLegacySafety = /Zero residue|pollinator-safe|beneficial earthworms/i.test(
      p.safetyNoteEn
    );
    const cleanedCode = /verified standard|botanical registered|fco grade/i.test(p.cibrcCode || '')
      ? seed?.cibrcCode ?? ''
      : p.cibrcCode;

    return {
      ...p,
      nameEn: cleanedNameEn,
      nameTe: cleanedNameTe,
      cibrcCode: cleanedCode,
      safetyNoteEn: hasLegacySafety && seed ? seed.safetyNoteEn : p.safetyNoteEn,
      safetyNoteTe: hasLegacySafety && seed ? seed.safetyNoteTe : p.safetyNoteTe,
      badgeEn:
        p.badgeEn === 'Zero-Residue Organic' && seed ? seed.badgeEn : p.badgeEn,
      imageUrl: p.imageUrl || PRODUCT_IMAGES[p.id],
      packs: p.packs.map((pk) => {
        if (pk.batches !== undefined) return pk;
        const seedPack = seed?.packs.find((sp) => sp.sizeLabel === pk.sizeLabel);
        return seedPack?.batches ? { ...pk, batches: seedPack.batches } : pk;
      }),
    };
  });
}

export function filterActiveProducts(list: AgroProduct[]): AgroProduct[] {
  return list.filter((p) => !p.withdrawn);
}

interface InventoryContextValue {
  products: AgroProduct[];
  activeProducts: AgroProduct[];
  shopPhone: string;
  formattedPhone: string;
  whatsappDigits: string;
  updateShopPhone: (rawPhone: string) => Promise<void>;
  resetShopPhone: () => Promise<void>;
  isLoading: boolean;
  syncMode: 'firebase' | 'local';
  firebaseUser: User | null;
  isAdmin: boolean;
  isAdminOpen: boolean;
  setIsAdminOpen: (open: boolean) => void;
  unlockLocalAdmin: () => void;
  lockLocalAdmin: () => void;
  saveProduct: (product: AgroProduct) => Promise<void>;
  removeProduct: (productId: string) => Promise<void>;
  togglePackStock: (productId: string, sizeLabel: string) => Promise<void>;
  toggleBatchFinished: (productId: string, sizeLabel: string, batchId: string) => Promise<void>;
  toggleProductWithdrawn: (productId: string) => Promise<void>;
  uploadProductPhoto: (file: File, productId: string) => Promise<string>;
  seedInitialToFirestore: () => Promise<void>;
  resetLocalDefaults: () => void;
  allOrders: CustomerOrderRecord[];
  updateOrderStatusByAdmin: (
    orderId: string,
    nextStatus: OrderStatus,
    adminNote?: string
  ) => Promise<void>;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<AgroProduct[]>(() => {
    if (!isFirebaseConfigured && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AgroProduct[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            return withDefaultImages(parsed);
          }
        }
      } catch {
        // Fallback cleanly to defaults
      }
    }
    return withDefaultImages(AGRO_PRODUCTS);
  });

  const [shopPhone, setShopPhone] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(LOCAL_PHONE_KEY);
        if (stored) {
          const clean = normalizeIndiaPhone10(stored);
          if (clean.length === 10) return clean;
        }
      } catch {
        // ignore storage errors
      }
    }
    return DEFAULT_PHONE_10;
  });

  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localAdminUnlocked, setLocalAdminUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(LOCAL_ADMIN_KEY) === 'true';
  });
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [allOrders, setAllOrders] = useState<CustomerOrderRecord[]>([]);

  // Scrub legacy plaintext PII or inventory dumps from localStorage whenever running on live Firebase
  useEffect(() => {
    if (isFirebaseConfigured) {
      scrubSensitiveLocalStorage();
    }
  }, []);

  // Auth listener when Firebase is configured
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    return () => unsub();
  }, []);

  const isAdmin = isFirebaseConfigured
    ? Boolean(firebaseUser?.emailVerified && isAuthorizedAdminEmail(firebaseUser?.email))
    : localAdminUnlocked;

  // Real-time admin subscription to ALL customer orders (only active for verified admin)
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !isAdmin) {
      setAllOrders([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({
            ...(d.data() as CustomerOrderRecord),
            status: ((d.data() as Partial<CustomerOrderRecord>).status || 'pending_review') as OrderStatus,
          }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setAllOrders(rows);
      },
      () => {
        setAllOrders([]);
      }
    );
    return () => unsub();
  }, [isAdmin]);

  // Real-time Firestore listener when Firebase is configured
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const colRef = collection(db, 'products');
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        if (!snap.empty) {
          const docs = snap.docs.map((d) => d.data() as AgroProduct);
          setProducts(withDefaultImages(docs));
        } else {
          setProducts(withDefaultImages(AGRO_PRODUCTS));
        }
        setIsLoading(false);
      },
      () => {
        setIsLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Real-time Firestore storefront contact listener
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const settingsRef = doc(db, 'settings', 'storefront');
    const unsub = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { shopPhone?: string };
          if (data.shopPhone) {
            const clean = normalizeIndiaPhone10(data.shopPhone);
            if (clean.length === 10) setShopPhone(clean);
          }
        }
      },
      () => {
        // Ignore if Firestore rules don't include settings yet
      }
    );
    return () => unsub();
  }, []);

  // Persist local preview edits & phone number
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_PHONE_KEY, shopPhone);
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [shopPhone]);
  useEffect(() => {
    if (!isFirebaseConfigured && typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(products));
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [products]);

  const unlockLocalAdmin = () => {
    setLocalAdminUnlocked(true);
    sessionStorage.setItem(LOCAL_ADMIN_KEY, 'true');
  };

  const lockLocalAdmin = () => {
    setLocalAdminUnlocked(false);
    sessionStorage.removeItem(LOCAL_ADMIN_KEY);
  };

  const saveProduct = async (product: AgroProduct) => {
    const cleanProduct: AgroProduct = {
      ...product,
      imageUrl:
        sanitizeSafeUrl(product.imageUrl) ||
        PRODUCT_IMAGES[product.id] ||
        '/images/products/imi-178.jpg',
    };
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'products', cleanProduct.id), cleanProduct);
    } else {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === cleanProduct.id);
        return exists
          ? prev.map((p) => (p.id === cleanProduct.id ? cleanProduct : p))
          : [cleanProduct, ...prev];
      });
    }
  };

  const removeProduct = async (productId: string) => {
    if (isFirebaseConfigured && db) {
      await deleteDoc(doc(db, 'products', productId));
    } else {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    }
  };

  const togglePackStock = async (productId: string, sizeLabel: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const updated: AgroProduct = {
      ...target,
      packs: target.packs.map((pk) =>
        pk.sizeLabel === sizeLabel ? { ...pk, inStock: !pk.inStock } : pk
      ),
    };
    await saveProduct(updated);
  };

  const toggleProductWithdrawn = async (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    await saveProduct({
      ...target,
      withdrawn: !target.withdrawn,
    });
  };

  const toggleBatchFinished = async (
    productId: string,
    sizeLabel: string,
    batchId: string
  ) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const updated: AgroProduct = {
      ...target,
      packs: target.packs.map((pk) => {
        if (pk.sizeLabel !== sizeLabel || !pk.batches) return pk;
        return {
          ...pk,
          batches: pk.batches.map((b) =>
            b.id === batchId ? { ...b, finished: !b.finished } : b
          ),
        };
      }),
    };
    await saveProduct(updated);
  };

  const uploadProductPhoto = async (file: File, productId: string): Promise<string> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('Only image files are permitted.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image size must be 5 MB or less.');
    }
    if (isFirebaseConfigured && storage) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageRef = ref(storage, `products/${productId}-${Date.now()}-${safeName}`);
      await uploadBytes(storageRef, file);
      return await getDownloadURL(storageRef);
    }
    // Local preview: read as compressed Data URL
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  };

  const seedInitialToFirestore = async () => {
    if (!isFirebaseConfigured || !db) return;
    const batch = writeBatch(db);
    for (const p of withDefaultImages(AGRO_PRODUCTS)) {
      batch.set(doc(db, 'products', p.id), p);
    }
    await batch.commit();
  };

  const updateShopPhone = async (rawPhone: string) => {
    const clean = normalizeIndiaPhone10(rawPhone);
    if (clean.length !== 10) {
      throw new Error('Please enter a valid 10-digit Indian mobile number.');
    }
    setShopPhone(clean);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_PHONE_KEY, clean);
      } catch {
        // ignore
      }
    }
    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'settings', 'storefront'), { shopPhone: clean }, { merge: true });
      } catch {
        // Keep local update working even if Firestore settings rule is pending
      }
    }
  };

  const resetShopPhone = async () => {
    await updateShopPhone(DEFAULT_PHONE_10);
  };

  const resetLocalDefaults = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
    setProducts(withDefaultImages(AGRO_PRODUCTS));
  };

  const updateOrderStatusByAdmin = async (
    orderId: string,
    nextStatus: OrderStatus,
    adminNote?: string
  ) => {
    if (!isAdmin) {
      throw new Error('Unauthorized: Admin verification required.');
    }
    const existing = allOrders.find((o) => o.id === orderId);
    if (existing && !canAdminTransitionOrder(existing.status, nextStatus)) {
      throw new Error(`Invalid transition from ${existing.status} to ${nextStatus}.`);
    }

    const nowIso = new Date().toISOString();
    const patch: Partial<CustomerOrderRecord> = {
      status: nextStatus,
      updatedAt: nowIso,
    };
    if (adminNote !== undefined) patch.adminNote = adminNote.trim();
    if (nextStatus === 'approved') patch.approvedAt = nowIso;
    if (nextStatus === 'shipped') patch.shippedAt = nowIso;
    if (nextStatus === 'out_for_delivery') patch.outForDeliveryAt = nowIso;
    if (nextStatus === 'delivered') patch.deliveredAt = nowIso;

    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, 'orders', orderId), patch);
    } else {
      setAllOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...patch } : o))
      );
    }
  };

  const activeProducts = filterActiveProducts(products);

  return (
    <InventoryContext.Provider
      value={{
        products,
        activeProducts,
        shopPhone,
        formattedPhone: formatIndiaPhone10(shopPhone),
        whatsappDigits: `91${shopPhone}`,
        updateShopPhone,
        resetShopPhone,
        isLoading,
        syncMode: isFirebaseConfigured ? 'firebase' : 'local',
        firebaseUser,
        isAdmin,
        isAdminOpen,
        setIsAdminOpen,
        unlockLocalAdmin,
        lockLocalAdmin,
        saveProduct,
        removeProduct,
        togglePackStock,
        toggleBatchFinished,
        toggleProductWithdrawn,
        uploadProductPhoto,
        seedInitialToFirestore,
        resetLocalDefaults,
        allOrders,
        updateOrderStatusByAdmin,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used inside InventoryProvider');
  return ctx;
}
