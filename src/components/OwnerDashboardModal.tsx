import React, { useState, useEffect, useMemo } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { safeFetchJson } from '../utils/safeFetch';
import {
  isDuplicateImage,
  loadPersonalGallery,
  PERSONAL_PHOTOS,
  PersonalGalleryState,
  resetPersonalGallery,
  savePersonalGallery,
  setUserAvatarPhoto,
  buildPersonalPhotoDataUrl,
  MAX_CUSTOM_GALLERY_PHOTOS,
  getCustomPhotosFromState,
  savePhotoDescription,
} from '../utils/personalGallery';
import {
  clearAuditLogs,
  exportAuditLogsToCsv,
  filterAuditLogs,
  loadAuditLogs,
  OwnerAuditAction,
  OwnerAuditLog,
  recordAuditLog,
} from '../utils/auditLogs';
import { PlayerSummary } from '../utils/socialAndMultiplayer';
import { PlayerNameBadge } from './PlayerNameBadge';
import {
  ShieldCheck,
  Lock,
  Unlock,
  KeyRound,
  X,
  Coins,
  Crown,
  Zap,
  Image as ImageIcon,
  RotateCcw,
  Users,
  FileText,
  Search,
  Download,
  Trash2,
  Ban,
  VolumeX,
  Volume2,
  Clock,
  UserPlus,
  Eye,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
} from 'lucide-react';

interface OwnerDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  currentUser: string | null;
  walletPoints: number;
  onGrantInfiniteCurrency: () => void;
  onMaxAllLevels: () => void;
  onGrantVipStatus: () => void;
  onActivateAllSuperpowers: () => void;
  galleryState: PersonalGalleryState;
  onGalleryUpdated: (next: PersonalGalleryState) => void;
  onResetGallery: () => void;
}

type OwnerTab = 'controls' | 'gallery' | 'players' | 'audit' | 'feedbacks';

