import React, { useState } from 'react';
import { signInWithPopup, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { Sparkles, ShieldCheck, User, Check, Loader2 } from 'lucide-react';

interface AuthModalProps {
  lang: Language;
  onAuthenticate: (displayUser: string, firebaseUser?: FirebaseUser | null) => void;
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
  const [usernameInput, setUsernameInput] = useState('');

  const handleGoogleSignIn = async () => {
    sfx.playClick();
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const user = result.user;
      const label = user.displayName || user.email || user.uid;
      sfx.playSuccess();
      onAuthenticate(label, user);
    } catch (err: unknown) {
      sfx.playError();
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
        setError(
          isArabic
            ? 'تم إغلاق نافذة تسجيل الدخول قبل الإتمام.'
            : 'Sign-in popup was closed before completing.'
        );
      } else if (raw.includes('popup-blocked')) {
        setError(
          isArabic
            ? 'حظر المتصفح النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة.'
            : 'Popup blocked by browser. Please allow popups.'
        );
      } else {
        setError(
          isArabic
            ? `تعذر تسجيل الدخول عبر جوجل: ${raw}`
            : `Google sign-in failed: ${raw}`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCustomNameLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = usernameInput.trim();
    if (!clean) {
      setError(isArabic ? 'يرجى إدخال اسم اللاعب للمتابعة' : 'Please enter your player name to continue');
      return;
    }
    sfx.playSuccess();
    localStorage.setItem('ilyas_chat_username', clean);
    onAuthenticate(clean, null);
  };

  const cardBg =
    theme === 'light'
      ? 'bg-white border-slate-200 text-slate-800'
      : 'bg-slate-900 border-slate-800 text-slate-100';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4">
      <div className={`${cardBg} border rounded-3xl max-w-md w-full p-8 shadow-2xl relative animate-in fade-in zoom-in-95`}>
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-amber-500/20">
          <Sparkles className="w-8 h-8 text-slate-950 animate-pulse" />
        </div>

        <h2 className="text-2xl font-black text-center mb-2 bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400 bg-clip-text text-transparent">
          {t.appName}
        </h2>
        <p className={`text-center text-xs mb-6 leading-relaxed ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
          {isArabic
            ? 'تسجيل الدخول أو إدخال اسمك مطلوب للوصول إلى الألعاب، الدردشة، ولوحة المتصدرين.'
            : 'Login or entering your player name is mandatory to access games, global chat, and leaderboard.'}
        </p>

        {error && (
          <div className="mb-4 p-3 bg-rose-500/20 border border-rose-500/40 rounded-2xl text-rose-400 text-xs font-bold text-center">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            data-testid="google-signin-btn"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm shadow-xl shadow-amber-500/20 transition flex items-center justify-center gap-2.5"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{t.auth.googleSignIn}</span>
          </button>

          <div className="relative flex py-2 items-center">
            <div className={`flex-grow border-t ${theme === 'light' ? 'border-slate-200' : 'border-slate-800'}`}></div>
            <span className={`flex-shrink mx-4 text-[10px] font-bold uppercase tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>
              {isArabic ? 'أو أدخل اسمك' : 'Or Enter Name'}
            </span>
            <div className={`flex-grow border-t ${theme === 'light' ? 'border-slate-200' : 'border-slate-800'}`}></div>
          </div>

          <form onSubmit={handleCustomNameLogin} className="space-y-3">
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder={isArabic ? 'أدخل اسمك المستعار للبدء...' : 'Enter your display name to start...'}
                maxLength={30}
                required
                className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-xs font-medium focus:outline-none focus:border-amber-500 transition ${
                  theme === 'light'
                    ? 'bg-slate-50 border-slate-300 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
            </div>
            <button
              type="submit"
              className={`w-full py-3 rounded-2xl border font-bold text-xs transition flex items-center justify-center gap-2 shadow-md ${
                theme === 'light'
                  ? 'bg-slate-900 text-white hover:bg-slate-800 border-slate-900'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-cyan-300'
              }`}
            >
              <Check className="w-4 h-4 text-cyan-400" />
              <span>{isArabic ? 'بدء اللعب بالاسم' : 'Start Playing with Name'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
