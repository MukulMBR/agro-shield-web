import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Edit3,
  Languages,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Truck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { OrderStatusBadge, OrderStatusTimeline } from './OrderStatusTimeline';
import { sanitizeSafeUrl, type OrderStatus } from '../utils/security';
import {
  PRODUCT_IMAGES,
  type AgroProduct,
  type BatchEntry,
  type PackOption,
  type ProductCategory,
  type ToxicityClass,
} from '../data/products';
import {
  buildAdminExpiryReport,
  formatExpiryDate,
  getIndiaTodayYmd,
  getSellFirstBatch,
  isBatchExpired,
  isPackInStock,
} from '../utils/batchExpiry';
import { toWebpUrl } from '../data/imagePlaceholders';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { CROP_PROFILES } from '../data/crops';
import { IndianFlagSvg } from './IndiaPhoneBadge';
import { SmartDropdown } from './SmartDropdown';
import {
  fetchTeluguInputSuggestions,
  getAgriAutocomplete,
  translateEnToTe,
  type AgroSuggestionItem,
} from '../services/googleAssist';
import {
  ADMIN_EMAIL,
  ADMIN_EMAILS,
  loginAdminWithEmail,
  loginAdminWithGoogle,
  logoutAdmin,
} from '../services/firebase';

const EMPTY_PACK: PackOption = {
  sizeLabel: '250 ml',
  mlOrGram: 250,
  unit: 'ml',
  mrpInr: 450,
  priceInr: 360,
  inStock: true,
};

function createBlankProduct(): AgroProduct {
  return {
    id: `prod-${Date.now()}`,
    nameEn: '',
    nameTe: '',
    activeIngredientEn: '',
    activeIngredientTe: '',
    category: 'insecticide',
    toxicity: 'blue',
    cibrcCode: '',
    targetCrops: ['mango'],
    targetPestsEn: ['Sucking Pests'],
    targetPestsTe: ['రసం పీల్చే పురుగులు'],
    dosagePerLiter: 1.0,
    dosageUnit: 'ml',
    dosagePerAcreEn: '200 ml in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 200 మి.లీ',
    phiDays: 14,
    safetyNoteEn: 'Wear mask and gloves during application.',
    safetyNoteTe: 'పిచికారీ చేసేటప్పుడు మాస్క్ మరియు గ్లౌజులు ధరించండి.',
    badgeEn: 'New Stock',
    badgeTe: 'కొత్త స్టాక్',
    withdrawn: false,
    accentHex: '#15803D',
    imageUrl: '/images/products/imi-178.jpg',
    packs: [{ ...EMPTY_PACK }],
  };
}

