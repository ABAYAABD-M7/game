import React, { useState } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { bgm } from '../utils/bgm';
import { MUSIC_TRACKS, MusicTrackId } from '../utils/musicTracks';
import { Globe, Volume2, VolumeX, Award, Palette, Sparkles, Home, LogOut, User, Music, Trophy, Target, Bot, LogIn, Play, Pause, ChevronDown, Sun, Moon, MessageSquare, Star, ShoppingBag, Users, Crown, Gift } from 'lucide-react';
import logoImg from '../assets/images/portal_logo_1796078915660.jpg';
import { NetworkPingBadge } from './NetworkPingBadge';
import { NetworkQuality, RegionalServerStatus, ServerRegionId } from '../utils/storeAndDifficulty';
import { PlayerNameBadge } from './PlayerNameBadge';
import { isVipPlayer } from '../utils/socialAndMultiplayer';

interface HeaderProps {
  lang: Language;
  setLang: (l: Language) => void;
  theme: string;
  setTheme: (t: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (s: boolean) => void;
  musicPlaying?: boolean;
  setMusicPlaying?: (m: boolean) => void;
  onOpenStats: () => void;
  onOpenLeaderboard?: () => void;
  onOpenMissions?: () => void;
  onOpenDailyRewards?: () => void;
  hasClaimableDailyReward?: boolean;
  onOpenAiStudio?: () => void;
  onOpenAiMusic?: () => void;
  onOpenAuth?: () => void;
  onGoHome?: () => void;
  onOpenChat?: () => void;
  onOpenPlayroom?: () => void;
  incomingFriendRequestsCount?: number;
  onOpenFeedback?: () => void;
  onOpenStore?: () => void;
  walletPoints?: number;
  network?: {
    isOnline: boolean;
    pingMs: number | null;
    quality: NetworkQuality;
    selectedRegion?: ServerRegionId;
    onSelectRegion?: (region: ServerRegionId) => void;
    servers?: Record<ServerRegionId, RegionalServerStatus>;
    refreshPing: () => void;
  };
  activeGameId: string | null;
  currentUser: string | null;
  profileLevel?: number;
  isVipActive?: boolean;
  avatarUrl?: string | null;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  theme,
  setTheme,
  soundEnabled,
  setSoundEnabled,
  musicPlaying = false,
  setMusicPlaying,
  onOpenStats,
  onOpenLeaderboard,
  onOpenMissions,
  onOpenDailyRewards,
  hasClaimableDailyReward = false,
  onOpenAiStudio,
  onOpenAiMusic,
  onOpenAuth,
  onGoHome,
  onOpenChat,
  onOpenPlayroom,
  incomingFriendRequestsCount = 0,
  onOpenFeedback,
  onOpenStore,
  walletPoints = 0,
  network,
  activeGameId,
  currentUser,
  profileLevel = 1,
  isVipActive,
  avatarUrl = null,
  onLogout,
}) => {
  const t = translations[lang];
  const [soundStyle, setSoundStyle] = useState<'1' | '2'>(() => sfx.getSoundStyle());
  const [musicMenuOpen, setMusicMenuOpen] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<MusicTrackId>(() => bgm.getTrack());
  const [musicVolume, setMusicVolume] = useState<number>(() => Math.round(bgm.getVolume() * 100));

  const toggleLang = () => {
    sfx.playClick();
    const newLang = lang === 'en' ? 'ar' : 'en';
    setLang(newLang);
    document.documentElement.setAttribute('dir', newLang === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', newLang);
  };

  const toggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    sfx.setEnabled(newState);
    if (!newState && musicPlaying) {
      bgm.stop();
      setMusicPlaying?.(false);
    }
    if (newState) sfx.playClick();
  };

  const handleToggleMusic = () => {
    const next = bgm.toggle();
    setMusicPlaying?.(next);
    if (next && !soundEnabled) {
      setSoundEnabled(true);
      sfx.setEnabled(true);
    }
  };

  const handleSelectTrack = (trackId: MusicTrackId) => {
    setSelectedTrack(trackId);
    bgm.setTrack(trackId);
    if (!musicPlaying) {
      bgm.start();
      setMusicPlaying?.(true);
    }
  };

  const handleVolumeChange = (val: number) => {
    setMusicVolume(val);
    bgm.setVolume(val / 100);
  };

  const handleSelectSoundStyle = (style: '1' | '2') => {
    sfx.setSoundStyle(style);
    setSoundStyle(style);
    if (style === '1') {
      sfx.playButtonSound1();
    } else {
      sfx.playButtonSound2();
    }
  };

  return (
    <header className={`sticky top-0 z-50 backdrop-blur-xl ${theme === 'light' ? 'bg-white/90 border-slate-200 text-slate-800' : 'bg-slate-900/90 border-slate-800 text-slate-100'} border-b shadow-lg px-4 sm:px-6 py-2.5 transition-all`}>
      <div className="max-w-[1400px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 sm:gap-3">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          {activeGameId && onGoHome ? (
            <button
              onClick={() => {
                sfx.playClick();
                onGoHome();
              }}
              className={`flex items-center gap-2 ${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'} px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition border whitespace-nowrap`}
            >
              <Home className="w-4 h-4 text-amber-500" />
              <span>{t.backToHome}</span>
            </button>
          ) : (
            <div
              onClick={onGoHome}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-2xl overflow-hidden border border-cyan-500/40 shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition shrink-0">
                <img src={logoImg} alt="Logo" className="w-full h-full object-cover" />
              </div>
              <div className="whitespace-nowrap">
                <h1 className="text-base sm:text-lg font-bold bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400 bg-clip-text text-transparent leading-tight">
                  {t.appName}
                </h1>
                <p className={`text-[11px] ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'} hidden sm:block leading-tight`}>
                  {lang === 'ar' ? 'بوابة الألعاب الاحترافية' : 'Professional Gaming Portal'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-end gap-1.5 max-w-full">

          {/* AI Studio Button */}
          {onOpenAiStudio && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenAiStudio();
              }}
              title={lang === 'ar' ? 'استوديو الذكاء الاصطناعي' : 'AI Studio'}
              aria-label={lang === 'ar' ? 'استوديو AI' : 'AI Studio'}
              className={`p-2 rounded-xl ${theme === 'light' ? 'bg-violet-50 hover:bg-violet-100 text-violet-700 border-violet-300' : 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border-violet-500/30'} border transition flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap`}
            >
              <Bot className="w-4 h-4 text-violet-400" />
              <span className="hidden 2xl:inline">{lang === 'ar' ? 'استوديو AI' : 'AI Studio'}</span>
            </button>
          )}

          {/* 7-Day Daily Rewards Button */}
          {onOpenDailyRewards && (
            <button
              type="button"
              data-testid="header-daily-rewards-btn"
              onClick={() => {
                sfx.playClick();
                onOpenDailyRewards();
              }}
              title={lang === 'ar' ? 'مكافآت الدخول اليومي (7 أيام)' : '7-Day Daily Login Rewards'}
              className={`relative px-2.5 py-2 rounded-xl ${
                theme === 'light'
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35'
              } border transition flex items-center gap-1.5 text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer`}
            >
              <Gift className="w-4 h-4 text-amber-400" />
              <span className="hidden xl:inline">{lang === 'ar' ? 'المكافآت' : 'Rewards'}</span>
              {hasClaimableDailyReward && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9px] font-black leading-none">
                  {lang === 'ar' ? 'جديد' : 'NEW'}
                </span>
              )}
            </button>
          )}

          {/* Daily Missions Button */}
          {onOpenMissions && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenMissions();
              }}
              title={lang === 'ar' ? 'المهام اليومية' : 'Daily Challenges'}
              aria-label={lang === 'ar' ? 'المهام اليومية' : 'Daily Missions'}
              className={`p-2 rounded-xl ${theme === 'light' ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'} border transition flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap`}
            >
              <Target className="w-4 h-4 text-emerald-500" />
              <span className="hidden 2xl:inline">{lang === 'ar' ? 'المهام' : 'Missions'}</span>
            </button>
          )}

          {/* Global Leaderboard Button */}
          {onOpenLeaderboard && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenLeaderboard();
              }}
              title={lang === 'ar' ? 'المتصدرون' : 'Leaderboard'}
              aria-label={lang === 'ar' ? 'المتصدرون' : 'Leaderboard'}
              className={`p-2 rounded-xl ${theme === 'light' ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-300' : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30'} border transition flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap`}
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span className="hidden 2xl:inline">{lang === 'ar' ? 'المتصدرون' : 'Leaders'}</span>
            </button>
          )}

          {/* Online Cross-Device Playroom & Voice Button */}
          {onOpenPlayroom && (
            <button
              type="button"
              data-testid="open-playroom-btn"
              onClick={() => {
                sfx.playClick();
                onOpenPlayroom();
              }}
              title={lang === 'ar' ? 'غرف اللعب الأونلاين والصوت' : 'Online Playrooms & Mic'}
              aria-label={lang === 'ar' ? 'غرف الأونلاين' : 'Online Rooms'}
              className={`px-2.5 py-2 rounded-xl ${theme === 'light' ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300' : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'} border transition flex items-center gap-1.5 text-xs font-extrabold shrink-0 whitespace-nowrap cursor-pointer`}
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'أونلاين' : 'Online'}</span>
            </button>
          )}

          {/* Global Chat & Friends Button */}
          {onOpenChat && (
            <button
              type="button"
              data-testid="open-chat-btn"
              onClick={() => {
                sfx.playClick();
                onOpenChat();
              }}
              title={lang === 'ar' ? 'الدردشة العامة والأصدقاء' : 'General Chat & Friends'}
              aria-label={lang === 'ar' ? 'الدردشة' : 'Chat'}
              className={`relative p-2 rounded-xl ${theme === 'light' ? 'bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border-cyan-300' : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/30'} border transition flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer`}
            >
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              <span className="hidden 2xl:inline">{lang === 'ar' ? 'الدردشة' : 'Chat'}</span>
              {incomingFriendRequestsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
                  {incomingFriendRequestsCount}
                </span>
              )}
            </button>
          )}

          {/* Store Button */}
          {onOpenStore && (
            <button
              type="button"
              data-testid="header-open-store-btn"
              onClick={() => {
                sfx.playClick();
                onOpenStore();
              }}
              title={lang === 'ar' ? 'متجر القدرات' : 'Power-Up Store'}
              className={`px-2.5 py-1.5 rounded-xl ${
                theme === 'light'
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35'
              } border transition flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'المتجر' : 'Store'}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-85" dir="ltr">
                ({walletPoints.toLocaleString()})
              </span>
            </button>
          )}

          {/* Feedback & Ratings Button */}
          {onOpenFeedback && (
            <button
              type="button"
              data-testid="open-feedback-btn"
              onClick={() => {
                sfx.playClick();
                onOpenFeedback();
              }}
              title={t.feedback.button}
              aria-label={t.feedback.button}
              className={`p-2 rounded-xl ${
                theme === 'light'
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-300'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30'
              } border transition flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span className="hidden 2xl:inline">{t.feedback.button}</span>
            </button>
          )}

          {/* Live Wi-Fi & Ping Indicator */}
          {network && (
            <NetworkPingBadge
              lang={lang}
              theme={theme}
              isOnline={network.isOnline}
              pingMs={network.pingMs}
              quality={network.quality}
              selectedRegion={network.selectedRegion}
              onSelectRegion={network.onSelectRegion}
              servers={network.servers}
              onRefresh={network.refreshPing}
            />
          )}

          {/* One-Click Dark / Light Mode Toggle */}
          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={() => {
              sfx.playClick();
              setTheme(theme === 'light' ? 'dark' : 'light');
            }}
            title={theme === 'light' ? t.arcadeHub.toggleDark : t.arcadeHub.toggleLight}
            aria-label={theme === 'light' ? t.arcadeHub.toggleDark : t.arcadeHub.toggleLight}
            className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-bold shrink-0 ${
              theme === 'light'
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                : 'bg-slate-800/80 hover:bg-slate-700 text-cyan-300 border-cyan-500/30'
            }`}
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4 text-slate-700" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          {/* Theme Selector */}
          <div className="relative group shrink-0">
            <button
              type="button"
              title={t.theme}
              aria-label={t.theme}
              className={`p-2 rounded-xl ${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'} border transition flex items-center gap-1.5 text-xs font-medium`}
            >
              <Palette className="w-4 h-4 text-amber-500" />
              <span className="hidden 2xl:inline">{t.themes[theme as keyof typeof t.themes] || theme}</span>
            </button>
            <div className={`absolute right-0 sm:left-0 mt-2 w-44 ${theme === 'light' ? 'bg-white border-slate-200 shadow-xl' : 'bg-slate-900 border-slate-700 shadow-2xl'} border rounded-xl py-1.5 hidden group-hover:block z-50`}>
              <button
                onClick={() => { sfx.playClick(); setTheme('dark'); }}
                className={`w-full text-start px-3 py-2 text-xs hover:bg-slate-500/10 flex items-center gap-2 ${theme === 'dark' ? 'text-amber-400 font-bold' : ''}`}
              >
                <span className="w-3 h-3 rounded-full bg-slate-900 border border-slate-600 inline-block"></span>
                {t.themes.dark}
              </button>
              <button
                onClick={() => { sfx.playClick(); setTheme('light'); }}
                className={`w-full text-start px-3 py-2 text-xs hover:bg-slate-500/10 flex items-center gap-2 ${theme === 'light' ? 'text-amber-600 font-bold' : ''}`}
              >
                <span className="w-3 h-3 rounded-full bg-white border border-slate-300 inline-block"></span>
                {t.themes.light}
              </button>
              <button
                onClick={() => { sfx.playClick(); setTheme('amber'); }}
                className={`w-full text-start px-3 py-2 text-xs hover:bg-slate-500/10 flex items-center gap-2 ${theme === 'amber' ? 'text-amber-500 font-bold' : ''}`}
              >
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block"></span>
                {t.themes.amber}
              </button>
            </div>
          </div>

          {/* Background Music Toggle & Track Picker */}
          <div className="relative flex items-center shrink-0">
            <button
              type="button"
              onClick={handleToggleMusic}
              data-testid="music-toggle-btn"
              title={
                musicPlaying
                  ? lang === 'ar'
                    ? 'إيقاف الموسيقى'
                    : 'Pause Music'
                  : lang === 'ar'
                  ? 'تشغيل الموسيقى'
                  : 'Play Music'
              }
              aria-label={
                musicPlaying
                  ? lang === 'ar'
                    ? 'إيقاف الموسيقى'
                    : 'Pause Music'
                  : lang === 'ar'
                  ? 'تشغيل الموسيقى'
                  : 'Play Music'
              }
              className={`px-2 py-2 rounded-s-xl border transition flex items-center gap-1.5 text-xs font-bold ${
                musicPlaying
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25'
                  : theme === 'light'
                  ? 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {musicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-amber-400" />}
              <Music className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">
                {musicPlaying
                  ? lang === 'ar'
                    ? 'موسيقى مفعلة'
                    : 'Music On'
                  : lang === 'ar'
                  ? 'موسيقى'
                  : 'Music'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMusicMenuOpen((v) => !v)}
              aria-expanded={musicMenuOpen}
              aria-label={lang === 'ar' ? 'قائمة المقاطع الموسيقية' : 'Music tracks menu'}
              className={`px-1.5 py-2 rounded-e-xl border border-s-0 transition ${
                theme === 'light'
                  ? 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {musicMenuOpen && (
              <div
                className={`absolute right-0 top-full mt-2 w-64 ${
                  theme === 'light' ? 'bg-white border-slate-200 shadow-xl' : 'bg-slate-900 border-slate-700 shadow-2xl'
                } border rounded-2xl p-3 z-50 space-y-2`}
              >
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1">
                  {lang === 'ar' ? 'موسيقى البوابة الخلفية' : 'Portal Background Music'}
                </div>

                <div className="space-y-1">
                  {MUSIC_TRACKS.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectTrack(track.id)}
                      className={`w-full text-start px-3 py-2 rounded-xl text-xs flex items-center justify-between transition ${
                        selectedTrack === track.id
                          ? 'bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30'
                          : 'hover:bg-slate-500/10'
                      }`}
                    >
                      <span>{lang === 'ar' ? track.titleAr : track.titleEn}</span>
                      {selectedTrack === track.id && musicPlaying && <Music className="w-3.5 h-3.5 text-emerald-400" />}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800/60">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <label htmlFor="portal-music-volume">{lang === 'ar' ? 'مستوى الصوت' : 'Volume'}</label>
                    <span>{musicVolume}%</span>
                  </div>
                  <input
                    id="portal-music-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={musicVolume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {onOpenAiMusic && (
                  <button
                    type="button"
                    onClick={() => {
                      setMusicMenuOpen(false);
                      onOpenAiMusic();
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تأليف موسيقى AI (Lyria)' : 'Compose AI Music (Lyria)'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Sound & Sound Style Selector */}
          <div className="relative group flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.soundOn : t.soundOff}
              aria-label={soundEnabled ? t.soundOn : t.soundOff}
              className={`p-2 rounded-xl border transition flex items-center gap-1.5 text-xs font-medium ${
                soundEnabled
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20'
                  : theme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-500' : 'bg-slate-800/80 border-slate-700 text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Sound Style Dropdown */}
            <div className={`absolute right-0 top-full mt-2 w-48 ${theme === 'light' ? 'bg-white border-slate-200 shadow-xl' : 'bg-slate-900 border-slate-700 shadow-2xl'} border rounded-xl py-1.5 hidden group-hover:block z-50`}>
              <div className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'ar' ? 'نوع الصوت (Sound Effect)' : 'Sound Effect Style'}
              </div>
              <button
                onClick={() => handleSelectSoundStyle('1')}
                className={`w-full text-start px-3 py-2 text-xs hover:bg-slate-500/10 flex items-center justify-between ${soundStyle === '1' ? 'text-amber-500 font-bold' : ''}`}
              >
                <span>{lang === 'ar' ? 'الصوت 1 (ليزر سريسي)' : 'Sound 1 (Sci-Fi)'}</span>
                {soundStyle === '1' && <Music className="w-3.5 h-3.5 text-amber-500" />}
              </button>
              <button
                onClick={() => handleSelectSoundStyle('2')}
                className={`w-full text-start px-3 py-2 text-xs hover:bg-slate-500/10 flex items-center justify-between ${soundStyle === '2' ? 'text-amber-500 font-bold' : ''}`}
              >
                <span>{lang === 'ar' ? 'الصوت 2 (رنين سحري)' : 'Sound 2 (Chime)'}</span>
                {soundStyle === '2' && <Music className="w-3.5 h-3.5 text-amber-500" />}
              </button>
            </div>
          </div>

          {/* Profile & Achievements Button */}
          <button
            type="button"
            data-testid="open-profile-btn"
            onClick={() => { sfx.playClick(); onOpenStats(); }}
            title={t.profile.title}
            aria-label={t.stats}
            className={`px-2.5 py-1.5 rounded-xl ${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'} border transition flex items-center gap-1.5 text-xs font-semibold shrink-0 whitespace-nowrap`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={currentUser || 'Avatar'}
                data-testid="header-avatar-img"
                className="w-5 h-5 rounded-full object-cover border border-amber-400/70 shrink-0"
              />
            ) : currentUser ? (
              <User className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Award className="w-4 h-4 text-cyan-400" />
            )}
            <PlayerNameBadge
              name={currentUser || t.stats}
              level={profileLevel}
              isVip={isVipActive ?? isVipPlayer(profileLevel)}
              compact
              className="hidden md:inline-flex"
              nameClassName="max-w-[100px]"
            />
            {(isVipActive ?? isVipPlayer(profileLevel)) && (
              <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400 md:hidden shrink-0" />
            )}
            <span
              data-testid="header-profile-level"
              dir="ltr"
              className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/35 text-[10px] font-black tabular-nums"
            >
              Lv {profileLevel}
            </span>
          </button>

          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLang}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 flex items-center gap-1.5 transition transform active:scale-95 shrink-0 whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'العربية 🇸🇦' : 'English 🇺🇸'}</span>
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => { sfx.playClick(); onLogout(); }}
              title={t.auth.logout}
              aria-label={t.auth.logout}
              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition flex items-center gap-1 text-xs font-bold shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            onOpenAuth && (
              <button
                type="button"
                onClick={() => { sfx.playClick(); onOpenAuth(); }}
                title={t.auth.login}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition flex items-center gap-1.5 text-xs font-bold shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline">{t.auth.login}</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
};
