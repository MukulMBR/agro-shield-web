import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { useCustomer, type CustomerAuthMethod } from '../context/CustomerContext';
import {
  confirmCustomerPhoneOtp,
  createPhoneRecaptcha,
  isAuthorizedAdminEmail,
  isFirebaseConfigured,
  isValidIndianMobile10,
  loginCustomerWithEmail,
  loginCustomerWithGoogle,
  normalizeIndianMobile10,
  sendCustomerPhoneOtp,
  signupCustomerWithEmail,
} from '../services/firebase';
import { formatIndiaPhone10, useInventory } from '../context/InventoryContext';

type LoginTab = 'phone' | 'google' | 'email';

export function CustomerAuthModal() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const {
    customerUser,
    profile,
    orders,
    isVerifiedCustomer,
    isAuthModalOpen,
    setIsAuthModalOpen,
    authPromptReason,
    saveCustomerProfile,
    syncAfterLogin,
    launchAccountFly,
    signOutCustomer,
  } = useCustomer();
  const { setIsAdminOpen } = useInventory();

  const [activeTab, setActiveTab] = useState<LoginTab>('phone');
  const [signedInTab, setSignedInTab] = useState<'profile' | 'orders'>('profile');
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [editingDetails, setEditingDetails] = useState(false);

  // Phone OTP state
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);

  // Email/Password state
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  // Mandatory profile / mobile state
  const [mandatoryMobile, setMandatoryMobile] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [village, setVillage] = useState('');
  const [pendingMethod, setPendingMethod] = useState<CustomerAuthMethod>('google');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const googleBtnRef = useRef<HTMLButtonElement | null>(null);
  const emailBtnRef = useRef<HTMLButtonElement | null>(null);
  const verifyOtpBtnRef = useRef<HTMLButtonElement | null>(null);
  const saveMobileBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isAuthModalOpen) {
      setErrorMsg(null);
      setOtpConfirmation(null);
      setOtpInput('');
      setEditingDetails(false);
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore recaptcha cleanup warnings
        }
        recaptchaRef.current = null;
      }
      return;
    }

    setFarmerName(profile?.name || customerUser?.displayName || '');
    setVillage(profile?.village || '');
    setMandatoryMobile(profile?.phone || '');
    if (profile?.authMethod) {
      setPendingMethod(profile.authMethod);
    }
  }, [isAuthModalOpen, profile, customerUser]);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthModalOpen, setIsAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const showMandatoryMobileStep =
    Boolean(customerUser && (!profile || !isValidIndianMobile10(profile.phone))) ||
    (isVerifiedCustomer && editingDetails);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const clean10 = normalizeIndianMobile10(phoneInput);
    if (!isValidIndianMobile10(clean10)) {
      setErrorMsg(t('account.invalidPhone'));
      return;
    }

    setBusy(true);
    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore stale verifier
        }
        recaptchaRef.current = null;
      }
      const verifier = createPhoneRecaptcha('customer-phone-recaptcha');
      recaptchaRef.current = verifier;
      const confirmation = await sendCustomerPhoneOtp(clean10, verifier);
      setOtpConfirmation(confirmation);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/billing-not-enabled' ||
        code === 'auth/captcha-check-failed' ||
        code === 'auth/invalid-app-credential'
      ) {
        setErrorMsg(t('account.phoneUnavailable'));
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to send OTP.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation) return;
    setErrorMsg(null);

    const code = otpInput.replace(/\D/g, '');
    if (code.length < 6) {
      setErrorMsg(t('account.invalidOtp'));
      return;
    }

    setBusy(true);
    try {
      const user = await confirmCustomerPhoneOtp(otpConfirmation, code);
      const merged = await syncAfterLogin(user, 'phone');
      const verifiedPhone = normalizeIndianMobile10(merged?.phone || phoneInput);

      if (isValidIndianMobile10(verifiedPhone)) {
        await saveCustomerProfile(
          {
            name: merged?.name || farmerName || '',
            phone: verifiedPhone,
            village: merged?.village || village || '',
            authMethod: 'phone',
          },
          verifyOtpBtnRef.current
        );
        if (authPromptReason === 'cart') {
          window.dispatchEvent(new CustomEvent('agro:cart-unlocked'));
        }
        setIsAuthModalOpen(false);
      } else {
        setPendingMethod('phone');
        setMandatoryMobile(verifiedPhone);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const user = await loginCustomerWithGoogle();
      if (isAuthorizedAdminEmail(user.email)) {
        setIsAuthModalOpen(false);
        setIsAdminOpen(true);
        return;
      }
      setPendingMethod('google');
      const merged = await syncAfterLogin(user, 'google');
      setFarmerName(merged?.name || user.displayName || '');
      setVillage(merged?.village || '');
      setMandatoryMobile(merged?.phone || '');

      if (merged && isValidIndianMobile10(merged.phone)) {
        launchAccountFly(googleBtnRef.current);
        if (authPromptReason === 'cart') {
          window.dispatchEvent(new CustomEvent('agro:cart-unlocked'));
        }
        setIsAuthModalOpen(false);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const user =
        emailMode === 'signup'
          ? await signupCustomerWithEmail(emailInput, passwordInput)
          : await loginCustomerWithEmail(emailInput, passwordInput);
      if (isAuthorizedAdminEmail(user.email)) {
        setIsAuthModalOpen(false);
        setIsAdminOpen(true);
        return;
      }
      setPendingMethod('email');
      const merged = await syncAfterLogin(user, 'email');
      setFarmerName(merged?.name || user.displayName || '');
      setVillage(merged?.village || '');
      setMandatoryMobile(merged?.phone || '');

      if (merged && isValidIndianMobile10(merged.phone)) {
        launchAccountFly(emailBtnRef.current);
        if (authPromptReason === 'cart') {
          window.dispatchEvent(new CustomEvent('agro:cart-unlocked'));
        }
        setIsAuthModalOpen(false);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Email authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMandatoryMobile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const clean10 = normalizeIndianMobile10(mandatoryMobile);
    if (!isValidIndianMobile10(clean10)) {
      setErrorMsg(t('account.invalidPhone'));
      return;
    }

    setBusy(true);
    try {
      await saveCustomerProfile(
        {
          name: farmerName,
          phone: clean10,
          village,
          authMethod: profile?.authMethod || pendingMethod,
        },
        saveMobileBtnRef.current
      );
      setEditingDetails(false);
      if (authPromptReason === 'cart') {
        window.dispatchEvent(new CustomEvent('agro:cart-unlocked'));
      }
      setIsAuthModalOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save mobile number.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await signOutCustomer();
      setEditingDetails(false);
      setOtpConfirmation(null);
      setOtpInput('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-[#0D2118]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('account.title')}
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsAuthModalOpen(false);
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-emerald-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-[#1B4332] px-5 py-4 text-white">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-[#FDE047] uppercase mb-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              +91 Village Ready
            </div>
            <h2 className="font-heading text-lg font-extrabold leading-tight">
              {showMandatoryMobileStep
                ? t('account.stepMobileTitle')
                : isVerifiedCustomer
                  ? t('account.signedInTitle')
                  : t('account.title')}
            </h2>
            <p className="text-xs text-emerald-100/85 mt-0.5 leading-snug">
              {showMandatoryMobileStep ? t('account.stepMobileDesc') : t('account.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {!isFirebaseConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
              Firebase is not configured in this environment.
            </div>
          )}

          {authPromptReason === 'cart' && !showMandatoryMobileStep && !isVerifiedCustomer && (
            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-900">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#EA580C]" />
              <span>{t('account.cartBannerPrompt')}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Mandatory +91 mobile completion step OR edit profile */}
          {showMandatoryMobileStep ? (
            <form onSubmit={handleSaveMandatoryMobile} className="space-y-3.5">
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs font-medium text-amber-900 leading-relaxed">
                {t('account.mandatoryNotice')}
              </div>

              <div>
                <label htmlFor="auth-mandatory-mobile" className="block text-xs font-bold text-[#14261C] mb-1">
                  {t('account.mobileLabel')} *
                </label>
                <div className="flex items-center rounded-xl border border-emerald-300 bg-white focus-within:border-[#1B4332] overflow-hidden">
                  <span className="px-3 py-2.5 bg-emerald-50 text-sm font-extrabold text-[#1B4332] border-r border-emerald-200">
                    +91
                  </span>
                  <input
                    id="auth-mandatory-mobile"
                    name="mandatoryMobile"
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={14}
                    value={mandatoryMobile}
                    onChange={(e) => setMandatoryMobile(normalizeIndianMobile10(e.target.value))}
                    placeholder={t('account.mobilePlaceholder')}
                    className="w-full px-3 py-2.5 text-sm font-bold text-[#14261C] outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-farmer-name" className="block text-xs font-bold text-[#14261C] mb-1">
                  {t('account.farmerNameLabel')}
                </label>
                <input
                  id="auth-farmer-name"
                  name="farmerName"
                  type="text"
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder={t('account.farmerNamePlaceholder')}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm text-[#14261C] outline-none focus:border-[#1B4332]"
                />
              </div>

              <div>
                <label htmlFor="auth-village" className="block text-xs font-bold text-[#14261C] mb-1">
                  {t('account.villageLabel')}
                </label>
                <input
                  id="auth-village"
                  name="village"
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={t('account.villagePlaceholder')}
                  className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm text-[#14261C] outline-none focus:border-[#1B4332]"
                />
              </div>

              <button
                ref={saveMobileBtnRef}
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#15803D] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {busy ? t('account.saving') : t('account.saveMobileBtn')}
              </button>

              {customerUser && !isVerifiedCustomer && (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('account.logoutBtn')}
                </button>
              )}
            </form>
          ) : isVerifiedCustomer && profile ? (
            /* Signed-in Verified Farmer Profile + Order History */
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setSignedInTab('profile')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer ${
                    signedInTab === 'profile'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#14261C]'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{isTe ? 'ప్రొఫైల్' : 'Profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSignedInTab('orders')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer ${
                    signedInTab === 'orders'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#14261C]'
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>
                    {isTe ? 'నా ఆర్డర్లు' : 'My Orders'} ({orders.length})
                  </span>
                </button>
              </div>

              {signedInTab === 'orders' ? (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {orders.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs font-medium text-slate-600">
                      {isTe
                        ? 'ఇంకా ఎటువంటి ఆర్డర్లు లేవు.'
                        : 'No orders placed yet.'}
                    </div>
                  ) : (
                    orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-3 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between font-extrabold text-[#1B4332]">
                          <span className="font-mono-tech">#{ord.id}</span>
                          <span>₹{ord.totalPayable}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {ord.items.map((it) => `${isTe ? it.nameTe : it.nameEn} ×${it.quantity}`).join(', ')}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] font-semibold text-slate-500">
                            {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          <a
                            href={ord.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[10px] font-extrabold text-white"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-emerald-200 bg-[#F4F8F4] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#16A34A]">
                        <UserCheck className="h-3.5 w-3.5" />
                        {t('account.verifiedBadge')}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {profile.authMethod}
                      </span>
                    </div>

                    <div>
                      <div className="text-base font-extrabold text-[#14261C]">
                        {profile.name || 'Annapurna Farmer'}
                      </div>
                      <div className="text-sm font-extrabold text-[#1B4332] mt-0.5">
                        {formatIndiaPhone10(profile.phone)}
                      </div>
                      {profile.village && (
                        <div className="text-xs font-medium text-slate-600 mt-0.5">{profile.village}</div>
                      )}
                      {profile.email && (
                        <div className="text-xs text-slate-500 mt-0.5">{profile.email}</div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setEditingDetails(true)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2.5 text-xs font-extrabold text-[#1B4332] hover:bg-emerald-50 cursor-pointer"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {t('account.editMobileBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={busy}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t('account.logoutBtn')}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Logged-out 3-Method Customer Login */
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-[#F4F8F4] px-3 py-2.5 text-xs font-semibold text-[#1B4332] leading-snug">
                {t('account.mandatoryNotice')}
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('phone');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    activeTab === 'phone'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#14261C]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  {t('account.tabMobile')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('google');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    activeTab === 'google'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#14261C]'
                  }`}
                >
                  <span className="font-bold">G</span>
                  {t('account.tabGoogle')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('email');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    activeTab === 'email'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#14261C]'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  {t('account.tabEmail')}
                </button>
              </div>

              {activeTab === 'phone' && (
                <div className="space-y-3">
                  {!otpConfirmation ? (
                    <form onSubmit={handleSendOtp} className="space-y-3">
                      <div>
                        <label htmlFor="auth-phone-otp" className="block text-xs font-bold text-[#14261C] mb-1">
                          {t('account.mobileLabel')}
                        </label>
                        <div className="flex items-center rounded-xl border border-emerald-300 bg-white focus-within:border-[#1B4332] overflow-hidden">
                          <span className="px-3 py-2.5 bg-emerald-50 text-sm font-extrabold text-[#1B4332] border-r border-emerald-200">
                            +91
                          </span>
                          <input
                            id="auth-phone-otp"
                            name="phoneOtpInput"
                            type="tel"
                            required
                            inputMode="numeric"
                            maxLength={14}
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(normalizeIndianMobile10(e.target.value))}
                            placeholder={t('account.mobilePlaceholder')}
                            className="w-full px-3 py-2.5 text-sm font-bold text-[#14261C] outline-none"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={busy || !isFirebaseConfigured}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#C2410C] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}
                        {busy ? t('account.sendingOtp') : t('account.sendOtp')}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3">
                      <div>
                        <label htmlFor="auth-otp-code" className="block text-xs font-bold text-[#14261C] mb-1">
                          {t('account.otpLabel')} (+91 {normalizeIndianMobile10(phoneInput)})
                        </label>
                        <input
                          id="auth-otp-code"
                          name="otpCode"
                          type="text"
                          required
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={t('account.otpPlaceholder')}
                          className="w-full rounded-xl border border-emerald-300 px-3 py-2.5 text-center text-base font-extrabold tracking-[0.35em] text-[#14261C] outline-none focus:border-[#1B4332]"
                        />
                      </div>
                      <button
                        ref={verifyOtpBtnRef}
                        type="submit"
                        disabled={busy}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#15803D] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        {busy ? t('account.verifyingOtp') : t('account.verifyOtp')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpConfirmation(null);
                          setOtpInput('');
                        }}
                        className="w-full text-center text-xs font-bold text-slate-500 hover:text-[#1B4332] cursor-pointer"
                      >
                        {t('account.changeNumber')}
                      </button>
                    </form>
                  )}
                  <div id="customer-phone-recaptcha" />
                </div>
              )}

              {activeTab === 'google' && (
                <div className="space-y-3 text-center">
                  <p className="text-xs font-medium text-slate-600 leading-relaxed">
                    {t('account.googleSub')}
                  </p>
                  <button
                    ref={googleBtnRef}
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={busy || !isFirebaseConfigured}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-extrabold text-[#14261C] shadow-xs hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#1B4332]" />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-xs font-black text-[#1B4332]">
                        G
                      </span>
                    )}
                    {t('account.googleCta')}
                  </button>
                </div>
              )}

              {activeTab === 'email' && (
                <form onSubmit={handleEmailAuth} className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-emerald-50 p-1">
                    <button
                      type="button"
                      onClick={() => setEmailMode('signin')}
                      className={`rounded-md py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        emailMode === 'signin'
                          ? 'bg-white text-[#1B4332] shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {t('account.emailSignIn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailMode('signup')}
                      className={`rounded-md py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        emailMode === 'signup'
                          ? 'bg-white text-[#1B4332] shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {t('account.emailSignUp')}
                    </button>
                  </div>

                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-bold text-[#14261C] mb-1">
                      {t('account.emailLabel')}
                    </label>
                    <input
                      id="auth-email"
                      name="authEmail"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder={t('account.emailPlaceholder')}
                      className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm text-[#14261C] outline-none focus:border-[#1B4332]"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-bold text-[#14261C] mb-1">
                      {t('account.passwordLabel')}
                    </label>
                    <input
                      id="auth-password"
                      name="authPassword"
                      type="password"
                      required
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={t('account.passwordPlaceholder')}
                      className="w-full rounded-xl border border-emerald-200 px-3 py-2.5 text-sm text-[#14261C] outline-none focus:border-[#1B4332]"
                    />
                  </div>

                  <button
                    ref={emailBtnRef}
                    type="submit"
                    disabled={busy || !isFirebaseConfigured}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#143527] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    {emailMode === 'signup' ? t('account.emailSubmitUp') : t('account.emailSubmitIn')}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
