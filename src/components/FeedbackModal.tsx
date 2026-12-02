import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { safeFetchJson } from '../utils/safeFetch';
import {
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus,
  calculateFeedbackSummary,
  exportFeedbacksToCsv,
  filterFeedbacks,
  isOwnerAuthorized,
} from '../utils/feedback';
import {
  X,
  Star,
  Send,
  ShieldCheck,
  Lock,
  Download,
  RotateCw,
  Trash2,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  Bug,
  Gamepad2,
  Lightbulb,
  Heart,
  Volume2,
  Filter,
  Search,
} from 'lucide-react';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  currentUser: string | null;
  initialTab?: 'submit' | 'owner';
  onSubmitted?: (rating: number) => void;
}

const CATEGORY_ICONS: Record<FeedbackCategory, React.ReactNode> = {
  gameplay: <Gamepad2 className="w-4 h-4 text-cyan-400" />,
  bug: <Bug className="w-4 h-4 text-rose-400" />,
  suggestion: <Lightbulb className="w-4 h-4 text-amber-400" />,
  audio_visual: <Volume2 className="w-4 h-4 text-violet-400" />,
  compliment: <Heart className="w-4 h-4 text-emerald-400" />,
  other: <MessageSquare className="w-4 h-4 text-slate-400" />,
};