export const OwnerDashboardModal: React.FC<OwnerDashboardModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme = 'dark',
  currentUser,
  walletPoints,
  onGrantInfiniteCurrency,
  onMaxAllLevels,
  onGrantVipStatus,
  onActivateAllSuperpowers,
  galleryState,
  onGalleryUpdated,
  onResetGallery,
}) => {
  const isArabic = lang === 'ar';
  const isLight = theme === 'light';

  // PIN Access state
  const [pinInput, setPinInput] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('ilyas_owner_pin_unlocked');
      return stored === 'true';
    }
    return false;
  });
  const [pinError, setPinError] = useState<string | null>(null);

  // Tabs state
  const [activeTab, setActiveTab] = useState<OwnerTab>('controls');

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<OwnerAuditLog[]>(() => loadAuditLogs());
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<'all' | OwnerAuditAction>('all');

  // Player Management state
  const [playersList, setPlayersList] = useState<PlayerSummary[]>([]);
  const [isLoadingPlayers, setIsLoadingPlayers] = useState(false);
  const [playerSearch, setPlayerSearch] = useState('');
  const [inspectedPlayer, setInspectedPlayer] = useState<PlayerSummary | null>(null);

  // Gallery Management state
  const [previewPhoto, setPreviewPhoto] = useState<{ id: string; title: string; imageUrl: string; isCustom?: boolean } | null>(null);
  const [galleryNotice, setGalleryNotice] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  // Feedbacks state
  const [feedbacks, setFeedbacks] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen && isUnlocked) {
      loadAuditLogsData();
      fetchOnlinePlayers();
      fetchFeedbacks();
    }
  }, [isOpen, isUnlocked]);

  const filteredLogs = useMemo(() => {
    return filterAuditLogs(auditLogs, {
      query: auditSearch,
      action: auditActionFilter,
    });
  }, [auditLogs, auditSearch, auditActionFilter]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return playersList;
    return playersList.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.playerId.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q)
    );
  }, [playersList, playerSearch]);

  const loadAuditLogsData = () => {
    setAuditLogs(loadAuditLogs());
  };

  const fetchOnlinePlayers = async () => {
    setIsLoadingPlayers(true);
    try {
      const res = await safeFetchJson<{ players?: typeof playersList }>('/api/owner/players', {
        headers: {
          'x-owner-passcode': 'ilyas4440',
          'x-owner-email': 'aza12ghmi8@gmail.com',
        },
      });
      if (res.ok && res.data && Array.isArray(res.data.players)) {
        setPlayersList(res.data.players);
        return;
      }
    } catch {
      // fallback to mock registered list if server unavailable
    } finally {
      setIsLoadingPlayers(false);
    }

    // Default active players fallback
    setPlayersList([
      {
        playerId: 'ILY-OWNER1',
        uid: 'aza12ghmi80',
        displayName: 'aza12ghmi80 (Owner)',
        level: 100,
        isVip: true,
        online: true,
        isOwner: true,
        currency: 999999999,
      },
      {
        playerId: 'ILY-7K9P2M',
        uid: 'karim_runner',
        displayName: 'Karim_Reflex',
        level: 42,
        isVip: false,
        online: true,
        currency: 4500,
      },
      {
        playerId: 'ILY-4B8X1Q',
        uid: 'layla_trivia',
        displayName: 'Layla_Q',
        level: 88,
        isVip: false,
        online: true,
        currency: 12500,
      },
      {
        playerId: 'ILY-9Z2M5P',
        uid: 'sami_pro',
        displayName: 'Sami_AlMansoor',
        level: 100,
        isVip: true,
        online: false,
        currency: 85000,
      },
    ]);
  };

  const fetchFeedbacks = async () => {
    try {
      const res = await safeFetchJson<{ feedbacks?: typeof feedbacks }>('/api/feedback', {
        headers: {
          'x-owner-passcode': 'ilyas4440',
          'x-owner-email': 'aza12ghmi8@gmail.com',
        },
      });
      if (res.ok && res.data && Array.isArray(res.data.feedbacks)) {
        setFeedbacks(res.data.feedbacks);
      }
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  // Handle PIN verification
  const handlePinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPinError(null);
    const cleanPin = pinInput.trim().toLowerCase();

    // Valid PINs: 4440, ilyas4440, or owner emails
    if (
      cleanPin === '4440' ||
      cleanPin === 'ilyas4440' ||
      cleanPin === 'aza12ghmi8@gmail.com' ||
      cleanPin === 'aza12ghmi80@gmail.com' ||
      cleanPin === 'aza12gi80@gmail.com'
    ) {
      sfx.playSuccess();
      setIsUnlocked(true);
      try {
        localStorage.setItem('ilyas_owner_pin_unlocked', 'true');
      } catch {
        // ignore
      }
      recordAuditLog(
        'OWNER_UNLOCKED',
        currentUser || 'aza12ghmi8@gmail.com',
        `Owner Dashboard unlocked with verified PIN (${cleanPin.slice(0, 4)}***).`,
        'success'
      );
      loadAuditLogsData();
      fetchOnlinePlayers();
      fetchFeedbacks();
    } else {
      sfx.playError();
      setPinError(isArabic ? 'رمز PIN غير صحيح. يرجى المحاولة ثانية.' : 'Incorrect PIN. Please try again.');
    }
  };

  const handleLockDashboard = () => {
    sfx.playClick();
    setIsUnlocked(false);
    setPinInput('');
    try {
      localStorage.removeItem('ilyas_owner_pin_unlocked');
    } catch {
      // ignore
    }
  };

  // Advanced Controls triggers
  const handleGrantCurrency = () => {
    sfx.playSuccess();
    onGrantInfiniteCurrency();
    const log = recordAuditLog(
      'GRANT_CURRENCY',
      currentUser || 'Owner',
      'Granted 999,999,999 store points and 99 of every power-up.',
      'success'
    );
    setAuditLogs((prev) => [log, ...prev]);
  };

  const handleMaxAllLevels = () => {
    sfx.playSuccess();
    onMaxAllLevels();
    const log = recordAuditLog(
      'MAX_ALL_LEVELS',
      currentUser || 'Owner',
      'Maxed out all 12 arcade games to Level 100 with 999,999 XP and account Profile Level 100.',
      'success'
    );
    setAuditLogs((prev) => [log, ...prev]);
  };

  const handleGrantVip = () => {
    sfx.playSuccess();
    onGrantVipStatus();
    const log = recordAuditLog(
      'GRANT_VIP',
      currentUser || 'Owner',
      'Activated shining golden name, crown icon, and VIP badge status.',
      'success'
    );
    setAuditLogs((prev) => [log, ...prev]);
  };

  const handleActivateAll = () => {
    sfx.playSuccess();
    onActivateAllSuperpowers();
    const log = recordAuditLog(
      'ACTIVATE_ALL_SUPERPOWERS',
      currentUser || 'Owner',
      'One-click activated infinite currency, max level 100 across all games, and Shining Golden Crown VIP status.',
      'success'
    );
    setAuditLogs((prev) => [log, ...prev]);
  };

  // Player Moderation triggers
  const handlePlayerAction = async (
    targetPlayer: PlayerSummary,
    action: 'ban' | 'unban' | 'mute' | 'unmute' | 'timeout' | 'kick' | 'grant_currency' | 'grant_level',
    payload?: any
  ) => {
    sfx.playClick();
    try {
      await fetch('/api/owner/player/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-passcode': 'ilyas4440',
          'x-owner-email': 'aza12ghmi8@gmail.com',
        },
        body: JSON.stringify({
          action,
          targetPlayerId: targetPlayer.playerId,
          ...payload,
        }),
      });
    } catch {
      // ignore
    }

    // Update local state
    setPlayersList((prev) =>
      prev.map((p) => {
        if (p.playerId !== targetPlayer.playerId) return p;
        if (action === 'ban') return { ...p, isBanned: true };
        if (action === 'unban') return { ...p, isBanned: false };
        if (action === 'mute') return { ...p, isMuted: true };
        if (action === 'unmute') return { ...p, isMuted: false };
        if (action === 'timeout') return { ...p, timeoutUntil: Date.now() + 15 * 60 * 1000 };
        if (action === 'kick') return { ...p, online: false };
        if (action === 'grant_currency') return { ...p, currency: (p.currency || 0) + (payload?.amount || 100000) };
        if (action === 'grant_level') return { ...p, level: payload?.level || 100, isVip: true };
        return p;
      })
    );

    const actionMap: Record<string, OwnerAuditAction> = {
      ban: 'BAN_PLAYER',
      unban: 'UNBAN_PLAYER',
      mute: 'MUTE_PLAYER',
      unmute: 'UNMUTE_PLAYER',
      timeout: 'TIMEOUT_PLAYER',
      kick: 'KICK_PLAYER',
      grant_currency: 'GRANT_PLAYER_CURRENCY',
      grant_level: 'GRANT_PLAYER_LEVEL',
    };

    const actionKey = actionMap[action] || 'OWNER_UNLOCKED';
    const log = recordAuditLog(
      actionKey,
      `${targetPlayer.displayName} (${targetPlayer.playerId})`,
      `Executed ${action.toUpperCase()} on player ${targetPlayer.displayName}. Details: ${JSON.stringify(payload || {})}`,
      action === 'ban' || action === 'kick' ? 'warning' : 'info'
    );
    setAuditLogs((prev) => [log, ...prev]);
  };

  // Gallery reset and duplicate detection
  const handleResetGalleryClick = () => {
    sfx.playClick();
    if (confirm(isArabic ? 'هل تريد استعادة المعرض الافتراضي وحذف الصور المكررة؟' : 'Reset gallery to default duplicate-free collection?')) {
      onResetGallery();
      setGalleryNotice(isArabic ? 'تمت استعادة المعرض الافتراضي بنجاح!' : 'Gallery restored to default duplicate-free state!');
      const log = recordAuditLog(
        'RESET_GALLERY',
        'Gallery System',
        'Reset user gallery back to standard 100 duplicate-free collection.',
        'info'
      );
      setAuditLogs((prev) => [log, ...prev]);
    }
  };

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setGalleryError(null);
    setGalleryNotice(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return;

      const existingCustom = getCustomPhotosFromState(galleryState);
      if (isDuplicateImage(src, existingCustom)) {
        sfx.playError();
        setGalleryError(
          isArabic
            ? 'تم اكتشاف صورة مكررة بالفعل في المعرض! تم منع الإضافة.'
            : 'Duplicate image detected in gallery! Insertion prevented.'
        );
        return;
      }

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);

        const customId = `custom_${Date.now()}`;
        const next = savePhotoDescription(currentUser, customId, file.name.slice(0, 40), '', {
          isCustom: true,
          customDataUrl: compressed,
        });
        onGalleryUpdated(next);
        sfx.playSuccess();
        setGalleryNotice(isArabic ? 'تمت إضافة الصورة بنجاح دون أي تكرار!' : 'Image added successfully without duplicates!');
        const log = recordAuditLog(
          'UPDATE_GALLERY_PHOTO',
          customId,
          `Uploaded unique custom image (${file.name}) to personal gallery.`,
          'info'
        );
        setAuditLogs((prev) => [log, ...prev]);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const modalBg = isLight
    ? 'bg-white text-slate-900 border-slate-200'
    : 'bg-slate-950 text-slate-100 border-amber-500/30';
  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/90 border-slate-800';

  return (
    <div
      data-testid="owner-dashboard-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`relative w-full max-w-5xl my-auto rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[94vh] ${modalBg}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-amber-500/25 shrink-0 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shadow-lg shadow-amber-500/20 text-amber-400">
              <Crown className="w-6 h-6 animate-crown-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 bg-clip-text text-transparent">
                  {isArabic ? 'لوحة تحكم مالك اللعبة (Owner Dashboard)' : 'Game Owner Command Dashboard'}
                </h2>
                {isUnlocked && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                    {isArabic ? 'مصرّح بالكامل' : 'PIN VERIFIED'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                {isArabic
                  ? 'بوابة المالك المعتمدة لإدارة اللاعبين، العملة اللانهائية، المستويات القصوى، وسجلات التدقيق'
                  : 'Authorized control center for infinite currency, max progression, gallery reset & player moderation'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                onClick={handleLockDashboard}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition"
                title="Lock Dashboard"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isArabic ? 'قفل اللوحة' : 'Lock'}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="close-owner-dashboard-btn"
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
        </div>

        {/* Content Body */}
        {!isUnlocked ? (
          /* PIN Verification Screen */
          <div className="p-6 sm:p-10 max-w-md mx-auto text-center space-y-6 flex-1 flex flex-col justify-center">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500/15 border-2 border-amber-500/30 flex items-center justify-center text-amber-400 shadow-2xl shadow-amber-500/20 animate-pulse-glow">
              <KeyRound className="w-10 h-10" />
            </div>

            <div>
              <h3 className="text-xl font-black">
                {isArabic ? 'أدخل رمز PIN للمصادقة' : 'Enter Owner PIN for Access'}
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {isArabic
                  ? 'هذه المنطقة مخصصة حصرياً لمالك اللعبة (aza12ghmi8@gmail.com). أدخل رمز PIN للوصول إلى كافة قوى المالك.'
                  : 'Restricted area for game ownership. Enter your PIN (4440) or owner passcode to unlock super controls.'}
              </p>
            </div>

            {pinError && (
              <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-2xl text-rose-300 text-xs font-bold text-center flex items-center justify-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="relative">
                <input
                  type="password"
                  data-testid="owner-pin-input"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder={isArabic ? 'أدخل رمز PIN أو كلمة السر...' : 'Enter PIN (e.g. 4440)...'}
                  maxLength={30}
                  required
                  autoFocus
                  className="w-full text-center text-lg tracking-widest font-mono py-3.5 px-4 rounded-2xl bg-slate-900 border-2 border-amber-500/40 text-amber-300 font-bold focus:outline-none focus:border-amber-400 shadow-inner"
                />
              </div>

              {/* Quick Numpad for convenience */}
              <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      if (key === 'C') setPinInput('');
                      else if (key === '✓') handlePinSubmit();
                      else setPinInput((prev) => (prev + key).slice(0, 16));
                    }}
                    className={`py-2 rounded-xl text-sm font-black border transition ${
                      key === '✓'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : key === 'C'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-800'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                data-testid="submit-owner-pin-btn"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Unlock className="w-4 h-4" />
                <span>{isArabic ? 'التحقق وفتح اللوحة' : 'Verify & Unlock Controls'}</span>
              </button>
            </form>
          </div>
        ) : (
          /* Unlocked Dashboard with Tabs */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Tabs Header */}
            <div className="flex items-center px-4 sm:px-6 pt-3 border-b border-slate-800 gap-1.5 overflow-x-auto shrink-0 bg-slate-900/50">
              <button
                type="button"
                data-testid="owner-tab-controls"
                onClick={() => {
                  sfx.playClick();
                  setActiveTab('controls');
                }}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-black border-b-2 transition whitespace-nowrap ${
                  activeTab === 'controls'
                    ? 'border-amber-500 text-amber-400 bg-amber-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isArabic ? 'القوى الخارقة والعملة' : 'Superpowers & Currency'}</span>
              </button>

              <button
                type="button"
                data-testid="owner-tab-players"
                onClick={() => {
                  sfx.playClick();
                  setActiveTab('players');
                  fetchOnlinePlayers();
                }}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-black border-b-2 transition whitespace-nowrap ${
                  activeTab === 'players'
                    ? 'border-cyan-500 text-cyan-400 bg-cyan-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{isArabic ? 'إدارة اللاعبين المباشرة' : 'Real-Time Players'}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px]">
                  {playersList.length}
                </span>
              </button>

              <button
                type="button"
                data-testid="owner-tab-gallery"
                onClick={() => {
                  sfx.playClick();
                  setActiveTab('gallery');
                }}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-black border-b-2 transition whitespace-nowrap ${
                  activeTab === 'gallery'
                    ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{isArabic ? 'المعرض ومنع التكرار' : 'Gallery & Duplicates'}</span>
              </button>

              <button
                type="button"
                data-testid="owner-tab-audit"
                onClick={() => {
                  sfx.playClick();
                  setActiveTab('audit');
                  loadAuditLogsData();
                }}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-black border-b-2 transition whitespace-nowrap ${
                  activeTab === 'audit'
                    ? 'border-violet-500 text-violet-400 bg-violet-500/10'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isArabic ? 'سجلات العمليات (Audit Logs)' : 'Audit Logs'}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-violet-500/20 text-violet-300 text-[10px]">
                  {auditLogs.length}
                </span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
              {/* TAB 1: ADVANCED CONTROLS */}
              {activeTab === 'controls' && (
                <div className="space-y-6">
                  {/* Master Superpower Banner */}
                  <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-yellow-500/10 border-2 border-amber-400/50 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-black shadow-lg shrink-0">
                        <Crown className="w-8 h-8" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base sm:text-lg font-black text-white">
                            {isArabic ? 'تفعيل كافة قوى المالك بضغطة زر' : 'Activate All Owner Superpowers'}
                          </h4>
                          <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                            ALL-IN-ONE
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">
                          {isArabic
                            ? 'يمنح رصيد 999M نقطة متجر، إنهاء كل المراحل 100 لجميع الألعاب، وتفعيل الاسم الذهبي المشع والتاج ورتبة VIP.'
                            : 'Instantly grants 999M store points, completes all 100 stages across all 12 games, and unlocks shining golden name & crown VIP.'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="activate-all-superpowers-btn"
                      onClick={handleActivateAll}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-amber-500/30 transition shrink-0 cursor-pointer"
                    >
                      <span>⚡ {isArabic ? 'تفعيل كل شيء الآن' : 'Activate Everything Now'}</span>
                    </button>
                  </div>

                  {/* Individual Control Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Infinite Currency */}
                    <div className={`${cardBg} border rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-xl`}>
                      <div className="space-y-2">
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                          <Coins className="w-6 h-6" />
                        </div>
                        <h4 className="font-black text-sm text-white">
                          {isArabic ? 'العملة اللانهائية (Infinite Money)' : 'Infinite Store Currency'}
                        </h4>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {isArabic
                            ? 'شحن محفظة المتجر بـ 999,999,999 نقطة وإضافة 99 من كل ميزة وقوة خارقة.'
                            : 'Fills your wallet with 999,999,999 points and 99 of every single power-up.'}
                        </p>
                        <div className="text-xs font-mono font-bold text-amber-400 pt-1">
                          Balance: {walletPoints.toLocaleString()} PTS
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="grant-infinite-currency-btn"
                        onClick={handleGrantCurrency}
                        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer"
                      >
                        {isArabic ? 'شحن 999M نقطة' : 'Grant 999M Points'}
                      </button>
                    </div>

                    {/* Max Out All Levels */}
                    <div className={`${cardBg} border rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-xl`}>
                      <div className="space-y-2">
                        <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                          <Zap className="w-6 h-6" />
                        </div>
                        <h4 className="font-black text-sm text-white">
                          {isArabic ? 'إنهاء كافة المستويات (Max Levels)' : 'Max Out All Game Stages'}
                        </h4>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {isArabic
                            ? 'فتح وتخطي كل المراحل الـ 100 لجميع ألعاب الأركيد الـ 12 مع 999,999 XP ومستوى الحساب 100.'
                            : 'Unlocks all 100 stages across all 12 arcade games with 999,999 XP and profile level 100.'}
                        </p>
                        <div className="text-xs font-mono font-bold text-cyan-400 pt-1">
                          Cap: Level 100 / 100 Stages
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="max-all-levels-btn"
                        onClick={handleMaxAllLevels}
                        className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition cursor-pointer"
                      >
                        {isArabic ? 'تخطي كل المراحل (Lv 100)' : 'Max All Stages to 100'}
                      </button>
                    </div>

                    {/* Grant VIP Status & Shining Golden Name */}
                    <div className={`${cardBg} border rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-xl`}>
                      <div className="space-y-2">
                        <div className="w-11 h-11 rounded-2xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-400">
                          <Crown className="w-6 h-6 animate-crown-pulse" />
                        </div>
                        <h4 className="font-black text-sm text-white">
                          {isArabic ? 'الاسم الذهبي والتاج ورتبة VIP' : 'Shining Golden Name & VIP'}
                        </h4>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {isArabic
                            ? 'تفعيل رتبة VIP الملكية الدائمة مع أيقونة التاج المشعة والاسم الذهبي في كل المحادثات والقوائم.'
                            : 'Grants royal VIP status with shining animated golden name, crown icon, and VIP badge.'}
                        </p>
                        <div className="pt-1">
                          <PlayerNameBadge
                            name={currentUser || 'Owner'}
                            level={100}
                            isVip
                            nameClassName="font-black"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="grant-vip-status-btn"
                        onClick={handleGrantVip}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 font-black text-xs transition cursor-pointer"
                      >
                        {isArabic ? 'تفعيل رتبة VIP والاسم المشع' : 'Grant VIP & Golden Glow'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PERSONAL GALLERY & DUPLICATE PREVENTION */}
              {activeTab === 'gallery' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                    <div>
                      <h4 className="font-black text-sm text-emerald-400 flex items-center gap-2">
                        <ImageIcon className="w-4 h-4" />
                        <span>{isArabic ? 'إدارة المعرض الشخصي وحماية التكرار' : 'Gallery Management & Duplication Guard'}</span>
                      </h4>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {isArabic
                          ? 'نظام فحص ذكي يمنع تكرار الصور تماماً مع معاينة فورية عند النقر وزر استعادة المعرض الافتراضي.'
                          : 'Linked to database to strictly prevent duplicate images, instant preview on click & reset-to-default button.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-black cursor-pointer flex items-center gap-1.5 transition">
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'إضافة صورة من الهاتف' : 'Add Unique Photo'}</span>
                        <input type="file" accept="image/*" onChange={handleCustomUpload} className="hidden" />
                      </label>

                      <button
                        type="button"
                        data-testid="reset-gallery-btn"
                        onClick={handleResetGalleryClick}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isArabic ? 'استعادة الافتراضي' : 'Reset to Default'}</span>
                      </button>
                    </div>
                  </div>

                  {galleryNotice && (
                    <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{galleryNotice}</span>
                    </div>
                  )}

                  {galleryError && (
                    <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-rose-300 text-xs font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      <span>{galleryError}</span>
                    </div>
                  )}

                  {/* Instant Preview Inspector if photo selected */}
                  {previewPhoto && (
                    <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/40 flex flex-col sm:flex-row items-center gap-4 animate-scale-up">
                      <div className="w-28 h-28 rounded-2xl overflow-hidden border border-cyan-400 shrink-0 shadow-lg">
                        <img src={previewPhoto.imageUrl} alt={previewPhoto.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="text-xs font-bold text-cyan-400">{isArabic ? 'معاينة فورية للصورة' : 'Instant Photo Preview'}</div>
                        <h4 className="font-black text-sm text-white truncate">{previewPhoto.title}</h4>
                        <div className="text-[11px] text-slate-400 font-mono">ID: {previewPhoto.id}</div>
                        <div className="pt-1 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              sfx.playSuccess();
                              const next = setUserAvatarPhoto(currentUser, previewPhoto.id);
                              onGalleryUpdated(next);
                              setGalleryNotice(isArabic ? 'تم تعيين الصورة كصورة شخصية للحساب!' : 'Photo set as active profile avatar!');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs"
                          >
                            {isArabic ? 'تعيين كأفاتار للحساب' : 'Set as Avatar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(null)}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs"
                          >
                            {isArabic ? 'إغلاق المعاينة' : 'Dismiss'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Gallery Grid */}
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {PERSONAL_PHOTOS.slice(0, 48).map((p) => {
                      const url = buildPersonalPhotoDataUrl(p);
                      const isSelected = previewPhoto?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            setPreviewPhoto({ id: p.id, title: isArabic ? p.titleAr : p.titleEn, imageUrl: url });
                          }}
                          className={`aspect-square rounded-2xl overflow-hidden border transition hover:scale-105 relative ${
                            isSelected ? 'ring-2 ring-cyan-400 border-white' : 'border-slate-800 hover:border-cyan-500/50'
                          }`}
                        >
                          <img src={url} alt={p.id} className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: REAL-TIME PLAYER MANAGEMENT */}
              {activeTab === 'players' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 rtl:right-3 rtl:left-auto" />
                      <input
                        type="text"
                        value={playerSearch}
                        onChange={(e) => setPlayerSearch(e.target.value)}
                        placeholder={isArabic ? 'بحث بالاسم، المعرف، أو الحساب...' : 'Search players by name, ID, or status...'}
                        className="w-full py-2.5 pl-9 pr-3 rtl:pr-9 rtl:pl-3 rounded-xl text-xs bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={fetchOnlinePlayers}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingPlayers ? 'animate-spin' : ''}`} />
                      <span>{isArabic ? 'تحديث المتصلين' : 'Refresh Live'}</span>
                    </button>
                  </div>

                  {/* Player Profile Inspector Modal */}
                  {inspectedPlayer && (
                    <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/40 flex flex-col sm:flex-row items-center justify-between gap-4 animate-scale-up">
                      <div>
                        <div className="flex items-center gap-2">
                          <PlayerNameBadge
                            name={inspectedPlayer.displayName}
                            level={inspectedPlayer.level}
                            isVip={inspectedPlayer.isVip}
                            nameClassName="font-black text-sm"
                          />
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inspectedPlayer.online ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                            {inspectedPlayer.online ? 'ONLINE' : 'OFFLINE'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono" dir="ltr">
                          <span>ID: {inspectedPlayer.playerId}</span>
                          <span>UID: {inspectedPlayer.uid}</span>
                          <span>Points: {(inspectedPlayer.currency || 0).toLocaleString()}</span>
                          {inspectedPlayer.isBanned && <span className="text-rose-400 font-bold">BANNED</span>}
                          {inspectedPlayer.isMuted && <span className="text-amber-400 font-bold">MUTED</span>}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setInspectedPlayer(null)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                      >
                        {isArabic ? 'إغلاق الفحص' : 'Close Inspector'}
                      </button>
                    </div>
                  )}

                  {/* Players Table */}
                  <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900/60">
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 bg-slate-950/80 text-slate-400 font-bold">
                            <th className="py-3 px-4 text-start">{isArabic ? 'اللاعب' : 'Player'}</th>
                            <th className="py-3 px-3 text-start">ID</th>
                            <th className="py-3 px-3 text-start">{isArabic ? 'المستوى' : 'Level'}</th>
                            <th className="py-3 px-3 text-start">{isArabic ? 'الرصيد' : 'Points'}</th>
                            <th className="py-3 px-3 text-start">{isArabic ? 'الحالة' : 'Status'}</th>
                            <th className="py-3 px-4 text-end">{isArabic ? 'إجراءات المالك' : 'Owner Actions'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {filteredPlayers.map((player) => (
                            <tr key={player.playerId} className="hover:bg-slate-800/30 transition">
                              <td className="py-3 px-4 font-bold text-white">
                                <PlayerNameBadge
                                  name={player.displayName}
                                  level={player.level}
                                  isVip={player.isVip}
                                  compact
                                  nameClassName="font-extrabold"
                                />
                              </td>
                              <td className="py-3 px-3 font-mono text-cyan-400" dir="ltr">
                                {player.playerId}
                              </td>
                              <td className="py-3 px-3 font-bold text-amber-400 tabular-nums">
                                Lv {player.level}
                              </td>
                              <td className="py-3 px-3 font-mono text-emerald-400 tabular-nums">
                                {(player.currency || 0).toLocaleString()}
                              </td>
                              <td className="py-3 px-3">
                                {player.isBanned ? (
                                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 font-bold text-[10px]">
                                    BANNED
                                  </span>
                                ) : player.isMuted ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold text-[10px]">
                                    MUTED
                                  </span>
                                ) : (
                                  <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${player.online ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>
                                    {player.online ? 'ONLINE' : 'OFFLINE'}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-end">
                                <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setInspectedPlayer(player)}
                                    title="Inspect Profile"
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePlayerAction(player, 'grant_currency', { amount: 100000 })}
                                    title="Grant +100,000 Points"
                                    className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-black"
                                  >
                                    +100K
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePlayerAction(player, 'grant_level', { level: 100 })}
                                    title="Set Max Level 100"
                                    className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[10px] font-black"
                                  >
                                    LV100
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePlayerAction(player, player.isMuted ? 'unmute' : 'mute')}
                                    title={player.isMuted ? 'Unmute Player' : 'Mute Player'}
                                    className={`p-1.5 rounded-lg ${player.isMuted ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}
                                  >
                                    {player.isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePlayerAction(player, 'timeout', { minutes: 15 })}
                                    title="15-Minute Timeout"
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                                  >
                                    <Clock className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePlayerAction(player, player.isBanned ? 'unban' : 'ban')}
                                    title={player.isBanned ? 'Unban Player' : 'Ban Player'}
                                    className={`p-1.5 rounded-lg ${player.isBanned ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: AUDIT LOGS */}
              {activeTab === 'audit' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 rtl:right-3 rtl:left-auto" />
                      <input
                        type="text"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder={isArabic ? 'بحث في السجلات...' : 'Search audit records...'}
                        className="w-full py-2 pl-9 pr-3 rtl:pr-9 rtl:pl-3 rounded-xl text-xs bg-slate-900 border border-slate-700 text-white"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const csv = exportAuditLogsToCsv(auditLogs);
                          const blob = new Blob([csv], { type: 'text/csv' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
                          a.click();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold flex items-center gap-1 border border-slate-700"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>CSV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(isArabic ? 'هل تريد مسح سجلات التدقيق؟' : 'Clear all audit records?')) {
                            clearAuditLogs();
                            setAuditLogs([]);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold border border-rose-500/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {filteredLogs.length === 0 ? (
                      <div className="text-center py-10 text-slate-500 text-xs">
                        {isArabic ? 'لا توجد سجلات مطابقة.' : 'No audit log entries found.'}
                      </div>
                    ) : (
                      filteredLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono font-bold text-[10px]">
                                {log.action}
                              </span>
                              <span className="font-bold text-white truncate">{log.target}</span>
                            </div>
                            <p className="text-slate-300 text-xs leading-relaxed">{log.details}</p>
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono shrink-0 text-start sm:text-end">
                            <div>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                            <div>{log.performedBy}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
