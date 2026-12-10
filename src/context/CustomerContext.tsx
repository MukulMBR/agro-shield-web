import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  isAuthorizedAdminEmail,
  isValidIndianMobile10,
  logoutCustomer,
  normalizeIndianMobile10,
} from '../services/firebase';
import {
  CartFlyOverlay,
  createParabolicFlyPayload,
  type FlyBallPayload,
} from '../components/CartFlyOverlay';

export type CustomerAuthMethod = 'phone' | 'google' | 'email';

export interface CustomerProfile {
  uid: string;
  name: string;
  phone: string;
  email?: string;
  village?: string;
  authMethod: CustomerAuthMethod;
  updatedAt: string;
}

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
  createdAt: string;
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
}

const CUSTOMER_STORAGE_PREFIX = 'annapurna_customer_profile_v1_';
const ORDERS_STORAGE_PREFIX = 'annapurna_customer_orders_v1_';
const LOW_DATA_KEY = 'annapurna_low_data_v1';

function readCachedOrders(uid: string): CustomerOrderRecord[] {
  try {
    const raw = localStorage.getItem(`${ORDERS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomerOrderRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedOrders(uid: string, list: CustomerOrderRecord[]) {
  try {
    localStorage.setItem(`${ORDERS_STORAGE_PREFIX}${uid}`, JSON.stringify(list.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

function readCachedProfile(uid: string): CustomerProfile | null {
  try {
    const raw = localStorage.getItem(`${CUSTOMER_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomerProfile;
    if (parsed && parsed.uid === uid) return parsed;
  } catch {
    // Ignore malformed localStorage cache
  }
  return null;
}

function writeCachedProfile(profile: CustomerProfile) {
  try {
    localStorage.setItem(`${CUSTOMER_STORAGE_PREFIX}${profile.uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function inferAuthMethod(user: User): CustomerAuthMethod {
  const providerId = user.providerData[0]?.providerId;
  if (providerId === 'phone' || user.phoneNumber) return 'phone';
  if (providerId === 'google.com') return 'google';
  return 'email';
}

interface CustomerContextValue {
  customerUser: User | null;
  profile: CustomerProfile | null;
  isLoading: boolean;
  isVerifiedCustomer: boolean;
  needsMandatoryMobile: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authPromptReason: 'default' | 'cart';
  openAuthModal: (reason?: 'default' | 'cart') => void;
  cartLockPromptOpen: boolean;
  setCartLockPromptOpen: (open: boolean) => void;
  orders: CustomerOrderRecord[];
  recordOrder: (order: CustomerOrderRecord) => Promise<void>;
  lowDataMode: boolean;
  setLowDataMode: (next: boolean) => void;
  saveCustomerProfile: (
    data: {
      name: string;
      phone: string;
      village?: string;
      authMethod?: CustomerAuthMethod;
    },
    sourceEl?: HTMLElement | null
  ) => Promise<CustomerProfile>;
  syncAfterLogin: (user: User, authMethod: CustomerAuthMethod) => Promise<CustomerProfile | null>;
  launchAccountFly: (sourceEl?: HTMLElement | null) => void;
  signOutCustomer: () => Promise<void>;
}

const CustomerContext = createContext<CustomerContextValue | undefined>(undefined);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [customerUser, setCustomerUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(auth));
  const [isAuthModalOpen, setIsAuthModalOpenState] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<'default' | 'cart'>('default');
  const [cartLockPromptOpen, setCartLockPromptOpen] = useState(false);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [lowDataMode, setLowDataMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOW_DATA_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [flyBalls, setFlyBalls] = useState<FlyBallPayload[]>([]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.lowData = lowDataMode ? 'true' : 'false';
    try {
      localStorage.setItem(LOW_DATA_KEY, String(lowDataMode));
    } catch {
      // Ignore storage quota errors
    }
  }, [lowDataMode]);

  const setIsAuthModalOpen = useCallback((open: boolean) => {
    setIsAuthModalOpenState(open);
    if (!open) setAuthPromptReason('default');
  }, []);

  const openAuthModal = useCallback((reason: 'default' | 'cart' = 'default') => {
    setAuthPromptReason(reason);
    setCartLockPromptOpen(false);
    setIsAuthModalOpenState(true);
  }, []);

  const launchAccountFly = useCallback(
    (sourceEl?: HTMLElement | null) => {
      if (lowDataMode) return;
      const payload = createParabolicFlyPayload(sourceEl, '[data-account-target="true"]', {
        variant: 'account',
      });
      if (payload) {
        setFlyBalls((prev) => [...prev, payload]);
      }
    },
    [lowDataMode]
  );

  const handleFlyDone = useCallback((id: number) => {
    setFlyBalls((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const fetchAndMergeProfile = useCallback(async (user: User, preferredMethod?: CustomerAuthMethod) => {
    const cached = readCachedProfile(user.uid);
    const phoneFromAuth = normalizeIndianMobile10(user.phoneNumber || '');
    let remote: Partial<CustomerProfile> | null = null;

    if (db) {
      try {
        const snap = await getDoc(doc(db, 'customers', user.uid));
        if (snap.exists()) {
          remote = snap.data() as Partial<CustomerProfile>;
        }
      } catch {
        // Fallback smoothly to cached profile / Firebase Auth claims
      }
    }

    const bestPhone = normalizeIndianMobile10(
      remote?.phone || cached?.phone || phoneFromAuth || ''
    );
    const merged: CustomerProfile = {
      uid: user.uid,
      name: remote?.name || cached?.name || user.displayName || '',
      phone: bestPhone,
      email: remote?.email || cached?.email || user.email || undefined,
      village: remote?.village || cached?.village || '',
      authMethod: remote?.authMethod || preferredMethod || cached?.authMethod || inferAuthMethod(user),
      updatedAt: remote?.updatedAt || cached?.updatedAt || new Date().toISOString(),
    };

    if (db && phoneFromAuth && isValidIndianMobile10(phoneFromAuth) && remote?.phone !== phoneFromAuth) {
      try {
        await setDoc(doc(db, 'customers', user.uid), merged, { merge: true });
      } catch {
        // Keep local state usable even if Firestore write fails offline
      }
    }

    if (isValidIndianMobile10(merged.phone) || merged.name) {
      writeCachedProfile(merged);
    }

    setProfile(merged);
    return merged;
  }, []);

  useEffect(() => {
    if (!auth) {
      setIsLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setCustomerUser(user);
      if (!user) {
        setProfile(null);
        setOrders([]);
        setIsLoading(false);
        return;
      }
      await fetchAndMergeProfile(user);

      // Load customer order history from Firestore + local cache
      const cachedOrders = readCachedOrders(user.uid);
      if (db) {
        try {
          const snap = await getDocs(collection(db, 'customers', user.uid, 'orders'));
          const remoteOrders = snap.docs.map((d) => d.data() as CustomerOrderRecord);
          const mergedMap = new Map<string, CustomerOrderRecord>();
          [...cachedOrders, ...remoteOrders].forEach((o) => {
            if (o?.id) mergedMap.set(o.id, o);
          });
          const sorted = Array.from(mergedMap.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          );
          writeCachedOrders(user.uid, sorted);
          setOrders(sorted);
        } catch {
          setOrders(cachedOrders);
        }
      } else {
        setOrders(cachedOrders);
      }

      setIsLoading(false);
    });

    return () => unsub();
  }, [fetchAndMergeProfile]);

  const syncAfterLogin = useCallback(
    async (user: User, authMethod: CustomerAuthMethod) => {
      setCustomerUser(user);
      return fetchAndMergeProfile(user, authMethod);
    },
    [fetchAndMergeProfile]
  );

  const saveCustomerProfile = useCallback(
    async (
      data: {
        name: string;
        phone: string;
        village?: string;
        authMethod?: CustomerAuthMethod;
      },
      sourceEl?: HTMLElement | null
    ) => {
      const currentUser = auth?.currentUser || customerUser;
      if (!currentUser) {
        throw new Error('Please sign in first.');
      }

      const clean10 = normalizeIndianMobile10(data.phone);
      if (!isValidIndianMobile10(clean10)) {
        throw new Error('Please enter a valid 10-digit Indian mobile number.');
      }

      const nextProfile: CustomerProfile = {
        uid: currentUser.uid,
        name: data.name.trim() || currentUser.displayName || '',
        phone: clean10,
        email: currentUser.email || profile?.email,
        village: data.village?.trim() || '',
        authMethod: data.authMethod || profile?.authMethod || inferAuthMethod(currentUser),
        updatedAt: new Date().toISOString(),
      };

      writeCachedProfile(nextProfile);
      setProfile(nextProfile);

      if (db) {
        try {
          await setDoc(doc(db, 'customers', currentUser.uid), nextProfile, { merge: true });
        } catch {
          // Local profile stays saved so order checkout isn't blocked
        }
      }

      launchAccountFly(sourceEl);
      return nextProfile;
    },
    [customerUser, launchAccountFly, profile]
  );

  const recordOrder = useCallback(
    async (order: CustomerOrderRecord) => {
      const uid = auth?.currentUser?.uid || customerUser?.uid;
      if (!uid) return;
      setOrders((prev) => {
        const next = [order, ...prev.filter((o) => o.id !== order.id)];
        writeCachedOrders(uid, next);
        return next;
      });
      if (db) {
        try {
          await setDoc(doc(db, 'customers', uid, 'orders', order.id), order, { merge: true });
        } catch {
          // Local cache keeps order history available offline
        }
      }
    },
    [customerUser]
  );

  const signOutCustomer = useCallback(async () => {
    await logoutCustomer();
    setCustomerUser(null);
    setProfile(null);
    setOrders([]);
  }, []);

  const hasValidMobile = Boolean(profile?.phone && isValidIndianMobile10(profile.phone));
  const isVerifiedCustomer = Boolean(customerUser && hasValidMobile);
  const needsMandatoryMobile = Boolean(
    customerUser && !hasValidMobile && !isAuthorizedAdminEmail(customerUser.email)
  );

  const value = useMemo(
    () => ({
      customerUser,
      profile,
      isLoading,
      isVerifiedCustomer,
      needsMandatoryMobile,
      isAuthModalOpen,
      setIsAuthModalOpen,
      authPromptReason,
      openAuthModal,
      cartLockPromptOpen,
      setCartLockPromptOpen,
      orders,
      recordOrder,
      lowDataMode,
      setLowDataMode,
      saveCustomerProfile,
      syncAfterLogin,
      launchAccountFly,
      signOutCustomer,
    }),
    [
      customerUser,
      profile,
      isLoading,
      isVerifiedCustomer,
      needsMandatoryMobile,
      isAuthModalOpen,
      setIsAuthModalOpen,
      authPromptReason,
      openAuthModal,
      cartLockPromptOpen,
      orders,
      recordOrder,
      lowDataMode,
      saveCustomerProfile,
      syncAfterLogin,
      launchAccountFly,
      signOutCustomer,
    ]
  );

  return (
    <CustomerContext.Provider value={value}>
      {children}
      <CartFlyOverlay balls={flyBalls} onComplete={handleFlyDone} />
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    throw new Error('useCustomer must be used within a CustomerProvider');
  }
  return ctx;
}
