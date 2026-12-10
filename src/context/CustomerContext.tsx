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
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  isAuthorizedAdminEmail,
  isFirebaseConfigured,
  isValidIndianMobile10,
  logoutCustomer,
  normalizeIndianMobile10,
} from '../services/firebase';
import {
  CartFlyOverlay,
  createParabolicFlyPayload,
  type FlyBallPayload,
} from '../components/CartFlyOverlay';
import {
  canCustomerUpdateOrder,
  scrubSensitiveLocalStorage,
  type CustomerOrderItem,
  type CustomerOrderRecord,
  type OrderStatus,
  type PublicReviewRecord,
} from '../utils/security';

export type CustomerAuthMethod = 'phone' | 'google' | 'email';
export type { CustomerOrderItem, CustomerOrderRecord, OrderStatus, PublicReviewRecord };

export interface CustomerProfile {
  uid: string;
  name: string;
  phone: string;
  email?: string;
  village?: string;
  authMethod: CustomerAuthMethod;
  updatedAt: string;
}

const LOW_DATA_KEY = 'annapurna_low_data_v1';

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
  publicReviews: PublicReviewRecord[];
  recordOrder: (order: CustomerOrderRecord) => Promise<void>;
  cancelMyOrder: (orderId: string) => Promise<void>;
  confirmMyOrderDelivered: (orderId: string) => Promise<void>;
  submitOrderReview: (orderId: string, rating: number, comment: string) => Promise<void>;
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
  const [publicReviews, setPublicReviews] = useState<PublicReviewRecord[]>([]);
  const [lowDataMode, setLowDataMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOW_DATA_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [flyBalls, setFlyBalls] = useState<FlyBallPayload[]>([]);

  useEffect(() => {
    if (isFirebaseConfigured) {
      scrubSensitiveLocalStorage();
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.lowData = lowDataMode ? 'true' : 'false';
    try {
      localStorage.setItem(LOW_DATA_KEY, String(lowDataMode));
    } catch {
      // Ignore storage quota errors
    }
  }, [lowDataMode]);

  // Public verified customer reviews listener (zero PII)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsub = onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PublicReviewRecord)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 12);
        setPublicReviews(list);
      },
      () => {
        setPublicReviews([]);
      }
    );
    return () => unsub();
  }, []);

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

  const fetchAndMergeProfile = useCallback(
    async (user: User, preferredMethod?: CustomerAuthMethod) => {
      const phoneFromAuth = normalizeIndianMobile10(user.phoneNumber || '');
      let remote: Partial<CustomerProfile> | null = null;

      if (db) {
        try {
          const snap = await getDoc(doc(db, 'customers', user.uid));
          if (snap.exists()) {
            remote = snap.data() as Partial<CustomerProfile>;
          }
        } catch {
          // Fallback smoothly to Auth claims
        }
      }

      const bestPhone = normalizeIndianMobile10(remote?.phone || phoneFromAuth || '');
      const merged: CustomerProfile = {
        uid: user.uid,
        name: remote?.name || user.displayName || '',
        phone: bestPhone,
        email: remote?.email || user.email || undefined,
        village: remote?.village || '',
        authMethod: remote?.authMethod || preferredMethod || inferAuthMethod(user),
        updatedAt: remote?.updatedAt || new Date().toISOString(),
      };

      if (db && phoneFromAuth && isValidIndianMobile10(phoneFromAuth) && remote?.phone !== phoneFromAuth) {
        try {
          await setDoc(doc(db, 'customers', user.uid), merged, { merge: true });
        } catch {
          // Ignore transient offline error
        }
      }

      setProfile(merged);
      return merged;
    },
    []
  );

  useEffect(() => {
    if (!auth) {
      setIsLoading(false);
      return;
    }

    let unsubOrders: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubOrders?.();
      unsubOrders = null;

      setCustomerUser(user);
      if (!user) {
        setProfile(null);
        setOrders([]);
        setIsLoading(false);
        return;
      }

      await fetchAndMergeProfile(user);

      if (db) {
        // Real-time customer orders listener on top-level `orders` collection (Admin updates reflect immediately!)
        const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
        let legacyOrders: CustomerOrderRecord[] = [];
        try {
          const legacySnap = await getDocs(collection(db, 'customers', user.uid, 'orders'));
          legacyOrders = legacySnap.docs.map((d) => ({
            ...(d.data() as CustomerOrderRecord),
            status: ((d.data() as Partial<CustomerOrderRecord>).status || 'pending_review') as OrderStatus,
          }));
        } catch {
          legacyOrders = [];
        }

        unsubOrders = onSnapshot(
          q,
          (snap) => {
            const liveOrders = snap.docs.map((d) => ({
              ...(d.data() as CustomerOrderRecord),
              status: ((d.data() as Partial<CustomerOrderRecord>).status || 'pending_review') as OrderStatus,
            }));
            const merged = new Map<string, CustomerOrderRecord>();
            [...legacyOrders, ...liveOrders].forEach((o) => {
              if (o?.id) merged.set(o.id, o);
            });
            setOrders(
              Array.from(merged.values()).sort((a, b) =>
                (b.createdAt || '').localeCompare(a.createdAt || '')
              )
            );
          },
          () => {
            setOrders(legacyOrders);
          }
        );
      }

      setIsLoading(false);
    });

    return () => {
      unsubOrders?.();
      unsubAuth();
    };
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

      setProfile(nextProfile);

      if (db) {
        await setDoc(doc(db, 'customers', currentUser.uid), nextProfile, { merge: true });
      }

      launchAccountFly(sourceEl);
      return nextProfile;
    },
    [customerUser, launchAccountFly, profile]
  );

  const recordOrder = useCallback(
    async (order: CustomerOrderRecord) => {
      const uid = auth?.currentUser?.uid || customerUser?.uid;
      if (!uid) {
        throw new Error('Please log in to submit an order.');
      }
      const payload: CustomerOrderRecord = {
        ...order,
        userId: uid,
        status: 'pending_review',
        updatedAt: order.createdAt,
      };

      if (isFirebaseConfigured && db) {
        await setDoc(doc(db, 'orders', payload.id), payload);
      }
      setOrders((prev) => [payload, ...prev.filter((o) => o.id !== payload.id)]);
    },
    [customerUser]
  );

  const cancelMyOrder = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || !canCustomerUpdateOrder(target.status, 'cancel')) {
        throw new Error('Only orders pending admin review can be cancelled.');
      }
      const nowIso = new Date().toISOString();
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'cancelled',
          updatedAt: nowIso,
        });
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled', updatedAt: nowIso } : o))
      );
    },
    [orders]
  );

  const confirmMyOrderDelivered = useCallback(
    async (orderId: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target || !canCustomerUpdateOrder(target.status, 'confirm_delivery')) {
        throw new Error('Order can only be marked received once shipped.');
      }
      const nowIso = new Date().toISOString();
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'delivered',
          deliveredAt: nowIso,
          updatedAt: nowIso,
        });
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'delivered', deliveredAt: nowIso, updatedAt: nowIso } : o
        )
      );
    },
    [orders]
  );

  const submitOrderReview = useCallback(
    async (orderId: string, rating: number, comment: string) => {
      const uid = auth?.currentUser?.uid || customerUser?.uid;
      const target = orders.find((o) => o.id === orderId);
      const cleanComment = comment.trim().slice(0, 350);
      const safeRating = Math.min(5, Math.max(1, Math.round(rating)));

      if (!uid || !target || !canCustomerUpdateOrder(target.status, 'review')) {
        throw new Error('Reviews can only be submitted after delivery.');
      }
      if (!cleanComment) {
        throw new Error('Please write a short review before submitting.');
      }

      const nowIso = new Date().toISOString();
      const firstName = (target.farmerName || profile?.name || 'Farmer').split(/\s+/)[0] || 'Farmer';
      const reviewDoc: PublicReviewRecord = {
        id: orderId,
        userId: uid,
        farmerFirstName: firstName,
        village: target.village || 'AP',
        rating: safeRating,
        comment: cleanComment,
        productNames: target.items.map((it) => it.nameEn).slice(0, 4),
        createdAt: nowIso,
      };

      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'orders', orderId), {
          customerRating: safeRating,
          customerReview: cleanComment,
          reviewedAt: nowIso,
          updatedAt: nowIso,
        });
        await setDoc(doc(db, 'reviews', orderId), reviewDoc);
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                customerRating: safeRating,
                customerReview: cleanComment,
                reviewedAt: nowIso,
              }
            : o
        )
      );
      setPublicReviews((prev) => [reviewDoc, ...prev.filter((r) => r.id !== orderId)].slice(0, 12));
    },
    [customerUser, orders, profile]
  );

  const signOutCustomer = useCallback(async () => {
    await logoutCustomer();
    scrubSensitiveLocalStorage({ clearCartAndVillage: true });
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
      publicReviews,
      recordOrder,
      cancelMyOrder,
      confirmMyOrderDelivered,
      submitOrderReview,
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
      publicReviews,
      recordOrder,
      cancelMyOrder,
      confirmMyOrderDelivered,
      submitOrderReview,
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
