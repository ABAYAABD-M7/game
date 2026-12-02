import React, { useState } from 'react';
import { signInWithPopup, signInWithRedirect, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  ensureAuthPersistence,
  FIREBASE_PROJECT_ID,
  getFirebaseUserDisplayName,
  googleAuthProvider,
  isPopupFallbackErrorCode,
} from '../lib/firebase';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { isStaticHostResponse, isWebKitPatternError, safeFetchJson } from '../utils/safeFetch';
import {
  loginOrRegisterLocalFallback,
  requestLocalRecoveryFallback,
  resetLocalPasswordFallback,
  sanitizeAuthErrorMessage,
} from '../utils/localAuthFallback';
import { KeyRound, User, Mail, Check, Loader2, ShieldAlert, Lock, ArrowLeft, Copy, ExternalLink } from 'lucide-react';
import { detectClientDeviceInfo } from '../utils/socialAndMultiplayer';
import logoImg from '../assets/images/portal_logo_1796078915660.jpg';

export interface ServerAuthUser {
  uid: string;
  playerId: string;
  email: string;
  displayName: string;
}

interface AuthModalProps {
  lang: Language;
  onAuthenticate: (
    displayUser: string,
    firebaseUser?: FirebaseUser | null,
    sessionToken?: string | null,
    serverUser?: ServerAuthUser | null
  ) => void;
  theme?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  lang,
  onAuthenticate,
  theme,
}) => {
  const t = translations[lang];
  const isArabic = lang === 'ar';
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');

  // Forgot password sub-state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [verificationCode, setVerificationCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanUser = username.trim();
    const cleanPass = passcode.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError(isArabic ? 'يرجى إدخال بريد إلكتروني صالح' : 'Please enter a valid email address');
      return;
    }
    if (!cleanUser || cleanUser.length < 2) {
      setError(
        isArabic
          ? 'يرجى إدخال اسم مستخدم صالح (حرفين على الأقل)'
          : 'Please enter a valid username (at least 2 chars)'
      );
      return;
    }
    if (!cleanPass || cleanPass.length < 4) {
      setError(
        isArabic
          ? 'كلمة المرور يجب أن تكون 4 أحرف على الأقل'
          : 'Password must be at least 4 characters'
      );
      return;
    }

    sfx.playClick();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      const deviceInfo = detectClientDeviceInfo();
      const result = await safeFetchJson<{
        ok?: boolean;
        token?: string;
        user?: ServerAuthUser;
        error?: string;
      }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          username: cleanUser,
          passcode: cleanPass,
          deviceType: deviceInfo.deviceType,
          deviceLabel: deviceInfo.deviceLabel,
        }),
      });

      if (!result.ok || !result.data?.user) {
        if (isStaticHostResponse(result) || (result.error && isWebKitPatternError(result.error))) {
          const fallbackRes = await loginOrRegisterLocalFallback({
            email: cleanEmail,
            username: cleanUser,
            passcode: cleanPass,
          });
          if (!fallbackRes.ok) {
            throw new Error(
              fallbackRes.error.includes('Incorrect password')
                ? isArabic
                  ? 'كلمة المرور غير صحيحة لهذا البريد الإلكتروني.'
                  : 'Incorrect password for this email.'
                : fallbackRes.error
            );
          }
          sfx.playSuccess();
          const verifiedName = fallbackRes.user.displayName || cleanUser;
          localStorage.setItem('ilyas_chat_username', verifiedName);
          localStorage.setItem('ilyas_chat_email', fallbackRes.user.email || cleanEmail);
          localStorage.setItem('ilyas_auth_mode', 'server');
          onAuthenticate(verifiedName, null, null, fallbackRes.user);
          return;
        }
        throw new Error(result.error || (isArabic ? 'فشل تسجيل الدخول' : 'Authentication failed'));
      }

      sfx.playSuccess();
      const verifiedName = result.data.user.displayName || cleanUser;
      localStorage.setItem('ilyas_chat_username', verifiedName);
      localStorage.setItem('ilyas_chat_email', result.data.user.email || cleanEmail);
      localStorage.setItem('ilyas_auth_mode', 'server');
      onAuthenticate(verifiedName, null, result.data.token || null, result.data.user);
    } catch (err: unknown) {
      sfx.playError();
      const raw = err instanceof Error ? err.message : String(err);
      const safeMsg = sanitizeAuthErrorMessage(raw, isArabic);
      setError(isArabic ? `فشل المصادقة: ${safeMsg}` : `Authentication failed: ${safeMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setUnauthorizedHost(null);
    setGoogleLoading(true);
    try {
      // Trigger signInWithPopup synchronously inside the click handler (before any await)
      // so Safari, iOS WebKit, and mobile browsers preserve the user gesture.
      const popupPromise = signInWithPopup(auth, googleAuthProvider);
      sfx.playClick();
      const cred = await popupPromise;
      ensureAuthPersistence().catch(() => {});
      const user = cred.user;
      const displayName = getFirebaseUserDisplayName(user);
      localStorage.setItem('ilyas_chat_username', displayName);
      if (user.email) {
        localStorage.setItem('ilyas_chat_email', user.email);
      }
      localStorage.setItem('ilyas_auth_mode', 'firebase');
      sfx.playSuccess();
      onAuthenticate(displayName, user, null, null);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

      // In standalone tabs / mobile WebViews, automatically fall back to redirect flow if popup is blocked
      if (!isInIframe && isPopupFallbackErrorCode(code)) {
        try {
          await signInWithRedirect(auth, googleAuthProvider);
          return;
        } catch (redirectErr: unknown) {
          const redirectCode = (redirectErr as { code?: string })?.code || '';
          if (redirectCode === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
            setUnauthorizedHost(window.location.hostname);
          }
        }
      }

      sfx.playError();
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError(
          isArabic
            ? 'تم إغلاق نافذة تسجيل الدخول بـ Google قبل الإكمال.'
            : 'Google sign-in window was closed before completing.'
        );
      } else if (code === 'auth/popup-blocked') {
        setError(
          isArabic
            ? 'تم حظر النافذة المنبثقة لـ Google. يرجى السماح بالنوافذ المنبثقة أو استخدام البريد الإلكتروني أعلاه.'
            : 'Google popup was blocked by your browser. Please allow popups or sign in with email above.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedHost(host || null);
        setError(
          isArabic
            ? `النطاق الحالي (${host}) غير مضاف بعد في Authorized domains داخل Firebase Authentication.`
            : `Current domain (${host}) is not listed under Firebase Authentication Authorized domains.`
        );
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        const safeMsg = sanitizeAuthErrorMessage(msg, isArabic);
        setError(isArabic ? `تعذر تسجيل الدخول بـ Google: ${safeMsg}` : `Google sign-in failed: ${safeMsg}`);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSendRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = recoveryEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError(
        isArabic
          ? 'يرجى إدخال بريد إلكتروني مسجل صالح'
          : 'Please enter a valid registered email'
      );
      return;
    }
    sfx.playClick();
    setError('');
    setLoading(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; demoCode?: string; error?: string }>(
        '/api/auth/forgot/request',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
        }
      );

      let code = res.data?.demoCode;
      if (!res.ok || !code) {
        if (isStaticHostResponse(res)) {
          const localRec = requestLocalRecoveryFallback(cleanEmail);
          if (!localRec.ok) {
            throw new Error(localRec.error);
          }
          code = localRec.code;
        } else {
          throw new Error(res.error || 'Could not generate recovery code.');
        }
      }

      setGeneratedCode(code);
      setRecoveryStep('verify');
      setNotice(
        isArabic
          ? `تم إرسال رمز التحقق إلى ${cleanEmail}. (رمز التحقق: ${code})`
          : `Verification code sent to ${cleanEmail}. (Code: ${code})`
      );
    } catch (err: unknown) {
      sfx.playError();
      const raw = err instanceof Error ? err.message : 'Failed to request recovery code.';
      setError(sanitizeAuthErrorMessage(raw, isArabic));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode.trim() || verificationCode.trim() !== generatedCode) {
      setError(isArabic ? 'رمز التحقق غير صحيح' : 'Incorrect verification code');
      sfx.playError();
      return;
    }
    sfx.playSuccess();
    setError('');
    setNotice('');
    setRecoveryStep('reset');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPasscode || newPasscode.trim().length < 4) {
      setError(
        isArabic
          ? 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل'
          : 'New password must be at least 4 characters'
      );
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await safeFetchJson<{ ok?: boolean; error?: string }>('/api/auth/forgot/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail.trim(),
          code: verificationCode.trim(),
          newPasscode: newPasscode.trim(),
        }),
      });
      if (!res.ok) {
        if (isStaticHostResponse(res)) {
          const localReset = await resetLocalPasswordFallback({
            email: recoveryEmail.trim(),
            code: verificationCode.trim(),
            newPasscode: newPasscode.trim(),
          });
          if (!localReset.ok) {
            throw new Error(localReset.error);
          }
        } else {
          throw new Error(res.error || 'Password reset failed.');
        }
      }
      sfx.playSuccess();
      setEmail(recoveryEmail.trim());
      setPasscode(newPasscode.trim());
      setMode('login');
      setRecoveryStep('request');
      setNotice(
        isArabic
          ? 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.'
          : 'Password reset successful. You can now login.'
      );
      setNewPasscode('');
      setVerificationCode('');
    } catch (err: unknown) {
      sfx.playError();
      const raw = err instanceof Error ? err.message : 'Failed to reset password.';
      setError(sanitizeAuthErrorMessage(raw, isArabic));
    } finally {
      setLoading(false);
    }
  };

  const cardBg =
    theme === 'light'
      ? 'bg-white border-slate-200 text-slate-800'
      : 'bg-slate-900 border-slate-800 text-slate-100';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
      <div className={`${cardBg} border rounded-3xl max-w-md w-full p-7 sm:p-8 shadow-2xl relative animate-in fade-in zoom-in-95 my-auto`}>
        {/* Portal Logo Image */}
        <div className="w-20 h-20 rounded-3xl overflow-hidden border-2 border-cyan-500/50 shadow-xl shadow-cyan-500/20 mx-auto mb-5 flex items-center justify-center bg-slate-950">
          <img src={logoImg} alt="Bawabat Al-A'ab Ilyas Logo" className="w-full h-full object-cover" />
        </div>

        <h2 className="text-2xl font-black text-center mb-2 bg-gradient-to-r from-cyan-400 via-amber-400 to-orange-400 bg-clip-text text-transparent">
          {t.appName}
        </h2>

        {mode === 'login' ? (
          <>
            <p className={`text-center text-xs mb-5 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
              {isArabic
                ? 'أدخل بريدك الإلكتروني، اسم المستخدم، وكلمة المرور للوصول الدائم دون إعادة تسجيل.'
                : 'Enter your email, username, and password for persistent arcade portal access.'}
            </p>

            {error && (
              <div className="mb-4 p-3 bg-rose-500/20 border border-rose-500/40 rounded-2xl text-rose-300 text-xs font-bold text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
                {unauthorizedHost && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(unauthorizedHost).catch(() => {});
                        setCopiedDomain(true);
                        setTimeout(() => setCopiedDomain(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/80 border border-rose-400/40 text-[11px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>
                        {copiedDomain
                          ? isArabic
                            ? 'تم النسخ!'
                            : 'Copied!'
                          : isArabic
                          ? 'نسخ النطاق'
                          : 'Copy Domain'}
                      </span>
                    </button>
                    <a
                      href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/50 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isArabic ? 'فتح إعدادات Firebase' : 'Open Firebase Console'}</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {notice && (
              <div className="mb-4 p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs font-bold text-center">
                {notice}
              </div>
            )}

            <form onSubmit={handleLogin} noValidate className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 block px-1">
                  {isArabic ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-cyan-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isArabic ? 'أدخل البريد الإلكتروني...' : 'Enter email address...'}
                    maxLength={254}
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-cyan-400 transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-950'
                        : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 block px-1">
                  {isArabic ? 'اسم المستخدم' : 'Username'}
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3.5 w-4 h-4 text-amber-400" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={isArabic ? 'أدخل اسم المستخدم...' : 'Enter username...'}
                    maxLength={30}
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-amber-400 transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-950'
                        : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 block px-1">
                  {isArabic ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 w-4 h-4 text-orange-400" />
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={isArabic ? 'أدخل كلمة المرور...' : 'Enter password...'}
                    maxLength={50}
                    required
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-orange-400 transition ${
                      theme === 'light'
                        ? 'bg-slate-50 border-slate-300 text-slate-950'
                        : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs px-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setNotice('');
                  }}
                  className="text-cyan-400 hover:underline font-bold cursor-pointer"
                >
                  {isArabic ? 'هل نسيت كلمة المرور؟' : 'Forgot Password?'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                data-testid="login-submit-btn"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 text-slate-950 font-extrabold text-sm shadow-xl shadow-cyan-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{isArabic ? 'تسجيل الدخول / التسجيل' : 'Register & Login'}</span>
              </button>
            </form>

            <div className="relative my-4 flex items-center justify-center">
              <div className="w-full border-t border-slate-700/60" />
              <span
                className={`px-3 text-[11px] font-bold uppercase ${
                  theme === 'light' ? 'bg-white text-slate-500' : 'bg-slate-900 text-slate-400'
                }`}
              >
                {isArabic ? 'أو' : 'OR'}
              </span>
              <div className="w-full border-t border-slate-700/60" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading || googleLoading}
              data-testid="google-login-btn"
              className={`w-full py-3 rounded-2xl border font-bold text-xs transition flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 ${
                theme === 'light'
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800'
                  : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-100'
              }`}
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.3-.2-2H12z"
                  />
                </svg>
              )}
              <span>{isArabic ? 'المتابعة عبر حساب Google' : 'Continue with Google'}</span>
            </button>
          </>
        ) : (
          /* Forgot Password Recovery Flow */
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isArabic ? 'العودة لتسجيل الدخول' : 'Back to Login'}</span>
              </button>
            </div>

            <h3 className="text-sm font-black text-amber-400">
              {isArabic ? 'استعادة كلمة المرور' : 'Account Recovery'}
            </h3>

            {error && (
              <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-2xl text-rose-400 text-xs font-bold text-center">
                {error}
              </div>
            )}

            {notice && (
              <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs font-bold text-center">
                {notice}
              </div>
            )}

            {recoveryStep === 'request' && (
              <form onSubmit={handleSendRecoveryCode} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 block px-1">
                    {isArabic ? 'البريد الإلكتروني المسجل' : 'Registered Email Address'}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-cyan-400" />
                    <input
                      type="email"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder={isArabic ? 'أدخل بريدك الإلكتروني...' : 'Enter your email...'}
                      required
                      className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-cyan-400 transition ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs shadow-xl cursor-pointer disabled:opacity-60"
                >
                  {isArabic ? 'إرسال رمز التحقق' : 'Send Verification Code'}
                </button>
              </form>
            )}

            {recoveryStep === 'verify' && (
              <form onSubmit={handleVerifyCode} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 block px-1">
                    {isArabic ? 'أدخل رمز التحقق (من 6 أرقام)' : 'Enter 6-Digit Code'}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-amber-400" />
                    <input
                      type="text"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      placeholder="123456"
                      maxLength={6}
                      required
                      className={`w-full pl-10 pr-4 py-3 rounded-2xl border font-mono text-center tracking-widest text-sm font-bold focus:outline-none focus:border-amber-400 transition ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs shadow-xl cursor-pointer"
                >
                  {isArabic ? 'تحقق من الرمز' : 'Verify Code'}
                </button>
              </form>
            )}

            {recoveryStep === 'reset' && (
              <form onSubmit={handleResetPassword} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 block px-1">
                    {isArabic ? 'كلمة المرور الجديدة' : 'New Password'}
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-3.5 w-4 h-4 text-emerald-400" />
                    <input
                      type="password"
                      value={newPasscode}
                      onChange={(e) => setNewPasscode(e.target.value)}
                      placeholder={isArabic ? 'أدخل كلمة المرور الجديدة...' : 'Enter new password...'}
                      required
                      className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-emerald-400 transition ${
                        theme === 'light'
                          ? 'bg-slate-50 border-slate-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-white'
                      }`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-xs shadow-xl cursor-pointer disabled:opacity-60"
                >
                  {isArabic ? 'حفظ كلمة المرور الجديدة' : 'Reset Password'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