const CATEGORY_COLORS: Record<FeedbackCategory, { bg: string; text: string; border: string }> = {
  gameplay: { bg: 'bg-cyan-500/15', text: 'text-cyan-300', border: 'border-cyan-500/30' },
  bug: { bg: 'bg-rose-500/15', text: 'text-rose-300', border: 'border-rose-500/30' },
  suggestion: { bg: 'bg-amber-500/15', text: 'text-amber-300', border: 'border-amber-500/30' },
  audio_visual: { bg: 'bg-violet-500/15', text: 'text-violet-300', border: 'border-violet-500/30' },
  compliment: { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/30' },
  other: { bg: 'bg-slate-500/15', text: 'text-slate-300', border: 'border-slate-500/30' },
};

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme = 'dark',
  currentUser,
  initialTab = 'submit',
  onSubmitted,
}) => {
  const t = translations[lang];
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState<'submit' | 'owner'>(initialTab);

  // Submit form state
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<FeedbackCategory>('compliment');
  const [authorName, setAuthorName] = useState<string>(currentUser || '');
  const [email, setEmail] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Owner state
  const [ownerKeyInput, setOwnerKeyInput] = useState<string>('');
  const [ownerKeyError, setOwnerKeyError] = useState<string | null>(null);
  const [isOwnerUnlocked, setIsOwnerUnlocked] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('ilyas_owner_unlocked');
      if (stored === 'true') return true;
      if (
        currentUser &&
        (currentUser.toLowerCase() === 'aza12ghmi80' ||
          currentUser.toLowerCase() === 'aza12ghmi80@gmail.com')
      ) {
        return true;
      }
    }
    return false;
  });

  const [ownerFeedbacks, setOwnerFeedbacks] = useState<FeedbackItem[]>([]);
  const [isLoadingFeedbacks, setIsLoadingFeedbacks] = useState(false);
  const [filterCategory, setFilterCategory] = useState<'all' | FeedbackCategory>('all');
  const [filterRating, setFilterRating] = useState<'all' | number>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | FeedbackStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (currentUser && !authorName) {
      setAuthorName(currentUser);
    }
  }, [currentUser, authorName]);

  // Load feedbacks for owner
  const fetchFeedbacks = useCallback(async () => {
    setIsLoadingFeedbacks(true);
    try {
      const passcode = localStorage.getItem('ilyas_owner_passcode') || 'ilyas2026';
      const res = await safeFetchJson<{ feedbacks?: FeedbackItem[] }>('/api/feedback', {
        headers: {
          'x-owner-passcode': passcode,
          'x-owner-email': 'aza12ghmi80@gmail.com',
        },
      });
      if (res.ok && res.data && Array.isArray(res.data.feedbacks)) {
        setOwnerFeedbacks(res.data.feedbacks);
      }
    } catch {
      // ignore fetch errors
    } finally {
      setIsLoadingFeedbacks(false);
    }
  }, []);

  useEffect(() => {
    if (isOwnerUnlocked && activeTab === 'owner' && isOpen) {
      fetchFeedbacks();
    }
  }, [isOwnerUnlocked, activeTab, isOpen, fetchFeedbacks]);

  if (!isOpen) return null;

  const handleUnlockOwner = (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerKeyError(null);
    const key = ownerKeyInput.trim();
    const authorized = isOwnerAuthorized({
      email: key,
      passcode: key,
      username: key,
    });

    if (authorized) {
      sfx.playSuccess();
      setIsOwnerUnlocked(true);
      try {
        localStorage.setItem('ilyas_owner_unlocked', 'true');
        localStorage.setItem('ilyas_owner_passcode', key);
      } catch {
        // ignore
      }
      fetchFeedbacks();
    } else {
      sfx.playError();
      setOwnerKeyError(t.feedback.invalidOwner);
    }
  };

  const handleLockOwner = () => {
    sfx.playClick();
    setIsOwnerUnlocked(false);
    try {
      localStorage.removeItem('ilyas_owner_unlocked');
      localStorage.removeItem('ilyas_owner_passcode');
    } catch {
      // ignore
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nameToSubmit = authorName.trim() || currentUser || (lang === 'ar' ? 'لاعب كريم' : 'Player');
    if (!message.trim() || message.trim().length < 3) {
      setFormError(
        lang === 'ar'
          ? 'يرجى كتابة رسالة واضحة لا تقل عن 3 أحرف.'
          : 'Please write a message with at least 3 characters.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        authorName: nameToSubmit,
        email: email.trim() || undefined,
        rating,
        category,
        message: message.trim(),
      };

      const res = await safeFetchJson<{ feedback?: FeedbackItem; error?: string }>('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(res.error || res.data?.error || 'Failed to submit feedback');
      }

      if (res.data?.feedback) {
        const createdFeedback = res.data.feedback;
        setOwnerFeedbacks((prev) => [createdFeedback, ...prev]);
      }

      sfx.playSuccess();
      setSubmitSuccess(true);
      onSubmitted?.(rating);
    } catch (err) {
      sfx.playError();
      setFormError(
        err instanceof Error ? err.message : lang === 'ar' ? 'حدث خطأ أثناء الإرسال' : 'Failed to submit feedback'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: FeedbackStatus) => {
    sfx.playClick();
    try {
      const passcode = localStorage.getItem('ilyas_owner_passcode') || 'ilyas2026';
      const res = await fetch(`/api/feedback/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-passcode': passcode,
          'x-owner-email': 'aza12ghmi80@gmail.com',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setOwnerFeedbacks((prev) =>
          prev.map((f) => (f.id === id ? { ...f, status: newStatus } : f))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    sfx.playClick();
    if (!confirm(lang === 'ar' ? 'هل أنت متأكد من حذف هذا التقييم؟' : 'Are you sure you want to delete this feedback?')) {
      return;
    }
    try {
      const passcode = localStorage.getItem('ilyas_owner_passcode') || 'ilyas2026';
      const res = await fetch(`/api/feedback/${id}`, {
        method: 'DELETE',
        headers: {
          'x-owner-passcode': passcode,
          'x-owner-email': 'aza12ghmi80@gmail.com',
        },
      });
      if (res.ok) {
        setOwnerFeedbacks((prev) => prev.filter((f) => f.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleExportCsv = () => {
    sfx.playSuccess();
    const csvContent = exportFeedbacksToCsv(ownerFeedbacks);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ilyas_feedbacks_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const summary = calculateFeedbackSummary(ownerFeedbacks);
  const filteredFeedbacks = filterFeedbacks(ownerFeedbacks, {
    category: filterCategory,
    rating: filterRating,
    status: filterStatus,
    searchQuery,
  });

  const activeStarNumber = hoverRating || rating;
  const starDescription = t.feedback.starsLabels[activeStarNumber as 1 | 2 | 3 | 4 | 5];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div
        className={`relative w-full max-w-3xl my-auto rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-slate-800/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
                {t.feedback.modalTitle}
              </h2>
              <p className="text-xs text-slate-400 max-w-md hidden sm:block">
                {t.feedback.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-feedback-modal-btn"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center px-4 sm:px-6 pt-3 border-b border-slate-800/40 gap-2 shrink-0">
          <button
            type="button"
            data-testid="tab-submit-feedback"
            onClick={() => {
              sfx.playClick();
              setActiveTab('submit');
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold border-b-2 transition ${
              activeTab === 'submit'
                ? 'border-amber-500 text-amber-400 bg-amber-500/10'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{t.feedback.tabSubmit}</span>
          </button>

          <button
            type="button"
            data-testid="tab-owner-dashboard"
            onClick={() => {
              sfx.playClick();
              setActiveTab('owner');
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold border-b-2 transition ${
              activeTab === 'owner'
                ? 'border-amber-500 text-amber-400 bg-amber-500/10'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>{t.feedback.tabOwner}</span>
            {ownerFeedbacks.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-black">
                {ownerFeedbacks.length}
              </span>
            )}
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'submit' && (
            <>
              {submitSuccess ? (
                <div className="text-center py-10 px-4 space-y-4 animate-scale-up">
                  <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h3 className="text-xl font-black text-white">
                    {lang === 'ar' ? 'تم استلام تقييمك بنجاح!' : 'Feedback Received Successfully!'}
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto">
                    {t.feedback.successToast}
                  </p>
                  <div className="flex items-center justify-center gap-1 text-amber-400 pt-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-6 h-6 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`}
                      />
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setSubmitSuccess(false);
                        setMessage('');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition border border-slate-700"
                    >
                      {lang === 'ar' ? 'إرسال رأي آخر' : 'Send Another Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        onClose();
                      }}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-amber-500/20 transition"
                    >
                      {lang === 'ar' ? 'تم، العودة للألعاب' : 'Done, Return to Portal'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitFeedback} className="space-y-5">
                  {/* Rating Selector */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/20 text-center space-y-2">
                    <label className="text-xs font-black uppercase tracking-wider text-amber-400 block">
                      {t.feedback.ratingLabel}
                    </label>

                    <div className="flex items-center justify-center gap-2 sm:gap-3 py-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const filled = star <= activeStarNumber;
                        return (
                          <button
                            key={star}
                            type="button"
                            data-testid={`star-rating-btn-${star}`}
                            onClick={() => {
                              sfx.playClick();
                              setRating(star);
                            }}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            className="p-1 rounded-xl hover:scale-125 transition-transform cursor-pointer"
                            aria-label={`${star} Stars`}
                          >
                            <Star
                              className={`w-8 h-8 sm:w-10 sm:h-10 transition ${
                                filled
                                  ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                                  : 'text-slate-600'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-xs font-bold text-amber-300">
                      {starDescription}
                    </div>
                  </div>

                  {/* Category Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300">
                      {t.feedback.categoryLabel}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(
                        [
                          'gameplay',
                          'bug',
                          'suggestion',
                          'audio_visual',
                          'compliment',
                          'other',
                        ] as FeedbackCategory[]
                      ).map((catKey) => {
                        const isSelected = category === catKey;
                        const colors = CATEGORY_COLORS[catKey];
                        return (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => {
                              sfx.playClick();
                              setCategory(catKey);
                            }}
                            className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition text-start ${
                              isSelected
                                ? `${colors.bg} ${colors.text} ${colors.border} ring-1 ring-amber-400/40`
                                : isLight
                                ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                                : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/60 text-slate-300'
                            }`}
                          >
                            {CATEGORY_ICONS[catKey]}
                            <span className="truncate">{t.feedback.categories[catKey]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Author Name & Optional Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-300">
                        {t.feedback.nameLabel}
                      </label>
                      <input
                        type="text"
                        data-testid="feedback-author-input"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder={t.feedback.namePlaceholder}
                        maxLength={80}
                        required
                        className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border transition focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900'
                            : 'bg-slate-800/80 border-slate-700 text-slate-100'
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-300">
                        {t.feedback.emailLabel}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.feedback.emailPlaceholder}
                        maxLength={254}
                        className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border transition focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900'
                            : 'bg-slate-800/80 border-slate-700 text-slate-100'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Message Field */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-bold text-slate-300">
                        {t.feedback.messageLabel}
                      </label>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {message.length} / 1000
                      </span>
                    </div>
                    <textarea
                      data-testid="feedback-message-textarea"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t.feedback.messagePlaceholder}
                      rows={4}
                      maxLength={1000}
                      required
                      className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border transition focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                        isLight
                          ? 'bg-slate-50 border-slate-300 text-slate-900'
                          : 'bg-slate-800/80 border-slate-700 text-slate-100'
                      }`}
                    />
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                      {formError}
                    </div>
                  )}

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      data-testid="submit-feedback-btn"
                      disabled={isSubmitting || !message.trim()}
                      className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-sm sm:text-base shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <RotateCw className="w-4 h-4 animate-spin" />
                          <span>{t.feedback.submitting}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>{t.feedback.submitBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {activeTab === 'owner' && (
            <>
              {!isOwnerUnlocked ? (
                /* Owner Unlock Screen */
                <div className="max-w-md mx-auto py-8 text-center space-y-4 animate-scale-up">
                  <div className="w-16 h-16 mx-auto rounded-3xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/15">
                    <Lock className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white">
                      {t.feedback.ownerUnlockTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {t.feedback.ownerUnlockSubtitle}
                    </p>
                  </div>

                  <form onSubmit={handleUnlockOwner} className="space-y-3 pt-2 text-start">
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        {t.feedback.ownerEmailOrPass}
                      </label>
                      <input
                        type="password"
                        data-testid="owner-auth-input"
                        value={ownerKeyInput}
                        onChange={(e) => setOwnerKeyInput(e.target.value)}
                        placeholder={t.feedback.ownerPlaceholder}
                        required
                        className={`w-full px-4 py-3 rounded-xl text-xs sm:text-sm border transition focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-900'
                            : 'bg-slate-800/80 border-slate-700 text-slate-100'
                        }`}
                      />
                    </div>

                    {ownerKeyError && (
                      <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                        {ownerKeyError}
                      </div>
                    )}

                    <button
                      type="submit"
                      data-testid="owner-unlock-submit-btn"
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t.feedback.unlockBtn}</span>
                    </button>
                  </form>
                </div>
              ) : (
                /* Owner Dashboard View */
                <div className="space-y-5 animate-fade-in">
                  {/* Top Bar with Owner Badge & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-amber-400" />
                      <span className="text-xs font-bold text-amber-300">
                        {lang === 'ar' ? 'بوابة المالك المعتمد: aza12ghmi80@gmail.com' : 'Verified Owner: aza12ghmi80@gmail.com'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={fetchFeedbacks}
                        title={t.feedback.refresh}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition"
                      >
                        <RotateCw className={`w-3.5 h-3.5 ${isLoadingFeedbacks ? 'animate-spin' : ''}`} />
                        <span className="hidden sm:inline">{t.feedback.refresh}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportCsv}
                        title={t.feedback.exportCsv}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t.feedback.exportCsv}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLockOwner}
                        className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold border border-rose-500/30 transition"
                        title="Lock Dashboard"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center">
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        {t.feedback.totalReviews}
                      </div>
                      <div className="text-2xl font-black text-white mt-1">
                        {summary.totalCount}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center">
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        {t.feedback.avgRating}
                      </div>
                      <div className="text-2xl font-black text-amber-400 mt-1 flex items-center justify-center gap-1">
                        <span>{summary.averageRating}</span>
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400 inline" />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60 text-center col-span-2 sm:col-span-2">
                      <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                        {lang === 'ar' ? 'توزيع التقييمات' : 'Rating Distribution'}
                      </div>
                      <div className="space-y-1">
                        {([5, 4, 3, 2, 1] as const).map((s) => {
                          const count = summary.ratingDistribution[s];
                          const pct = summary.totalCount > 0 ? Math.round((count / summary.totalCount) * 100) : 0;
                          return (
                            <div key={s} className="flex items-center gap-1.5 text-[10px]">
                              <span className="w-4 text-amber-400 font-bold">{s}★</span>
                              <div className="flex-1 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                                <div
                                  className="h-full bg-amber-400 rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-6 text-slate-400 text-end font-mono">{count}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-800/30 border border-slate-800">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 rtl:right-3 rtl:left-auto" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.feedback.searchPlaceholder}
                        className={`w-full py-2 pl-9 pr-3 rtl:pr-9 rtl:pl-3 rounded-xl text-xs border transition focus:outline-none ${
                          isLight
                            ? 'bg-white border-slate-200 text-slate-900'
                            : 'bg-slate-900/90 border-slate-700 text-slate-100'
                        }`}
                      />
                    </div>

                    {/* Category Filter */}
                    <select
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value as 'all' | FeedbackCategory)}
                      aria-label={t.feedback.filterCategory}
                      className={`py-2 px-3 rounded-xl text-xs border transition ${
                        isLight
                          ? 'bg-white border-slate-200 text-slate-900'
                          : 'bg-slate-900/90 border-slate-700 text-slate-100'
                      }`}
                    >
                      <option value="all">{t.feedback.allCategories}</option>
                      <option value="gameplay">{t.feedback.categories.gameplay}</option>
                      <option value="bug">{t.feedback.categories.bug}</option>
                      <option value="suggestion">{t.feedback.categories.suggestion}</option>
                      <option value="audio_visual">{t.feedback.categories.audio_visual}</option>
                      <option value="compliment">{t.feedback.categories.compliment}</option>
                      <option value="other">{t.feedback.categories.other}</option>
                    </select>

                    {/* Star Rating Filter */}
                    <select
                      value={filterRating}
                      onChange={(e) =>
                        setFilterRating(e.target.value === 'all' ? 'all' : Number(e.target.value))
                      }
                      aria-label={t.feedback.filterRating}
                      className={`py-2 px-3 rounded-xl text-xs border transition ${
                        isLight
                          ? 'bg-white border-slate-200 text-slate-900'
                          : 'bg-slate-900/90 border-slate-700 text-slate-100'
                      }`}
                    >
                      <option value="all">{t.feedback.allRatings}</option>
                      <option value="5">5 ⭐</option>
                      <option value="4">4 ⭐</option>
                      <option value="3">3 ⭐</option>
                      <option value="2">2 ⭐</option>
                      <option value="1">1 ⭐</option>
                    </select>
                  </div>

                  {/* Feedback Cards List */}
                  <div className="space-y-3">
                    {filteredFeedbacks.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        {t.feedback.noFeedbacksFound}
                      </div>
                    ) : (
                      filteredFeedbacks.map((fb) => {
                        const colors = CATEGORY_COLORS[fb.category] || CATEGORY_COLORS.other;
                        return (
                          <div
                            key={fb.id}
                            className={`p-4 rounded-2xl border transition space-y-2.5 ${
                              fb.status === 'starred'
                                ? 'bg-amber-500/10 border-amber-500/30'
                                : isLight
                                ? 'bg-slate-50 border-slate-200'
                                : 'bg-slate-800/40 border-slate-700/60'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-white">
                                  {fb.authorName}
                                </span>
                                {fb.email && (
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    ({fb.email})
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1 ${colors.bg} ${colors.text} ${colors.border}`}
                                >
                                  {CATEGORY_ICONS[fb.category]}
                                  <span>{t.feedback.categories[fb.category]}</span>
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="flex items-center text-amber-400">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                      key={s}
                                      className={`w-3.5 h-3.5 ${
                                        s <= fb.rating
                                          ? 'fill-amber-400 text-amber-400'
                                          : 'text-slate-600'
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  {new Date(fb.createdAt).toLocaleDateString(
                                    lang === 'ar' ? 'ar-EG' : 'en-US',
                                    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                                  )}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                              {fb.message}
                            </p>

                            {/* Owner Action Buttons */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-700/40 text-xs">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateStatus(
                                      fb.id,
                                      fb.status === 'starred' ? 'new' : 'starred'
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition ${
                                    fb.status === 'starred'
                                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                      : 'bg-slate-700/50 border-slate-600/50 text-slate-300 hover:bg-slate-700'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3 text-amber-400" />
                                  <span>{t.feedback.markStarred}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateStatus(
                                      fb.id,
                                      fb.status === 'reviewed' ? 'new' : 'reviewed'
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition ${
                                    fb.status === 'reviewed'
                                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                      : 'bg-slate-700/50 border-slate-600/50 text-slate-300 hover:bg-slate-700'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                  <span>{t.feedback.markReviewed}</span>
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeleteFeedback(fb.id)}
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 transition"
                                title={t.feedback.delete}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
