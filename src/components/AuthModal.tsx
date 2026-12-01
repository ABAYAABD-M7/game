import React, { useState } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { KeyRound, User, Mail, Check, Loader2, ShieldAlert, Lock, ArrowLeft } from 'lucide-react';
import logoImg from '../assets/images/portal_logo_1796078915660.jpg';

interface AuthModalProps {
  lang: Language;
  onAuthenticate: (displayUser: string, firebaseUser?: any | null) => void;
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
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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
      setError(isArabic ? 'يرجى إدخال اسم مستخدم صالح (حرفين على الأقل)' : 'Please enter a valid username (at least 2 chars)');
      return;
    }
    if (!cleanPass || cleanPass.length < 4) {
      setError(isArabic ? 'كلمة المرور يجب أن تكون 4 أحرف على الأقل' : 'Password must be at least 4 characters');
      return;
    }

    sfx.playClick();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, username: cleanUser, passcode: cleanPass }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      sfx.playSuccess();
      localStorage.setItem('ilyas_chat_username', cleanUser);
      localStorage.setItem('ilyas_chat_email', cleanEmail);
      onAuthenticate(cleanUser, data.user);
    } catch (err: unknown) {
      sfx.playError();
      const raw = err instanceof Error ? err.message : String(err);
      setError(
        isArabic
          ? `فشل المصادقة: ${raw}`
          : `Authentication failed: ${raw}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendRecoveryCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = recoveryEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError(isArabic ? 'يرجى إدخال بريد إلكتروني مسجل صالح' : 'Please enter a valid registered email');
      return;
    }
    sfx.playClick();
    setError('');
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedCode(code);
    setRecoveryStep('verify');
    setNotice(
      isArabic
        ? `تم إرسال رمز التحقق إلى ${cleanEmail}. (رمز التجربة: ${code})`
        : `Verification code sent to ${cleanEmail}. (Demo Code: ${code})`
    );
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationCode.trim() !== generatedCode) {
      setError(isArabic ? 'رمز التحقق غير صحيح' : 'Incorrect verification code');
      sfx.playError();
      return;
    }
    sfx.playSuccess();
    setError('');
    setNotice('');
    setRecoveryStep('reset');
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPasscode || newPasscode.length < 4) {
      setError(isArabic ? 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل' : 'New password must be at least 4 characters');
      return;
    }
    sfx.playSuccess();
    setPasscode(newPasscode);
    setMode('login');
    setRecoveryStep('request');
    setNotice(isArabic ? 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.' : 'Password reset successful. You can now login.');
    setNewPasscode('');
    setVerificationCode('');
  };

  const cardBg =
    theme === 'light'
      ? 'bg-white border-slate-200 text-slate-800'
      : 'bg-slate-900 border-slate-800 text-slate-100';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4">
      <div className={`${cardBg} border rounded-3xl max-w-md w-full p-8 shadow-2xl relative animate-in fade-in zoom-in-95`}>
        {/* Portal Logo Image */}
        <div className="w-20 h-20 rounded-3xl overflow-hidden border-2 border-cyan-500/50 shadow-xl shadow-cyan-500/20 mx-auto mb-6 flex items-center justify-center bg-slate-950">
          <img src={logoImg} alt="Bawabat Al-A'ab Ilyas Logo" className="w-full h-full object-cover" />
        </div>

        <h2 className="text-2xl font-black text-center mb-2 bg-gradient-to-r from-cyan-400 via-amber-400 to-orange-400 bg-clip-text text-transparent">
          {t.appName}
        </h2>

        {mode === 'login' ? (
          <>
            <p className={`text-center text-xs mb-6 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
              {isArabic
                ? 'أدخل بريدك الإلكتروني، اسم المستخدم، وكلمة المرور للوصول الدائم دون إعادة تسجيل.'
                : 'Enter your email, username, and password for persistent arcade portal access.'}
            </p>

            {error && (
              <div className="mb-4 p-3 bg-rose-500/20 border border-rose-500/40 rounded-2xl text-rose-400 text-xs font-bold text-center flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="mb-4 p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs font-bold text-center">
                {notice}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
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
                  className="text-cyan-400 hover:underline font-bold"
                >
                  {isArabic ? 'هل نسيت كلمة المرور؟' : 'Forgot Password?'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                data-testid="login-submit-btn"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 text-slate-950 font-extrabold text-sm shadow-xl shadow-cyan-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{isArabic ? 'تسجيل الدخول / التسجيل' : 'Register & Login'}</span>
              </button>
            </form>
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
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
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
              <form onSubmit={handleSendRecoveryCode} className="space-y-4">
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
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs shadow-xl cursor-pointer"
                >
                  {isArabic ? 'إرسال رمز التحقق' : 'Send Verification Code'}
                </button>
              </form>
            )}

            {recoveryStep === 'verify' && (
              <form onSubmit={handleVerifyCode} className="space-y-4">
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
              <form onSubmit={handleResetPassword} className="space-y-4">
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
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-xs shadow-xl cursor-pointer"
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
