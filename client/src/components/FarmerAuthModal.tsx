import React, { useState, useEffect, useRef } from 'react';
import {
  Satellite,
  X,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Sprout,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  KeyRound,
  LogOut,
  RefreshCw,
  ArrowRight,
  Radio,
} from 'lucide-react';
import {
  type AuthFieldErrors,
  type AuthResponse,
  type FarmerProfile,
  checkEmailBounce,
  decodeTokenPayload,
  loginFarmerAccount,
  normalizeEmail,
  requestSignupOtp,
  validateLoginInput,
  validateSignupInput,
  verifyFarmerSession,
  verifySignupOtp,
} from '../services/authService.js';
import {
  playAlertTone,
  playSafeChime,
  playUiClick,
} from '../services/audioEffects.js';

export type AuthModalMode = 'login' | 'signup';

interface FarmerAuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  apiUrl: string;
  currentFarmer: FarmerProfile | null;
  authToken: string | null;
  onClose: () => void;
  onAuthSuccess: (auth: AuthResponse) => void;
  onLogout: () => void;
  onSessionVerified?: (farmer: FarmerProfile) => void;
}

export const FarmerAuthModal: React.FC<FarmerAuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  apiUrl,
  currentFarmer,
  authToken,
  onClose,
  onAuthSuccess,
  onLogout,
  onSessionVerified,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [signupStep, setSignupStep] = useState<'details' | 'otp'>('details');
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [otpBanner, setOtpBanner] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [touched, setTouched] = useState<{
    username?: boolean;
    email?: boolean;
    password?: boolean;
  }>({});
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittingLabel, setSubmittingLabel] = useState<string>('');
  const [verifyingSession, setVerifyingSession] = useState<boolean>(false);
  const [sessionCheckNote, setSessionCheckNote] = useState<string | null>(null);

  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Safety-net delayed bounce check once inside the OTP step (catches slower external MTAs)
  useEffect(() => {
    if (!isOpen || mode !== 'signup' || signupStep !== 'otp' || !email) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      const check = await checkEmailBounce(apiUrl, email);
      if (cancelled || !mountedRef.current) return;
      if (check.bounced) {
        playAlertTone();
        setSignupStep('details');
        setOtpCode('');
        setServerError(
          check.error || `Email "${normalizeEmail(email)}" does not exist.`
        );
      }
    }, 4000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, mode, signupStep, email, apiUrl]);

  if (!isOpen) return null;

  const switchMode = (nextMode: AuthModalMode) => {
    playUiClick();
    setMode(nextMode);
    setSignupStep('details');
    setOtpCode('');
    setOtpBanner(null);
    setServerError(null);
    setFieldErrors({});
    setTouched({});
    setTimeout(() => {
      firstInputRef.current?.focus();
    }, 40);
  };

  const runValidation = (
    nextUsername = username,
    nextEmail = email,
    nextPassword = password
  ): AuthFieldErrors => {
    return mode === 'signup'
      ? validateSignupInput({
        username: nextUsername,
        email: nextEmail,
        password: nextPassword,
      })
      : validateLoginInput({
        email: nextEmail,
        password: nextPassword,
      });
  };

  const handleFieldBlur = (field: 'username' | 'email' | 'password') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors(runValidation());
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || submitting) return;
    setServerError(null);
    setSubmitting(true);
    playUiClick();
    try {
      const otpRes = await requestSignupOtp(apiUrl, { username, email, password });
      playSafeChime();
      setOtpBanner(otpRes.message);
      setResendCooldown(30);
    } catch (err) {
      playAlertTone();
      setServerError((err as Error).message || 'Could not resend verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (mode === 'signup' && signupStep === 'otp') {
      if (!/^\d{6}$/.test(otpCode.trim())) {
        playAlertTone();
        setServerError('Please enter the 6-digit verification code sent to your email.');
        return;
      }

      setSubmitting(true);
      playUiClick();
      try {
        const auth = await verifySignupOtp(apiUrl, {
          username,
          email,
          password,
          otp: otpCode,
        });
        playSafeChime();
        setPassword('');
        setOtpCode('');
        setSignupStep('details');
        onAuthSuccess(auth);
        onClose();
      } catch (err) {
        playAlertTone();
        setServerError((err as Error).message || 'Invalid verification code.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setTouched({ username: true, email: true, password: true });

    const errors = runValidation();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      playAlertTone();
      return;
    }

    setSubmitting(true);
    playUiClick();

    try {
      if (mode === 'signup') {
        setSubmittingLabel('Checking email & sending code...');
        const otpRes = await requestSignupOtp(apiUrl, { username, email, password });

        // Poll IMAP bounce detection twice (~2.2s and ~4.4s) before showing the OTP input
        setSubmittingLabel('Verifying mailbox delivery...');
        for (const delayMs of [2200, 2200]) {
          await new Promise((r) => setTimeout(r, delayMs));
          if (!mountedRef.current) return;
          const bounce = await checkEmailBounce(apiUrl, email);
          if (!mountedRef.current) return;
          if (bounce.bounced) {
            playAlertTone();
            setServerError(
              bounce.error || `Email "${normalizeEmail(email)}" does not exist.`
            );
            return;
          }
        }

        playSafeChime();
        setOtpBanner(otpRes.message);
        setOtpCode('');
        setSignupStep('otp');
        setResendCooldown(30);
      } else {
        setSubmittingLabel('Verifying Credentials...');
        const auth = await loginFarmerAccount(apiUrl, { email, password });
        playSafeChime();
        setPassword('');
        onAuthSuccess(auth);
        onClose();
      }
    } catch (err) {
      playAlertTone();
      setServerError((err as Error).message || 'Authentication failed.');
    } finally {
      setSubmittingLabel('');
      setSubmitting(false);
    }
  };

  const handleVerifySessionNow = async () => {
    if (!authToken) return;
    playUiClick();
    setVerifyingSession(true);
    setSessionCheckNote(null);

    const result = await verifyFarmerSession(apiUrl, authToken);
    setVerifyingSession(false);

    if (result.status === 'authenticated') {
      playSafeChime();
      onSessionVerified?.(result.farmer);
      setSessionCheckNote('Token signature & 7-day expiry verified via GET /auth/me.');
    } else if (result.status === 'unauthorized') {
      playAlertTone();
      onLogout();
    } else {
      setSessionCheckNote('Backend unreachable right now; cached local session kept.');
    }
  };

  const normalizedEmailPreview = normalizeEmail(email);
  const usernameOk = username.trim().length >= 2;
  const emailOk =
    normalizedEmailPreview.includes('@') &&
    normalizedEmailPreview.includes('.') &&
    normalizedEmailPreview.length >= 5;
  const passwordOk = password.length >= 6;
  const duplicateEmailDetected =
    serverError?.toLowerCase().includes('already exists') ?? false;

  const tokenClaims = authToken ? decodeTokenPayload(authToken) : null;
  const expiryDateText = tokenClaims?.exp
    ? new Date(tokenClaims.exp * 1000).toLocaleString()
    : '7 days from sign-in';

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="farmer-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playUiClick();
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-4xl glass-panel-elevated rounded-3xl border border-white/15 overflow-hidden shadow-2xl my-auto">
        {/* Subtle ambient auroral corner glow */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-cyan-500/12 blur-3xl" />

        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            playUiClick();
            onClose();
          }}
          aria-label="Close authentication dialog"
          className="absolute top-4 right-4 z-20 w-11 h-11 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-white/12 text-stone-300 hover:text-white flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {currentFarmer ? (
          /* ============================================================== */
          /* AUTHENTICATED OPERATOR PROFILE & SESSION INSPECTOR VIEW        */
          /* ============================================================== */
          <div className="relative p-6 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-white/10 pr-12">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-green-700 flex items-center justify-center border border-emerald-300/40 shadow-lg shadow-emerald-950/80 shrink-0">
                <ShieldCheck className="w-7 h-7 text-stone-950 stroke-[2.3]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Active Operator Session
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-300">
                    <Radio className="w-3 h-3 animate-pulse motion-reduce:animate-none" />
                    HS256 JWT Verified
                  </span>
                </div>
                <h2
                  id="farmer-auth-title"
                  className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1"
                >
                  {currentFarmer.username}
                </h2>
                <p className="text-sm font-mono text-stone-400">
                  {currentFarmer.email}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#080B0E]/90 border border-white/10 space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400 block">
                  Identity Store
                </span>
                <span className="text-sm font-semibold text-white block">
                  HoldfastFarmers
                </span>
                <span className="text-xs font-mono text-emerald-400 block">
                  DynamoDB Partitioned
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#080B0E]/90 border border-white/10 space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400 block">
                  Crypto Standard
                </span>
                <span className="text-sm font-semibold text-white block">
                  scrypt-64 + HS256
                </span>
                <span className="text-xs font-mono text-cyan-400 block">
                  Timing-Safe Verification
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#080B0E]/90 border border-white/10 space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-stone-400 block">
                  Session Expires
                </span>
                <span className="text-sm font-semibold text-white block">
                  7-Day Token TTL
                </span>
                <span className="text-xs font-mono text-stone-300 block truncate" title={expiryDateText}>
                  {expiryDateText}
                </span>
              </div>
            </div>

            {sessionCheckNote && (
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-200 text-xs sm:text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{sessionCheckNote}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleVerifySessionNow()}
                disabled={verifyingSession}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-200 border border-white/12 hover:border-cyan-400/40 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 text-cyan-400 ${verifyingSession ? 'animate-spin' : ''}`} />
                <span>{verifyingSession ? 'Verifying /auth/me...' : 'Re-Verify Session (/auth/me)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onLogout();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 text-rose-200 border border-rose-500/35 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out Operator</span>
              </button>
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* SPLIT-PANEL REGISTRATION & LOGIN EXPERIENCE                    */
          /* ============================================================== */
          <div className="relative grid grid-cols-1 md:grid-cols-12">
            {/* Left Tactical Mission Briefing Column */}
            <div className="md:col-span-5 bg-[#080B0E]/90 bg-radar-grid border-b md:border-b-0 md:border-r border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-emerald-500/40 via-cyan-400/20 to-lime-400/30 blur-md opacity-80" />
                    <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-green-700 flex items-center justify-center border border-emerald-300/40 shadow-lg shadow-emerald-950/80">
                      <Satellite className="w-6 h-6 text-stone-950 stroke-[2.3]" />
                    </div>
                  </div>
                  <div>
                    <span className="font-display text-xl font-extrabold tracking-tight text-white block leading-none">
                      HOLDFAST
                    </span>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 mt-1 block">
                      Farmer Operator Portal
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2
                    id="farmer-auth-title"
                    className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
                  >
                    {mode === 'login'
                      ? 'Welcome back to Mission Control'
                      : 'Register Your Farm Operator ID'}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    {mode === 'login'
                      ? 'Authenticate with your Holdfast credentials to verify your 7-day JWT session and sync your precision acreage telemetry.'
                      : 'Create an encrypted farmer profile stored in Amazon DynamoDB with salted scrypt credentials and instant session access.'}
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-stone-900/70 border border-white/8">
                    <Sprout className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-white block">
                        Precision Field Portfolio
                      </span>
                      <span className="text-[11px] text-stone-400 block">
                        Link GPS pins, crop profiles &amp; Alexa+ voice checks.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-stone-900/70 border border-white/8">
                    <KeyRound className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-white block">
                        2-Layer Email + Scrypt Security
                      </span>
                      <span className="text-[11px] text-stone-400 block">
                        Live DNS MX verification, 6-digit email OTP &amp; HS256 JWT.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Backend Telemetry Strip */}
              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-400">
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" />
                  HoldfastFarmers
                </span>
                <span>TTL: 7 Days</span>
              </div>
            </div>

            {/* Right Interactive Auth Form Column */}
            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-6">
              {/* Segmented Mode Toggle */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 p-1.5 rounded-2xl bg-[#080B0E] border border-white/12 max-w-sm"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer ${mode === 'login'
                      ? 'bg-gradient-to-r from-emerald-500 to-lime-400 text-stone-950 shadow-lg shadow-emerald-500/20'
                      : 'text-stone-300 hover:text-white'
                    }`}
                >
                  Farmer Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer ${mode === 'signup'
                      ? 'bg-gradient-to-r from-emerald-500 to-lime-400 text-stone-950 shadow-lg shadow-emerald-500/20'
                      : 'text-stone-300 hover:text-white'
                    }`}
                >
                  Register Farm
                </button>
              </div>

              {/* Backend Error Alert */}
              {serverError && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs sm:text-sm flex items-start gap-3"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <p className="font-medium leading-snug">{serverError}</p>
                    {duplicateEmailDetected && mode === 'signup' && (
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 hover:text-emerald-200 underline underline-offset-4 cursor-pointer"
                      >
                        <span>Switch to Farmer Login</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === 'signup' && signupStep === 'otp' ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/35 text-xs sm:text-sm text-emerald-200 space-y-1">
                      <div className="flex items-center gap-2 font-bold text-emerald-300">
                        <Mail className="w-4 h-4" />
                        <span>Real Email Ownership Verification</span>
                      </div>
                      <p className="text-stone-300 text-xs leading-relaxed">
                        {otpBanner ||
                          `Enter the 6-digit verification code sent to ${normalizeEmail(email)} (valid 10 minutes).`}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="farmer-otp"
                        className="block text-xs font-mono font-semibold uppercase tracking-wider text-stone-300 mb-1.5"
                      >
                        6-Digit Verification Code
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="farmer-otp"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full bg-[#080B0E] border border-white/15 focus:border-emerald-400 rounded-xl pl-10 pr-4 py-3.5 text-lg font-mono tracking-[0.4em] text-center text-white placeholder-stone-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick();
                          setSignupStep('details');
                          setServerError(null);
                          setOtpCode('');
                        }}
                        className="text-stone-400 hover:text-white underline underline-offset-4 cursor-pointer"
                      >
                        ← Edit Email
                      </button>

                      <button
                        type="button"
                        disabled={resendCooldown > 0 || submitting}
                        onClick={() => void handleResendOtp()}
                        className="font-semibold text-cyan-400 hover:text-cyan-300 disabled:text-stone-500 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {resendCooldown > 0
                          ? `Resend code in ${resendCooldown}s`
                          : 'Resend 6-digit code'}
                      </button>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={submitting || otpCode.length !== 6}
                        className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm uppercase tracking-wider shadow-xl shadow-emerald-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60 disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none cursor-pointer"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Verifying Code...</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4 stroke-[2.4]" />
                            <span>Verify Email &amp; Create Account</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Username (Registration only) */}
                    {mode === 'signup' && (
                      <div>
                        <label
                          htmlFor="farmer-username"
                          className="block text-xs font-mono font-semibold uppercase tracking-wider text-stone-300 mb-1.5"
                        >
                          Farmer / Operator Name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            ref={firstInputRef}
                            id="farmer-username"
                            name="username"
                            type="text"
                            autoComplete="username"
                            required
                            value={username}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUsername(val);
                              if (touched.username) {
                                setFieldErrors(runValidation(val, email, password));
                              }
                            }}
                            onBlur={() => handleFieldBlur('username')}
                            placeholder="e.g. Somesh Patil"
                            aria-invalid={Boolean(touched.username && fieldErrors.username)}
                            aria-describedby="farmer-username-help"
                            className={`w-full bg-[#080B0E] border rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-stone-500 transition-colors focus:outline-none focus-visible:ring-2 ${touched.username && fieldErrors.username
                                ? 'border-rose-500/60 focus-visible:ring-rose-400'
                                : 'border-white/15 focus:border-emerald-400 focus-visible:ring-emerald-400/50'
                              }`}
                          />
                        </div>
                        <p
                          id="farmer-username-help"
                          className={`mt-1.5 text-xs ${touched.username && fieldErrors.username
                              ? 'text-rose-400'
                              : 'text-stone-400'
                            }`}
                        >
                          {touched.username && fieldErrors.username
                            ? fieldErrors.username
                            : 'Minimum 2 characters. Displayed on your Holdfast operator badge.'}
                        </p>
                      </div>
                    )}

                    {/* Email */}
                    <div>
                      <label
                        htmlFor="farmer-email"
                        className="block text-xs font-mono font-semibold uppercase tracking-wider text-stone-300 mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={mode === 'login' ? firstInputRef : undefined}
                          id="farmer-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEmail(val);
                            if (touched.email) {
                              setFieldErrors(runValidation(username, val, password));
                            }
                          }}
                          onBlur={() => handleFieldBlur('email')}
                          placeholder="farmer@holdfast-ag.com"
                          aria-invalid={Boolean(touched.email && fieldErrors.email)}
                          aria-describedby="farmer-email-help"
                          className={`w-full bg-[#080B0E] border rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-stone-500 transition-colors focus:outline-none focus-visible:ring-2 ${touched.email && fieldErrors.email
                              ? 'border-rose-500/60 focus-visible:ring-rose-400'
                              : 'border-white/15 focus:border-emerald-400 focus-visible:ring-emerald-400/50'
                            }`}
                        />
                      </div>
                      <p
                        id="farmer-email-help"
                        className={`mt-1.5 text-xs ${touched.email && fieldErrors.email
                            ? 'text-rose-400'
                            : 'text-stone-400'
                          }`}
                      >
                        {touched.email && fieldErrors.email
                          ? fieldErrors.email
                          : 'Normalized automatically to lowercase as your DynamoDB key.'}
                      </p>
                    </div>

                    {/* Password */}
                    <div>
                      <label
                        htmlFor="farmer-password"
                        className="block text-xs font-mono font-semibold uppercase tracking-wider text-stone-300 mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="farmer-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                          required
                          value={password}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPassword(val);
                            if (touched.password) {
                              setFieldErrors(runValidation(username, email, val));
                            }
                          }}
                          onBlur={() => handleFieldBlur('password')}
                          placeholder={
                            mode === 'signup'
                              ? 'Create at least 6 characters'
                              : 'Enter your operator password'
                          }
                          aria-invalid={Boolean(touched.password && fieldErrors.password)}
                          aria-describedby="farmer-password-help"
                          className={`w-full bg-[#080B0E] border rounded-xl pl-10 pr-12 py-3 text-sm text-white placeholder-stone-500 transition-colors focus:outline-none focus-visible:ring-2 ${touched.password && fieldErrors.password
                              ? 'border-rose-500/60 focus-visible:ring-rose-400'
                              : 'border-white/15 focus:border-emerald-400 focus-visible:ring-emerald-400/50'
                            }`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            playUiClick();
                            setShowPassword((prev) => !prev);
                          }}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg text-stone-400 hover:text-white flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <p
                        id="farmer-password-help"
                        className={`mt-1.5 text-xs ${touched.password && fieldErrors.password
                            ? 'text-rose-400'
                            : 'text-stone-400'
                          }`}
                      >
                        {touched.password && fieldErrors.password
                          ? fieldErrors.password
                          : mode === 'signup'
                            ? 'Minimum 6 characters. Salted with 16 random bytes & scrypt hashed.'
                            : 'Password managers and paste are fully supported.'}
                      </p>
                    </div>

                    {/* Live Validation Checklist (Signup Mode) */}
                    {mode === 'signup' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${usernameOk
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : 'bg-stone-900/80 border-white/10 text-stone-400'
                            }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          2+ char name
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${emailOk
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : 'bg-stone-900/80 border-white/10 text-stone-400'
                            }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Valid email
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${passwordOk
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : 'bg-stone-900/80 border-white/10 text-stone-400'
                            }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          6+ char password
                        </span>
                      </div>
                    )}

                    {/* Submit CTA */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-stone-950 font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm uppercase tracking-wider shadow-xl shadow-emerald-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60 disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none cursor-pointer"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>
                              {submittingLabel ||
                                (mode === 'signup'
                                  ? 'Checking Email & Sending Code...'
                                  : 'Verifying Credentials...')}
                            </span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4 stroke-[2.4]" />
                            <span>
                              {mode === 'signup'
                                ? 'Send Verification Code'
                                : 'Sign In to Mission Control'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </form>

              {/* Footer Mode Switcher */}
              <div className="pt-2 border-t border-white/8 text-xs text-stone-400 flex items-center justify-between gap-2">
                <span>
                  {mode === 'login'
                    ? 'New farm operator on Holdfast?'
                    : 'Already registered in HoldfastFarmers?'}
                </span>
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                  className="font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  {mode === 'login' ? 'Create Account →' : 'Sign In →'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
