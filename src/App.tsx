import { lazy, Suspense, useEffect } from 'react';
import Lenis from 'lenis';
import './i18n';
import { CartProvider, useCart } from './context/CartContext';
import { CustomerProvider, useCustomer } from './context/CustomerContext';
import { InventoryProvider, useInventory } from './context/InventoryContext';
import { useViewportMode } from './hooks/useViewportMode';

const DesktopShell = lazy(() =>
  import('./views/desktop/DesktopShell').then((m) => ({ default: m.DesktopShell }))
);
const MobileShell = lazy(() =>
  import('./views/mobile/MobileShell').then((m) => ({ default: m.MobileShell }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CartLoginPromptModal = lazy(() =>
  import('./components/CartLoginPromptModal').then((m) => ({ default: m.CartLoginPromptModal }))
);
const CustomerAuthModal = lazy(() =>
  import('./components/CustomerAuthModal').then((m) => ({ default: m.CustomerAuthModal }))
);
const AdminDrawer = lazy(() =>
  import('./components/AdminDrawer').then((m) => ({ default: m.AdminDrawer }))
);

function DeferredModals() {
  const { isAdminOpen } = useInventory();
  const { isCartOpen } = useCart();
  const { isAuthModalOpen, cartLockPromptOpen } = useCustomer();

  return (
    <Suspense fallback={null}>
      {isCartOpen && <CartDrawer />}
      {cartLockPromptOpen && <CartLoginPromptModal />}
      {isAuthModalOpen && <CustomerAuthModal />}
      {isAdminOpen && <AdminDrawer />}
    </Suspense>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-screen bg-[#F6F8F4] flex flex-col">
      {/* Top Green Trust Strip Skeleton */}
      <div className="h-8 bg-[#14532D] flex items-center justify-center">
        <span className="text-[11px] font-semibold text-emerald-100 tracking-wide">
          Annapurna Agro Shield • Crop Protection
        </span>
      </div>

      {/* Branded Animated Splash Card */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm rounded-3xl border border-emerald-900/10 bg-white p-7 shadow-lg text-center space-y-5">
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
            <span className="absolute inset-0 rounded-2xl bg-emerald-500/20 animate-ping" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#15803D] to-[#14532D] text-white shadow-md">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
          </div>

          <div>
            <h1 className="text-lg font-bold text-slate-900">Annapurna Agro Shield</h1>
            <p className="mt-1 text-xs font-medium text-emerald-800">
              Authorised Distributors • Preparing Storefront...
            </p>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#15803D] via-[#EA580C] to-[#15803D]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="h-12 rounded-xl bg-[#F4F8F4] animate-pulse" />
            <div className="h-12 rounded-xl bg-[#F4F8F4] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const { activeMode, reducedMotion } = useViewportMode();

  useEffect(() => {
    if (reducedMotion || activeMode === 'mobile') return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      prevent: (node) =>
        Boolean(node.closest('[data-lenis-prevent], [role="dialog"], [role="listbox"]')),
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [activeMode, reducedMotion]);

  return (
    <InventoryProvider>
      <CustomerProvider>
        <CartProvider>
          <Suspense fallback={<ShellFallback />}>
            {activeMode === 'mobile' ? (
              <MobileShell reducedMotion={reducedMotion} />
            ) : (
              <DesktopShell reducedMotion={reducedMotion} />
            )}
          </Suspense>
          <DeferredModals />
        </CartProvider>
      </CustomerProvider>
    </InventoryProvider>
  );
}

export default App;