export function AdminDrawer() {
  const { i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const {
    products,
    shopPhone,
    updateShopPhone,
    resetShopPhone,
    syncMode,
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
  } = useInventory();

  const [email, setEmail] = useState(ADMIN_EMAIL || '');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState<AgroProduct | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Editable shop phone state
  const [phoneDraft, setPhoneDraft] = useState(shopPhone);
  const [phoneError, setPhoneError] = useState('');

  // Auto-translate & Google suggestion states
  const [manualTe, setManualTe] = useState<{ name: boolean; chem: boolean; dose: boolean }>({
    name: false,
    chem: false,
    dose: false,
  });
  const [translatingField, setTranslatingField] = useState<'name' | 'chem' | 'dose' | null>(null);
  const [activeSuggestionField, setActiveSuggestionField] = useState<
    'nameEn' | 'chemEn' | 'nameTe' | 'chemTe' | null
  >(null);
  const [enSuggestions, setEnSuggestions] = useState<AgroSuggestionItem[]>([]);
  const [teSuggestions, setTeSuggestions] = useState<string[]>([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminView, setAdminView] = useState<'inventory' | 'expiry' | 'orders'>('inventory');
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'active' | 'delivered'>('pending');
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  useLockBodyScroll(isAdminOpen);
  const todayIst = getIndiaTodayYmd();
  const expiryReport = buildAdminExpiryReport(products, todayIst);
  const blurTimerRef = useRef<number | null>(null);
  const initialEnRef = useRef<{ name: string; chem: string; dose: string }>({
    name: '',
    chem: '',
    dose: '',
  });

  useEffect(() => {
    setPhoneDraft(shopPhone);
  }, [shopPhone]);

  const openEditor = (prod: AgroProduct) => {
    initialEnRef.current = {
      name: prod.nameEn,
      chem: prod.activeIngredientEn,
      dose: prod.dosagePerAcreEn,
    };
    setEditing(prod);
    setManualTe({ name: false, chem: false, dose: false });
    setEnSuggestions([]);
    setTeSuggestions([]);
    setActiveSuggestionField(null);
  };

  // Debounced live English -> Telugu auto-translation for Product Name
  const nameEnVal = editing?.nameEn ?? '';
  useEffect(() => {
    if (!editing || manualTe.name || !nameEnVal.trim()) return;
    if (nameEnVal === initialEnRef.current.name && editing.nameTe.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setTranslatingField('name');
      try {
        const te = await translateEnToTe(nameEnVal, controller.signal);
        if (te) {
          setEditing((prev) => (prev ? { ...prev, nameTe: te } : prev));
        }
      } catch {
        // Abort / ignore
      } finally {
        setTranslatingField((cur) => (cur === 'name' ? null : cur));
      }
    }, 380);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [nameEnVal, manualTe.name, Boolean(editing)]);

  // Debounced live English -> Telugu auto-translation for Active Chemical
  const chemEnVal = editing?.activeIngredientEn ?? '';
  useEffect(() => {
    if (!editing || manualTe.chem || !chemEnVal.trim()) return;
    if (chemEnVal === initialEnRef.current.chem && editing.activeIngredientTe.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setTranslatingField('chem');
      try {
        const te = await translateEnToTe(chemEnVal, controller.signal);
        if (te) {
          setEditing((prev) => (prev ? { ...prev, activeIngredientTe: te } : prev));
        }
      } catch {
        // Abort / ignore
      } finally {
        setTranslatingField((cur) => (cur === 'chem' ? null : cur));
      }
    }, 380);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [chemEnVal, manualTe.chem, Boolean(editing)]);

  // Debounced live English -> Telugu auto-translation for Dose / Acre
  const doseEnVal = editing?.dosagePerAcreEn ?? '';
  useEffect(() => {
    if (!editing || manualTe.dose || !doseEnVal.trim()) return;
    if (doseEnVal === initialEnRef.current.dose && editing.dosagePerAcreTe.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setTranslatingField('dose');
      try {
        const te = await translateEnToTe(doseEnVal, controller.signal);
        if (te) {
          setEditing((prev) => (prev ? { ...prev, dosagePerAcreTe: te } : prev));
        }
      } catch {
        // Abort / ignore
      } finally {
        setTranslatingField((cur) => (cur === 'dose' ? null : cur));
      }
    }, 420);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [doseEnVal, manualTe.dose, Boolean(editing)]);

  // Live Google + CIB&RC suggestions when typing English Product Name or Active Chemical
  useEffect(() => {
    if (!editing || (activeSuggestionField !== 'nameEn' && activeSuggestionField !== 'chemEn')) {
      setEnSuggestions([]);
      return;
    }
    const q = activeSuggestionField === 'nameEn' ? editing.nameEn : editing.activeIngredientEn;
    if (q.trim().length < 2) {
      setEnSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const items = await getAgriAutocomplete(q);
      if (!cancelled) setEnSuggestions(items);
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [editing?.nameEn, editing?.activeIngredientEn, activeSuggestionField]);

  // Live Google Input Tools Telugu transliteration suggestions when typing ASCII in Telugu boxes
  useEffect(() => {
    if (!editing || (activeSuggestionField !== 'nameTe' && activeSuggestionField !== 'chemTe')) {
      setTeSuggestions([]);
      return;
    }
    const val = activeSuggestionField === 'nameTe' ? editing.nameTe : editing.activeIngredientTe;
    if (!/[a-zA-Z]{2,}/.test(val)) {
      setTeSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const list = await fetchTeluguInputSuggestions(val, controller.signal);
      setTeSuggestions(list);
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [editing?.nameTe, editing?.activeIngredientTe, activeSuggestionField]);

  const applySuggestion = async (item: AgroSuggestionItem, field: 'nameEn' | 'chemEn') => {
    if (!editing) return;
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);

    if (item.source === 'cibrc') {
      setManualTe((m) => ({ ...m, chem: Boolean(item.chemicalTe) }));
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              nameEn:
                field === 'nameEn'
                  ? item.label
                  : prev.nameEn || item.label,
              activeIngredientEn: item.chemicalEn || item.label,
              activeIngredientTe: item.chemicalTe || prev.activeIngredientTe,
            }
          : prev
      );
    } else {
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              ...(field === 'nameEn' ? { nameEn: item.label } : { activeIngredientEn: item.label }),
            }
          : prev
      );
    }
    setActiveSuggestionField(null);
    setEnSuggestions([]);
  };

  const applyTeluguInputSuggestion = (word: string, field: 'nameTe' | 'chemTe') => {
    if (!editing) return;
    const current = field === 'nameTe' ? editing.nameTe : editing.activeIngredientTe;
    const parts = current.split(/\s+/);
    parts[parts.length - 1] = word;
    const updated = parts.join(' ') + ' ';
    setEditing({ ...editing, [field]: updated });
    setTeSuggestions([]);
  };

  const forceTranslateField = async (kind: 'name' | 'chem' | 'dose') => {
    if (!editing) return;
    const source =
      kind === 'name'
        ? editing.nameEn
        : kind === 'chem'
        ? editing.activeIngredientEn
        : editing.dosagePerAcreEn;
    if (!source.trim()) return;
    setTranslatingField(kind);
    try {
      const te = await translateEnToTe(source);
      if (te) {
        setEditing((prev) => {
          if (!prev) return prev;
          if (kind === 'name') return { ...prev, nameTe: te };
          if (kind === 'chem') return { ...prev, activeIngredientTe: te };
          return { ...prev, dosagePerAcreTe: te };
        });
        setManualTe((m) => ({ ...m, [kind]: false }));
      }
    } finally {
      setTranslatingField(null);
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError('');
    try {
      await updateShopPhone(phoneDraft);
      setStatusMsg(isTe ? 'షాప్ మొబైల్ నంబర్ అప్‌డేట్ అయింది!' : 'Store mobile number updated live!');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'Invalid mobile number');
    }
  };

  if (!isAdminOpen) return null;

  const handleGoogleLogin = async () => {
    setAuthError('');
    setBusy(true);
    try {
      await loginAdminWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      await loginAdminWithEmail(email, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadProductPhoto(file, editing.id);
      setEditing({ ...editing, imageUrl: url });
      setStatusMsg(isTe ? 'ఫోటో అప్‌లోడ్ అయింది' : 'Photo ready');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.nameEn.trim()) return;
    setBusy(true);
    try {
      await saveProduct({
        ...editing,
        nameTe: editing.nameTe.trim() || editing.nameEn.trim(),
        activeIngredientTe: editing.activeIngredientTe.trim() || editing.activeIngredientEn.trim(),
      });
      setEditing(null);
      setStatusMsg(isTe ? 'మార్పులు సేవ్ చేయబడ్డాయి!' : 'Product saved!');
      setTimeout(() => setStatusMsg(''), 2500);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[1100] flex h-screen w-screen flex-col bg-[#F6F8F4] text-slate-900 overscroll-contain animate-in fade-in duration-150"
    >
      <div
        role="region"
        aria-label={isTe ? 'షాప్ యజమాని అడ్మిన్ పేజీ' : 'Store Admin Page'}
        data-lenis-prevent
        className="flex h-full w-full flex-col overflow-hidden bg-[#F6F8F4] text-slate-900 overscroll-contain"
      >
        {/* Full-Width Top Navigation Header */}
        <div className="border-b border-emerald-950/15 bg-[#14532D] px-4 sm:px-6 py-3.5 text-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsAdminOpen(false)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-white/25 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{isTe ? 'స్టోర్‌కు తిరిగి వెళ్ళండి' : 'Back to Store'}</span>
              </button>
              <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <ShieldCheck className="h-5 w-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm sm:text-base font-extrabold">
                  {isTe ? 'షాప్ యజమాని అడ్మిన్ పేజీ' : 'Shop Owner Admin Console'}
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-200">
                  <Cloud className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {syncMode === 'firebase'
                      ? 'Firebase Live Cloud Sync (Global)'
                      : 'Local Preview Mode (Add .env.local for Global Sync)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => (syncMode === 'firebase' ? logoutAdmin() : lockLocalAdmin())}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isTe ? 'లాగ్ అవుట్' : 'Logout'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsAdminOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
                aria-label="Close admin page"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto overscroll-contain"
        >
          <div className="mx-auto max-w-7xl p-4 sm:p-6 space-y-5">
          {!isAdmin ? (
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-[#F6F8F4] p-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-lg">
                <Lock className="h-5 w-5 text-emerald-700" />
                <span>{isTe ? 'అధీకృత అడ్మిన్ లాగిన్' : 'Authorized Admin Login'}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {syncMode === 'firebase'
                  ? `Only authorized admins (${ADMIN_EMAILS.join(', ') || 'configured owner emails'}) can add, edit, delete products, upload photos, or toggle In-Stock / Out-of-Stock globally.`
                  : 'Firebase keys are not set in .env.local yet. You can test Add / Edit / Delete / Photo Upload / Out-of-Stock right here in Local Preview Mode, or paste Firebase config into .env.local to sync globally across all farmers.'}
              </p>

              {authError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                  {authError}
                </div>
              )}

              {syncMode === 'firebase' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleLogin}
                    className="w-full min-h-[46px] rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-900"
                  >
                    Sign in with Authorized Google Account
                  </button>
                  <form onSubmit={handleEmailLogin} className="space-y-2.5 pt-2 border-t border-slate-200">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Owner email"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      required
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      required
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[44px] rounded-xl bg-[#EA580C] px-4 text-sm font-bold text-white hover:bg-[#C2410C]"
                    >
                      Unlock Store Manager
                    </button>
                  </form>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={unlockLocalAdmin}
                  className="w-full min-h-[48px] rounded-xl bg-[#14532D] px-4 py-3 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  {isTe ? 'స్టోర్ మేనేజర్ తెరవండి (ప్రివ్యూ)' : 'Open Store Manager (Local Preview)'}
                </button>
              )}

              {firebaseUser && (
                <p className="text-[11px] text-slate-500">Signed in as: {firebaseUser.email}</p>
              )}
            </div>
          ) : editing ? (
            /* Add / Edit Product Form */
            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-bold text-slate-900">
                  {products.some((p) => p.id === editing.id) ? 'Edit Product' : 'Add New Product'}
                </h4>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>

              {/* Photo Upload + Preview */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 rounded-2xl border border-slate-200 bg-[#F6F8F4] p-3.5 sm:p-4">
                <img
                  src={editing.imageUrl || '/images/products/imi-178.jpg'}
                  alt="Preview"
                  className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900">
                    <Upload className="h-4 w-4" />
                    <span>{uploadingPhoto ? 'Uploading...' : 'Upload Bottle / Pouch Photo'}</span>
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  <div>
                    <label htmlFor="admin-image-url" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                      Product Photo URL
                    </label>
                    <input
                      id="admin-image-url"
                      type="text"
                      value={editing.imageUrl || ''}
                      onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                      placeholder="Or paste image URL"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-name-en" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Product Name (English) *
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                      <Sparkles className="h-3 w-3" />
                      Auto-TE + Suggest
                    </span>
                  </div>
                  <input
                    id="admin-name-en"
                    type="text"
                    required
                    value={editing.nameEn}
                    onFocus={() => setActiveSuggestionField('nameEn')}
                    onBlur={() => {
                      blurTimerRef.current = window.setTimeout(() => setActiveSuggestionField(null), 180);
                    }}
                    onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })}
                    placeholder="Type brand or molecule e.g. Imida..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  {activeSuggestionField === 'nameEn' && enSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-emerald-200 bg-white p-1.5 shadow-lg space-y-1">
                      {enSuggestions.map((s) => (
                        <button
                          key={`${s.source}-${s.label}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            void applySuggestion(s, 'nameEn');
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-emerald-50"
                        >
                          <span className="font-semibold text-slate-800 truncate">{s.label}</span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              s.source === 'cibrc'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {s.source === 'cibrc' ? 'CIB&RC' : 'Google'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-name-te" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Product Name (Telugu)
                    </label>
                    <button
                      type="button"
                      onClick={() => void forceTranslateField('name')}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                    >
                      <RefreshCw className={`h-3 w-3 ${translatingField === 'name' ? 'animate-spin' : ''}`} />
                      <span>{translatingField === 'name' ? 'Translating...' : 'Translate TE'}</span>
                    </button>
                  </div>
                  <input
                    id="admin-name-te"
                    type="text"
                    value={editing.nameTe}
                    onFocus={() => setActiveSuggestionField('nameTe')}
                    onBlur={() => {
                      blurTimerRef.current = window.setTimeout(() => setActiveSuggestionField(null), 180);
                    }}
                    onChange={(e) => {
                      setManualTe((m) => ({ ...m, name: true }));
                      setEditing({ ...editing, nameTe: e.target.value });
                    }}
                    placeholder="తెలుగు పేరు (Auto-filled & editable)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  {activeSuggestionField === 'nameTe' && teSuggestions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {teSuggestions.map((word) => (
                        <button
                          key={word}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyTeluguInputSuggestion(word, 'nameTe');
                          }}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-chem-en" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Active Chemical / Formula (EN)
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                      <Languages className="h-3 w-3" />
                      Auto-TE + Suggest
                    </span>
                  </div>
                  <input
                    id="admin-chem-en"
                    type="text"
                    value={editing.activeIngredientEn}
                    onFocus={() => setActiveSuggestionField('chemEn')}
                    onBlur={() => {
                      blurTimerRef.current = window.setTimeout(() => setActiveSuggestionField(null), 180);
                    }}
                    onChange={(e) => setEditing({ ...editing, activeIngredientEn: e.target.value })}
                    placeholder="Type technical name e.g. Azoxy..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  {activeSuggestionField === 'chemEn' && enSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-emerald-200 bg-white p-1.5 shadow-lg space-y-1">
                      {enSuggestions.map((s) => (
                        <button
                          key={`chem-${s.source}-${s.label}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            void applySuggestion(s, 'chemEn');
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-emerald-50"
                        >
                          <span className="font-semibold text-slate-800 truncate">
                            {s.chemicalEn || s.label}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              s.source === 'cibrc'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {s.source === 'cibrc' ? 'CIB&RC' : 'Google'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-chem-te" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Active Chemical / Formula (TE)
                    </label>
                    <button
                      type="button"
                      onClick={() => void forceTranslateField('chem')}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                    >
                      <RefreshCw className={`h-3 w-3 ${translatingField === 'chem' ? 'animate-spin' : ''}`} />
                      <span>{translatingField === 'chem' ? 'Translating...' : 'Translate TE'}</span>
                    </button>
                  </div>
                  <input
                    id="admin-chem-te"
                    type="text"
                    value={editing.activeIngredientTe}
                    onFocus={() => setActiveSuggestionField('chemTe')}
                    onBlur={() => {
                      blurTimerRef.current = window.setTimeout(() => setActiveSuggestionField(null), 180);
                    }}
                    onChange={(e) => {
                      setManualTe((m) => ({ ...m, chem: true }));
                      setEditing({ ...editing, activeIngredientTe: e.target.value });
                    }}
                    placeholder="రసాయనం తెలుగులో (Auto-filled & editable)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                  {activeSuggestionField === 'chemTe' && teSuggestions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {teSuggestions.map((word) => (
                        <button
                          key={word}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyTeluguInputSuggestion(word, 'chemTe');
                          }}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
                <div>
                  <label htmlFor="admin-category" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Category
                  </label>
                  <SmartDropdown
                    id="admin-category"
                    value={editing.category}
                    onChange={(val) => setEditing({ ...editing, category: val as ProductCategory })}
                    modalTitle="Select Category"
                    searchable={false}
                    zIndexClass="z-[1160]"
                    triggerClassName="min-h-[42px] px-2.5 text-xs"
                    options={[
                      { value: 'insecticide', label: 'Insecticide' },
                      { value: 'fungicide', label: 'Fungicide' },
                      { value: 'herbicide', label: 'Herbicide' },
                      { value: 'bio', label: 'Bio & Nutrition' },
                    ]}
                  />
                </div>
                <div>
                  <label htmlFor="admin-toxicity" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Toxicity Label
                  </label>
                  <SmartDropdown
                    id="admin-toxicity"
                    value={editing.toxicity}
                    onChange={(val) => setEditing({ ...editing, toxicity: val as ToxicityClass })}
                    modalTitle="Select CIB&RC Toxicity Label"
                    searchable={false}
                    zIndexClass="z-[1160]"
                    triggerClassName="min-h-[42px] px-2.5 text-xs"
                    options={[
                      { value: 'green', label: 'Green Label', subtitle: 'Slightly Toxic (Green Triangle)', dotHex: '#15803D' },
                      { value: 'blue', label: 'Blue Label', subtitle: 'Moderately Toxic (Blue Triangle)', dotHex: '#1D4ED8' },
                      { value: 'yellow', label: 'Yellow Label', subtitle: 'Highly Toxic (Yellow Triangle)', dotHex: '#CA8A04' },
                      { value: 'red', label: 'Red Label', subtitle: 'Extremely Toxic (Red Triangle)', dotHex: '#DC2626' },
                    ]}
                  />
                </div>
                <div>
                  <label htmlFor="admin-dose-liter" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Dose / Litre
                  </label>
                  <input
                    id="admin-dose-liter"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={editing.dosagePerLiter}
                    onChange={(e) => setEditing({ ...editing, dosagePerLiter: Number(e.target.value) || 0.5 })}
                    placeholder="e.g. 0.5"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="admin-dose-unit" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Dose Unit
                  </label>
                  <SmartDropdown
                    id="admin-dose-unit"
                    value={editing.dosageUnit}
                    onChange={(val) => setEditing({ ...editing, dosageUnit: val as 'ml' | 'g' })}
                    modalTitle="Select Dose Unit"
                    searchable={false}
                    zIndexClass="z-[1160]"
                    triggerClassName="min-h-[42px] px-2.5 text-xs"
                    options={[
                      { value: 'ml', label: 'ml / L', subtitle: 'Liquid formulation' },
                      { value: 'g', label: 'g / L', subtitle: 'Powder / Granules' },
                    ]}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="admin-phi-days" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1 whitespace-nowrap">
                    PHI (Days)
                  </label>
                  <input
                    id="admin-phi-days"
                    type="number"
                    min="0"
                    value={editing.phiDays}
                    onChange={(e) => setEditing({ ...editing, phiDays: Number(e.target.value) || 0 })}
                    placeholder="e.g. 21"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-acre-dose-en" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                    Recommended Dose / Acre (EN)
                  </label>
                  <input
                    id="admin-acre-dose-en"
                    type="text"
                    value={editing.dosagePerAcreEn}
                    onChange={(e) => setEditing({ ...editing, dosagePerAcreEn: e.target.value })}
                    placeholder="e.g. 100 ml in 200L water per acre"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="admin-acre-dose-te" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Recommended Dose / Acre (TE)
                    </label>
                    <button
                      type="button"
                      onClick={() => void forceTranslateField('dose')}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                    >
                      <RefreshCw className={`h-3 w-3 ${translatingField === 'dose' ? 'animate-spin' : ''}`} />
                      <span>{translatingField === 'dose' ? 'Translating...' : 'Translate TE'}</span>
                    </button>
                  </div>
                  <input
                    id="admin-acre-dose-te"
                    type="text"
                    value={editing.dosagePerAcreTe}
                    onChange={(e) => {
                      setManualTe((m) => ({ ...m, dose: true }));
                      setEditing({ ...editing, dosagePerAcreTe: e.target.value });
                    }}
                    placeholder="ఉదా: ఎకరానికి 200L నీటిలో 100 మి.లీ"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-cibrc-code" className="block text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-1">
                  CIB&amp;RC Registration No. (Leave blank for Micronutrients / Fertilisers)
                </label>
                <input
                  id="admin-cibrc-code"
                  type="text"
                  value={editing.cibrcCode}
                  onChange={(e) => setEditing({ ...editing, cibrcCode: e.target.value })}
                  placeholder="e.g. CIR-41234/2003-Imidacloprid(SL)-12"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                />
              </div>

              {/* Target Crops Checkboxes */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Target Crops (Tap to Select)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CROP_PROFILES.map((crop) => {
                    const checked = editing.targetCrops.includes(crop.id);
                    return (
                      <button
                        key={crop.id}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? editing.targetCrops.filter((c) => c !== crop.id)
                            : [...editing.targetCrops, crop.id];
                          setEditing({ ...editing, targetCrops: next });
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${checked ? 'border-emerald-700 bg-emerald-100 text-emerald-950' : 'border-slate-300 text-slate-600'
                          }`}
                      >
                        {crop.nameEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pack Sizes & Stock Status */}
              <div className="space-y-2.5 rounded-2xl border border-slate-200 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-700">Pack Sizes, Price & Stock</span>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, packs: [...editing.packs, { ...EMPTY_PACK }] })}
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    + Add Pack
                  </button>
                </div>

                {/* Desktop Column Headers */}
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  <span className="col-span-3">Pack Size</span>
                  <span className="col-span-3">Selling Price (₹)</span>
                  <span className="col-span-3">MRP (₹)</span>
                  <span className="col-span-3">Stock Status</span>
                </div>

                {editing.packs.map((pk, idx) => {
                  const packBatches = pk.batches || [];
                  const sellFirst = getSellFirstBatch(pk, todayIst);
                  const packEffectiveInStock = isPackInStock(pk, todayIst);
                  const createBatch = (): BatchEntry => ({
                    id: `batch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    batchNumber: '',
                    expiryDate: todayIst,
                    finished: false,
                  });

                  return (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-slate-200/90 bg-[#F9FBF9] p-2.5"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-3">
                        <label className="block sm:hidden text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                          Pack Size
                        </label>
                        <input
                          type="text"
                          value={pk.sizeLabel}
                          onChange={(e) => {
                            const packs = [...editing.packs];
                            packs[idx] = { ...pk, sizeLabel: e.target.value };
                            setEditing({ ...editing, packs });
                          }}
                          placeholder="e.g. 250 ml"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block sm:hidden text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                          Selling Price (₹)
                        </label>
                        <input
                          type="number"
                          value={pk.priceInr}
                          onChange={(e) => {
                            const packs = [...editing.packs];
                            packs[idx] = { ...pk, priceInr: Number(e.target.value) || 0 };
                            setEditing({ ...editing, packs });
                          }}
                          placeholder="Sell ₹"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block sm:hidden text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                          MRP (₹)
                        </label>
                        <input
                          type="number"
                          value={pk.mrpInr}
                          onChange={(e) => {
                            const packs = [...editing.packs];
                            packs[idx] = { ...pk, mrpInr: Number(e.target.value) || 0 };
                            setEditing({ ...editing, packs });
                          }}
                          placeholder="MRP ₹"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const packs = [...editing.packs];
                            packs[idx] = { ...pk, inStock: !pk.inStock };
                            setEditing({ ...editing, packs });
                          }}
                          className={`flex-1 rounded-lg py-1.5 px-2 text-[11px] font-bold ${pk.inStock ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-800'
                            }`}
                          title="Manual stock switch"
                        >
                          {pk.inStock ? 'In Stock' : 'Out'}
                        </button>
                        {editing.packs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const packs = editing.packs.filter((_, i) => i !== idx);
                              setEditing({ ...editing, packs });
                            }}
                            aria-label="Remove pack size"
                            title="Remove pack size"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Pack Batches & Expiry */}
                    <div className="border-t border-slate-200/80 pt-2 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-600 uppercase text-[10px]">
                            Batches:
                          </span>
                          {packBatches.length === 0 ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Batch missing
                            </span>
                          ) : (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                packEffectiveInStock
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {packEffectiveInStock ? 'Effective: In Stock' : 'Effective: Out (No sellable batch / off)'}
                            </span>
                          )}
                          {sellFirst && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                              Sell first: {sellFirst.batchNumber || '(No #)'} ({formatExpiryDate(sellFirst.expiryDate)})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const packs = [...editing.packs];
                            packs[idx] = { ...pk, batches: [...packBatches, createBatch()] };
                            setEditing({ ...editing, packs });
                          }}
                          className="text-[11px] font-bold text-emerald-700 hover:underline"
                        >
                          + Add Batch & Expiry
                        </button>
                      </div>

                      {packBatches.length > 0 && (
                        <div className="grid grid-cols-12 gap-1.5 px-1.5 text-[10px] font-bold uppercase text-slate-500">
                          <span className="col-span-4">Batch #</span>
                          <span className="col-span-4">Expiry Date</span>
                          <span className="col-span-4">Status</span>
                        </div>
                      )}

                      {packBatches.map((batch, bIdx) => {
                        const expired = isBatchExpired(batch, todayIst);
                        const isFirst = sellFirst?.id === batch.id;
                        return (
                          <div
                            key={batch.id}
                            className="grid grid-cols-12 gap-1.5 items-center rounded-lg border border-slate-200 bg-white p-1.5"
                          >
                            <input
                              type="text"
                              value={batch.batchNumber}
                              onChange={(e) => {
                                const packs = [...editing.packs];
                                const nextBatches = [...packBatches];
                                nextBatches[bIdx] = { ...batch, batchNumber: e.target.value };
                                packs[idx] = { ...pk, batches: nextBatches };
                                setEditing({ ...editing, packs });
                              }}
                              placeholder="Batch #"
                              className="col-span-4 rounded border border-slate-300 px-2 py-1 text-[11px]"
                            />
                            <input
                              type="date"
                              value={batch.expiryDate}
                              onChange={(e) => {
                                const packs = [...editing.packs];
                                const nextBatches = [...packBatches];
                                nextBatches[bIdx] = { ...batch, expiryDate: e.target.value };
                                packs[idx] = { ...pk, batches: nextBatches };
                                setEditing({ ...editing, packs });
                              }}
                              className={`col-span-4 rounded border px-1.5 py-1 text-[11px] ${
                                expired ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-slate-300'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const packs = [...editing.packs];
                                const nextBatches = [...packBatches];
                                nextBatches[bIdx] = { ...batch, finished: !batch.finished };
                                packs[idx] = { ...pk, batches: nextBatches };
                                setEditing({ ...editing, packs });
                              }}
                              className={`col-span-3 rounded py-1 px-1.5 text-[10px] font-bold ${
                                batch.finished
                                  ? 'bg-slate-200 text-slate-700'
                                  : isFirst
                                  ? 'bg-amber-100 text-amber-950 border border-amber-300'
                                  : expired
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                              title="Toggle finished status"
                            >
                              {batch.finished ? 'Finished' : isFirst ? 'Sell first' : expired ? 'Expired' : 'Active'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const packs = [...editing.packs];
                                packs[idx] = {
                                  ...pk,
                                  batches: packBatches.filter((_, i) => i !== bIdx),
                                };
                                setEditing({ ...editing, packs });
                              }}
                              aria-label="Remove batch"
                              className="col-span-1 flex h-6 items-center justify-center rounded text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-bold text-white hover:bg-[#C2410C]"
              >
                {busy ? 'Saving...' : 'Save Product'}
              </button>
            </form>
          ) : (
            /* Live Inventory List & Quick Out-of-Stock Toggles */
            <>
              {/* Editable Store Contact & WhatsApp Number */}
              <form
                onSubmit={handleSavePhone}
                className="rounded-2xl border border-emerald-900/15 bg-[#F4F8F4] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="admin-shop-phone" className="text-[11px] font-bold uppercase tracking-wide text-emerald-950">
                    {isTe ? 'షాప్ మొబైల్ & వాట్సాప్ నంబర్' : 'Store Call & WhatsApp Number'}
                  </label>
                  <button
                    type="button"
                    onClick={() => void resetShopPhone()}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    Reset Default
                  </button>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <div
                    className="inline-flex h-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-2.5"
                    title="India (+91)"
                  >
                    <IndianFlagSvg className="h-4 w-6" />
                  </div>
                  <input
                    id="admin-shop-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="min-w-0 flex-1 h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-mono-tech text-sm font-semibold text-slate-900"
                  />
                  <button
                    type="submit"
                    className="h-[40px] shrink-0 rounded-xl bg-emerald-800 px-3.5 text-xs font-bold text-white hover:bg-emerald-900"
                  >
                    {isTe ? 'నంబర్ సేవ్' : 'Save Number'}
                  </button>
                </div>
                {phoneError && (
                  <p className="text-[11px] font-semibold text-rose-700">{phoneError}</p>
                )}
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-[#F4F8F4] p-1">
                  <button
                    type="button"
                    onClick={() => setAdminView('inventory')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      adminView === 'inventory'
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Inventory ({products.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminView('orders')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      adminView === 'orders'
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span>{isTe ? 'ఆర్డర్లు' : 'Orders'} ({allOrders.length})</span>
                    {allOrders.filter((o) => o.status === 'pending_review').length > 0 && (
                      <span className="rounded-full bg-[#EA580C] px-1.5 py-0.2 text-[10px] font-bold text-white">
                        {allOrders.filter((o) => o.status === 'pending_review').length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminView('expiry')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      adminView === 'expiry'
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Expiry</span>
                    {expiryReport.expired.length > 0 && (
                      <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                        {expiryReport.expired.length}
                      </span>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditor(createBlankProduct())}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#C2410C]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isTe ? 'కొత్త మందు' : 'Add Product'}</span>
                  </button>
                  {syncMode === 'firebase' ? (
                    <button
                      type="button"
                      onClick={seedInitialToFirestore}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>Sync Defaults</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={resetLocalDefaults}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {statusMsg && (
                <div
                  key={statusMsg}
                  className="animate-spring-pop flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-900 shadow-2xs"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {adminView === 'orders' ? (
                /* Customer Orders Management Console */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'pending', label: `Pending Review (${allOrders.filter((o) => o.status === 'pending_review').length})` },
                          {
                            id: 'active',
                            label: `Shipping / On Way (${allOrders.filter((o) => ['approved', 'shipped', 'out_for_delivery'].includes(o.status)).length})`,
                          },
                          { id: 'delivered', label: `Delivered (${allOrders.filter((o) => o.status === 'delivered').length})` },
                          { id: 'all', label: `All (${allOrders.length})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setOrderFilter(f.id)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                            orderFilter === f.id
                              ? 'border-emerald-800 bg-emerald-800 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const filteredOrders = allOrders.filter((o) => {
                      if (orderFilter === 'pending') return o.status === 'pending_review';
                      if (orderFilter === 'active') {
                        return ['approved', 'shipped', 'out_for_delivery'].includes(o.status);
                      }
                      if (orderFilter === 'delivered') return o.status === 'delivered';
                      return true;
                    });
                    if (filteredOrders.length === 0) {
                      return (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-medium text-slate-500">
                          No orders in this filter right now. New customer orders appear here live automatically.
                        </div>
                      );
                    }
                    const runOrderTransition = async (id: string, next: OrderStatus) => {
                      setOrderBusyId(id);
                      try {
                        await updateOrderStatusByAdmin(id, next, orderNotes[id]);
                        setStatusMsg(`Order #${id} updated to ${next.replace(/_/g, ' ')}`);
                        setTimeout(() => setStatusMsg(''), 2500);
                      } catch (err: unknown) {
                        setStatusMsg(err instanceof Error ? err.message : 'Order update failed.');
                      } finally {
                        setOrderBusyId(null);
                      }
                    };
                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {filteredOrders.map((ord) => {
                          const safeMapUrl = sanitizeSafeUrl(ord.mapPinUrl);
                          const safeWaUrl = sanitizeSafeUrl(ord.whatsappUrl);
                          const isBusyOrd = orderBusyId === ord.id;
                          return (
                            <div
                              key={ord.id}
                              className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs space-y-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono-tech text-sm font-extrabold text-[#1B4332]">
                                    #{ord.id}
                                  </span>
                                  <span className="ml-2 text-[11px] text-slate-500">
                                    {new Date(ord.createdAt).toLocaleString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                <OrderStatusBadge status={ord.status} isTe={isTe} />
                              </div>

                              <OrderStatusTimeline status={ord.status} isTe={isTe} />

                              <div className="rounded-xl bg-[#F4F8F4] p-3 space-y-1">
                                <div className="font-extrabold text-slate-900">
                                  {ord.farmerName} • +91 {ord.farmerPhone}
                                </div>
                                <div className="text-slate-700">
                                  {ord.fulfillment === 'pickup' ? (
                                    <span className="font-bold text-[#EA580C]">Counter Self-Pickup</span>
                                  ) : (
                                    <>
                                      <span className="font-bold text-emerald-900">
                                        [{ord.addressTag || 'Home'}]
                                      </span>{' '}
                                      {[ord.houseAddress, ord.village, ord.pincode].filter(Boolean).join(', ')}
                                    </>
                                  )}
                                </div>
                                {safeMapUrl && (
                                  <a
                                    href={safeMapUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:underline"
                                  >
                                    <MapPin className="h-3 w-3 text-[#EA580C]" />
                                    Open Customer Map Pin
                                  </a>
                                )}
                              </div>

                              <div className="space-y-1 border-t border-slate-100 pt-2">
                                {ord.items.map((it, idx) => (
                                  <div key={`${it.productId}-${idx}`} className="flex justify-between text-slate-700">
                                    <span className="truncate pr-2">
                                      {it.nameEn} ({it.sizeLabel}) × {it.quantity}
                                    </span>
                                    <span className="font-mono-tech font-bold shrink-0">
                                      ₹{it.priceInr * it.quantity}
                                    </span>
                                  </div>
                                ))}
                                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-extrabold text-slate-900">
                                  <span>Total ({ord.paymentStatus})</span>
                                  <span className="font-mono-tech text-emerald-800">₹{ord.totalPayable}</span>
                                </div>
                              </div>

                              {ord.customerRating && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 space-y-1">
                                  <div className="inline-flex items-center gap-1 font-bold text-amber-900">
                                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                    <span>Customer Review: {ord.customerRating}/5</span>
                                  </div>
                                  {ord.customerReview && (
                                    <p className="text-[11px] text-slate-700">“{ord.customerReview}”</p>
                                  )}
                                </div>
                              )}

                              {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                                <div className="space-y-2 pt-1">
                                  <input
                                    id={`admin-note-${ord.id}`}
                                    name={`adminNote_${ord.id}`}
                                    aria-label="Dispatch / rider note"
                                    type="text"
                                    value={orderNotes[ord.id] ?? ord.adminNote ?? ''}
                                    onChange={(e) =>
                                      setOrderNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))
                                    }
                                    placeholder="Optional dispatch note (e.g. Sent with bike rider)"
                                    className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-[#F9FBF9] px-2.5 text-xs text-slate-800"
                                  />
                                  <div className="flex flex-wrap gap-1.5">
                                    {ord.status === 'pending_review' && (
                                      <button
                                        type="button"
                                        disabled={isBusyOrd}
                                        onClick={() => void runOrderTransition(ord.id, 'approved')}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 font-extrabold text-white hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Approve Order
                                      </button>
                                    )}
                                    {ord.status === 'approved' && (
                                      <button
                                        type="button"
                                        disabled={isBusyOrd}
                                        onClick={() => void runOrderTransition(ord.id, 'shipped')}
                                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-extrabold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                                      >
                                        <Truck className="h-3.5 w-3.5" />
                                        Mark Shipped
                                      </button>
                                    )}
                                    {ord.status === 'shipped' && (
                                      <button
                                        type="button"
                                        disabled={isBusyOrd}
                                        onClick={() => void runOrderTransition(ord.id, 'out_for_delivery')}
                                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                                      >
                                        <Truck className="h-3.5 w-3.5" />
                                        On the Way
                                      </button>
                                    )}
                                    {ord.status === 'out_for_delivery' && (
                                      <button
                                        type="button"
                                        disabled={isBusyOrd}
                                        onClick={() => void runOrderTransition(ord.id, 'delivered')}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#1B4332] px-3 py-1.5 font-extrabold text-white hover:bg-emerald-900 disabled:opacity-50 cursor-pointer"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Mark Delivered
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusyOrd}
                                      onClick={() => void runOrderTransition(ord.id, 'cancelled')}
                                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                      Cancel
                                    </button>
                                    {safeWaUrl && (
                                      <a
                                        href={safeWaUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100"
                                      >
                                        <MessageCircle className="h-3.5 w-3.5" />
                                        WhatsApp
                                      </a>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              ) : adminView === 'expiry' ? (
                <div className="space-y-4">
                  <div className="text-[11px] font-semibold text-slate-500">
                    India Time (IST): <span className="font-mono-tech font-bold text-slate-800">{todayIst}</span>
                  </div>

                  {/* 1. Expired Batches */}
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-rose-900">
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-rose-600" />
                        Expired ({expiryReport.expired.length})
                      </span>
                    </div>
                    {expiryReport.expired.length === 0 ? (
                      <p className="text-xs text-slate-500">No unfinished expired batches.</p>
                    ) : (
                      <div className="space-y-2">
                        {expiryReport.expired.map((row) => (
                          <div
                            key={`${row.product.id}-${row.pack.sizeLabel}-${row.batch.id}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white p-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">
                                {row.product.nameEn} ({row.pack.sizeLabel})
                              </div>
                              <div className="text-[11px] text-rose-700 font-semibold">
                                Batch: {row.batch.batchNumber || '(No #)'} • Expired: {formatExpiryDate(row.batch.expiryDate)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleBatchFinished(row.product.id, row.pack.sizeLabel, row.batch.id)
                                }
                                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              >
                                Mark Finished
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditor(row.product)}
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 2. Expiring Within 90 Days */}
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                      <span>Within 90 days ({expiryReport.within90Days.length})</span>
                    </div>
                    {expiryReport.within90Days.length === 0 ? (
                      <p className="text-xs text-slate-500">No batches expiring within 90 days.</p>
                    ) : (
                      <div className="space-y-2">
                        {expiryReport.within90Days.map((row) => (
                          <div
                            key={`${row.product.id}-${row.pack.sizeLabel}-${row.batch.id}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white p-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-slate-900">
                                  {row.product.nameEn} ({row.pack.sizeLabel})
                                </span>
                                {row.isSellFirst && (
                                  <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                                    Sell first
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-amber-900 font-medium">
                                Batch: {row.batch.batchNumber || '(No #)'} • Exp: {formatExpiryDate(row.batch.expiryDate)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleBatchFinished(row.product.id, row.pack.sizeLabel, row.batch.id)
                                }
                                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                              >
                                Mark Finished
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditor(row.product)}
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3. Batch Missing */}
                  <div className="rounded-2xl border border-slate-200 bg-[#F9FBF9] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>Batch missing ({expiryReport.batchMissing.length})</span>
                    </div>
                    {expiryReport.batchMissing.length === 0 ? (
                      <p className="text-xs text-slate-500">All packs have batch numbers tracked.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {expiryReport.batchMissing.map((row) => (
                          <div
                            key={`${row.product.id}-${row.pack.sizeLabel}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900">{row.product.nameEn}</span>
                              <span className="ml-1.5 text-slate-600">({row.pack.sizeLabel})</span>
                              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                Batch missing
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditor(row.product)}
                              className="shrink-0 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              + Add Batch
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
              <>
              {/* Quick Inventory Filter */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder={isTe ? 'మందు పేరు లేదా రసాయనం వెతకండి...' : 'Search inventory by name or chemical...'}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-[#F9FBF9] pl-9 pr-8 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                {adminSearch && (
                  <button
                    type="button"
                    onClick={() => setAdminSearch('')}
                    aria-label="Clear admin search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {products
                  .filter((p) => {
                    const q = adminSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.nameEn.toLowerCase().includes(q) ||
                      p.nameTe.toLowerCase().includes(q) ||
                      p.activeIngredientEn.toLowerCase().includes(q)
                    );
                  })
                  .map((prod) => {
                    const rawImg = prod.imageUrl || PRODUCT_IMAGES[prod.id] || '/images/products/imi-178.jpg';
                    const thumbSrc = toWebpUrl(rawImg) || rawImg;
                    const confirmingDelete = confirmDeleteId === prod.id;
                    return (
                  <div
                    key={prod.id}
                    className="rounded-2xl border border-slate-200 bg-[#F9FBF9] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={thumbSrc}
                          alt={prod.nameEn}
                          className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-900">
                            {isTe ? prod.nameTe : prod.nameEn}
                          </div>
                          <div className="truncate text-xs text-slate-500">{prod.activeIngredientEn}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleProductWithdrawn(prod.id);
                            setStatusMsg(prod.withdrawn ? 'Product activated!' : 'Product marked Withdrawn!');
                            setTimeout(() => setStatusMsg(''), 2000);
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                            prod.withdrawn
                              ? 'border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                          title={prod.withdrawn ? 'Re-activate product in store' : 'Withdraw product from store'}
                        >
                          {prod.withdrawn ? 'Withdrawn' : 'Active'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor(prod)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          title="Edit product"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                void removeProduct(prod.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(prod.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                            title="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Stock Status Per Pack + Batch Status */}
                    <div className="flex flex-wrap gap-1.5">
                      {prod.packs.map((pk) => {
                        const effectiveInStock = isPackInStock(pk, todayIst);
                        const hasBatches = Boolean(pk.batches && pk.batches.length > 0);
                        const sellFirst = getSellFirstBatch(pk, todayIst);
                        return (
                        <button
                          key={pk.sizeLabel}
                          type="button"
                          onClick={async () => {
                            await togglePackStock(prod.id, pk.sizeLabel);
                            setStatusMsg(`Stock updated: ${prod.nameEn} (${pk.sizeLabel})`);
                            setTimeout(() => setStatusMsg(''), 2000);
                          }}
                          className={`inline-flex flex-wrap items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${effectiveInStock
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                              : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                            }`}
                        >
                          {effectiveInStock ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                          )}
                          <span>
                            {pk.sizeLabel} (₹{pk.priceInr}) — {effectiveInStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                          {!hasBatches ? (
                            <span className="rounded bg-amber-100 px-1 py-0.2 text-[10px] font-bold text-amber-900">
                              Batch missing
                            </span>
                          ) : sellFirst ? (
                            <span className="rounded bg-amber-100 px-1 py-0.2 text-[10px] font-bold text-amber-950">
                              Sell first: {sellFirst.batchNumber ? `${sellFirst.batchNumber} • ` : ''}{formatExpiryDate(sellFirst.expiryDate)}
                            </span>
                          ) : null}
                        </button>
                        );
                      })}
                    </div>
                  </div>
                    );
                  })}
              </div>
              </>
              )}
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
