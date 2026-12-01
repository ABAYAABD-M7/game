import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import {
  OnlineGameType,
  OnlinePlayroomState,
  PlayerSummary,
} from '../utils/socialAndMultiplayer';
import { RemoteAudioPeer } from '../hooks/useSocialMultiplayer';
import { PlayerNameBadge } from './PlayerNameBadge';
import { sfx } from '../utils/audio';
import {
  Check,
  Copy,
  Gamepad2,
  Globe,
  Link2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';

interface OnlinePlayroomModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  myIdentity: PlayerSummary;
  wsConnected: boolean;
  activeRoom: OnlinePlayroomState | null;
  publicRooms: OnlinePlayroomState[];
  friends: PlayerSummary[];
  socialError: string | null;
  micEnabled: boolean;
  micMuted: boolean;
  micLevel: number;
  micError: string | null;
  remoteAudioPeers: RemoteAudioPeer[];
  onCreateRoom: (opts: { gameType: OnlineGameType; isPrivate: boolean }) => void;
  onJoinRoom: (roomCode: string) => void;
  onLeaveRoom: () => void;
  onSendRoomChat: (text: string) => void;
  onSubmitMove: (move: {
    kind: 'xo_move' | 'trivia_answer' | 'word_guess';
    cellIndex?: number;
    optionIndex?: number;
    guess?: string;
  }) => void;
  onResetRoom: (nextGameType?: OnlineGameType) => void;
  onInviteFriend: (friendPlayerId: string) => void;
  onToggleMic: () => void;
  onToggleMute: () => void;
}

const RemotePeerAudio: React.FC<{ stream: MediaStream }> = ({ stream }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline className="hidden" />;
};

export const OnlinePlayroomModal: React.FC<OnlinePlayroomModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  myIdentity,
  wsConnected,
  activeRoom,
  publicRooms,
  friends,
  socialError,
  micEnabled,
  micMuted,
  micLevel,
  micError,
  remoteAudioPeers,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendRoomChat,
  onSubmitMove,
  onResetRoom,
  onInviteFriend,
  onToggleMic,
  onToggleMute,
}) => {
  const isArabic = lang === 'ar';
  const isLight = theme === 'light';

  const [selectedGame, setSelectedGame] = useState<OnlineGameType>('xo');
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomChatInput, setRoomChatInput] = useState('');
  const [wordGuessInput, setWordGuessInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeRoom?.messages.length]);

  if (!isOpen) return null;

  const surface = isLight
    ? 'bg-white text-slate-900 border-slate-200'
    : 'bg-slate-900 text-slate-100 border-slate-800';
  const panel = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-950/90 border-slate-800';

  const copyText = (key: string, value: string) => {
    try {
      navigator.clipboard?.writeText(value);
    } catch {
      // ignore clipboard errors
    }
    setCopiedKey(key);
    sfx.playClick();
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const mySeat = activeRoom?.participants.find(
    (p) => p.playerId === myIdentity.playerId
  )?.seat;

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    sfx.playClick();
    onJoinRoom(joinCodeInput.trim());
  };

  const handleRoomChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomChatInput.trim();
    if (!clean) return;
    sfx.playClick();
    onSendRoomChat(clean);
    setRoomChatInput('');
  };

  const handleWordGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordGuessInput.trim()) return;
    sfx.playClick();
    onSubmitMove({ kind: 'word_guess', guess: wordGuessInput.trim() });
    setWordGuessInput('');
  };

  const gameLabel = (g: OnlineGameType) => {
    if (g === 'xo') return isArabic ? 'إكس أو أونلاين' : 'Tactical XO Online';
    if (g === 'trivia') return isArabic ? 'سباق الأسئلة الحي' : 'Live Trivia Race';
    return isArabic ? 'تحدي ترتيب الكلمات' : 'Word Scramble Duel';
  };

  return (
    <div
      data-testid="online-playroom-modal"
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      {/* Hidden audio sinks for remote microphone streams */}
      {remoteAudioPeers.map((peer) => (
        <RemotePeerAudio key={peer.playerId} stream={peer.stream} />
      ))}

      <div
        className={`${surface} border rounded-3xl max-w-6xl w-full p-4 sm:p-6 shadow-2xl max-h-[93vh] flex flex-col`}
      >
        {/* Top Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black">
                  {isArabic
                    ? 'غرف اللعب الأونلاين والمحادثة الصوتية'
                    : 'Online Playrooms & Voice Lounge'}
                </h2>
                <span
                  dir="ltr"
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                    wsConnected
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                      : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                  }`}
                >
                  {wsConnected ? 'ONLINE SYNC' : 'CONNECTING...'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                <PlayerNameBadge
                  name={myIdentity.displayName}
                  level={myIdentity.level}
                  isVip={myIdentity.isVip}
                  nameClassName="font-bold text-cyan-400"
                />
                <span>·</span>
                <span className="font-mono font-bold text-amber-400" dir="ltr">
                  ID: {myIdentity.playerId}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('myid', myIdentity.playerId)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200"
                >
                  {copiedKey === 'myid' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{isArabic ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRoom && (
              <button
                type="button"
                data-testid="leave-playroom-btn"
                onClick={() => {
                  sfx.playClick();
                  onLeaveRoom();
                }}
                className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-400 text-xs font-extrabold transition"
              >
                {isArabic ? 'مغادرة الغرفة' : 'Leave Room'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
              aria-label={isArabic ? 'إغلاق' : 'Close'}
              className={`p-2 rounded-xl border transition ${
                isLight
                  ? 'bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {socialError && (
          <div className="mb-3 px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
            {socialError}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto pr-1">
          {!activeRoom ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Create Room Card */}
              <div className={`lg:col-span-6 ${panel} border rounded-2xl p-5 space-y-4`}>
                <div>
                  <h3 className="text-base font-black flex items-center gap-2">
                    <Plus className="w-4 h-4 text-cyan-400" />
                    <span>
                      {isArabic ? 'إنشاء غرفة لعب أونلاين' : 'Create Cross-Device Room'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {isArabic
                      ? 'العب مع أصدقائك من أي جهاز آخر مع الميكروفون والدردشة الخاصة بالغرفة.'
                      : 'Play live across devices with voice microphone and private room chat.'}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-2">
                    {isArabic ? 'اختر اللعبة' : 'Select Game'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(['xo', 'trivia', 'word'] as OnlineGameType[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        data-testid={`select-room-game-${g}`}
                        onClick={() => setSelectedGame(g)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold transition ${
                          selectedGame === g
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md'
                            : isLight
                            ? 'bg-white border-slate-300 text-slate-700'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {gameLabel(g)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPrivateRoom(false)}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      !isPrivateRoom
                        ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isArabic ? 'غرفة عامة' : 'Public Room'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivateRoom(true)}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                      isPrivateRoom
                        ? 'bg-amber-500/20 border-amber-500/45 text-amber-400'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isArabic ? 'غرفة خاصة' : 'Private Room'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="create-playroom-btn"
                  disabled={!wsConnected}
                  onClick={() => {
                    sfx.playClick();
                    onCreateRoom({ gameType: selectedGame, isPrivate: isPrivateRoom });
                  }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-50 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
                >
                  {isArabic ? 'إنشاء الغرفة والانضمام' : 'Create & Enter Playroom'}
                </button>
              </div>

              {/* Join by Code & Public Lobby */}
              <div className={`lg:col-span-6 ${panel} border rounded-2xl p-5 space-y-4`}>
                <div>
                  <h3 className="text-base font-black flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-amber-400" />
                    <span>
                      {isArabic ? 'الانضمام برمز الغرفة' : 'Join Room by Code'}
                    </span>
                  </h3>
                  <form onSubmit={handleJoinSubmit} className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      data-testid="join-room-code-input"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder={isArabic ? 'أدخل رمز الغرفة (مثال: ABC123)' : 'Enter room code (e.g. ABC123)'}
                      maxLength={12}
                      dir="ltr"
                      className={`flex-1 px-3.5 py-2.5 rounded-xl border font-mono text-sm uppercase focus:outline-none focus:border-cyan-400 ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                    <button
                      type="submit"
                      data-testid="join-room-submit-btn"
                      disabled={!joinCodeInput.trim() || !wsConnected}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs transition"
                    >
                      {isArabic ? 'دخول' : 'Join'}
                    </button>
                  </form>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold text-slate-400">
                      {isArabic ? 'الغرف العامة المفتوحة' : 'Open Public Rooms'}
                    </span>
                    <span className="text-[11px] font-bold text-cyan-400 tabular-nums">
                      {publicRooms.length}
                    </span>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
                      {isArabic
                        ? 'لا توجد غرف عامة حالياً. أنشئ غرفة وشارك رمزها مع صديقك!'
                        : 'No public rooms active yet. Create one and share the Room Code!'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {publicRooms.map((room) => (
                        <div
                          key={room.roomCode}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-black">
                              <span className="font-mono text-amber-400" dir="ltr">
                                #{room.roomCode}
                              </span>
                              <span>·</span>
                              <span className="text-cyan-400">{gameLabel(room.gameType)}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {room.participants.length}/4 {isArabic ? 'لاعبين' : 'players'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onJoinRoom(room.roomCode)}
                            className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs shrink-0"
                          >
                            {isArabic ? 'انضمام' : 'Join'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Room Code + Share + Microphone Voice Bar */}
              <div className={`${panel} border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    data-testid="active-room-code"
                    dir="ltr"
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 font-mono font-black text-sm"
                  >
                    ROOM: {activeRoom.roomCode}
                  </span>

                  <button
                    type="button"
                    onClick={() => copyText('roomcode', activeRoom.roomCode)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
                  >
                    {copiedKey === 'roomcode' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{isArabic ? 'نسخ الرمز' : 'Copy Code'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'roomlink',
                        `${window.location.origin}?room=${activeRoom.roomCode}`
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-1.5"
                  >
                    {copiedKey === 'roomlink' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isArabic ? 'رابط الدعوة' : 'Invite Link'}</span>
                  </button>

                  {friends.length > 0 && (
                    <div className="flex items-center gap-1">
                      {friends.slice(0, 2).map((f) => (
                        <button
                          key={f.playerId}
                          type="button"
                          onClick={() => onInviteFriend(f.playerId)}
                          className="px-2.5 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-300 text-xs font-bold flex items-center gap-1"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>{f.displayName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Microphone Voice Chat Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="playroom-mic-toggle-btn"
                    onClick={() => {
                      sfx.playClick();
                      onToggleMic();
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                      micEnabled
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg'
                        : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/40 text-cyan-300'
                    }`}
                  >
                    {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>
                      {micEnabled
                        ? isArabic
                          ? 'الميكروفون مفعّل'
                          : 'Mic On'
                        : isArabic
                        ? 'تشغيل الميكروفون'
                        : 'Enable Mic'}
                    </span>
                  </button>

                  {micEnabled && (
                    <>
                      <button
                        type="button"
                        data-testid="playroom-mute-btn"
                        onClick={onToggleMute}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition ${
                          micMuted
                            ? 'bg-rose-500/20 border-rose-500/45 text-rose-300'
                            : 'bg-slate-800 border-slate-700 text-emerald-300'
                        }`}
                      >
                        {micMuted
                          ? isArabic
                            ? 'مكتوم'
                            : 'Muted'
                          : isArabic
                          ? 'كتم الصوت'
                          : 'Mute'}
                      </button>

                      {/* Speaking Level Meter */}
                      <div
                        className="w-20 h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden"
                        title={isArabic ? 'مستوى الصوت' : 'Voice Level'}
                      >
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-100"
                          style={{ width: `${micMuted ? 0 : micLevel}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {micError && (
                <div
                  data-testid="playroom-mic-error"
                  className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center gap-2"
                >
                  <MicOff className="w-4 h-4 shrink-0" />
                  <span>{micError}</span>
                </div>
              )}

              {/* Participants Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" data-testid="playroom-participants">
                {activeRoom.participants.map((p) => (
                  <div
                    key={p.playerId}
                    className={`${panel} border rounded-xl p-2.5 flex items-center justify-between gap-2 ${
                      p.speaking && !p.micMuted
                        ? 'ring-2 ring-emerald-400 border-emerald-400/70'
                        : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <PlayerNameBadge
                        name={p.displayName}
                        level={p.level}
                        isVip={p.isVip}
                        compact
                        nameClassName="text-xs font-black"
                      />
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">
                        {activeRoom.gameType === 'xo'
                          ? p.seat === 0
                            ? 'Player X'
                            : p.seat === 1
                            ? 'Player O'
                            : 'Spectator'
                          : `${p.score} pts`}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {p.micMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <Volume2
                          className={`w-4 h-4 ${
                            p.speaking ? 'text-emerald-400 animate-pulse' : 'text-cyan-400'
                          }`}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Game Board + Private Playroom Chat Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Multiplayer Game Panel */}
                <div className={`lg:col-span-7 ${panel} border rounded-2xl p-4 sm:p-5 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {(['xo', 'trivia', 'word'] as OnlineGameType[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => onResetRoom(g)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            activeRoom.gameType === g
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {gameLabel(g)}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      data-testid="playroom-reset-btn"
                      onClick={() => onResetRoom()}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-amber-400 flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isArabic ? 'جولة جديدة' : 'New Round'}</span>
                    </button>
                  </div>

                  {/* XO Online */}
                  {activeRoom.gameType === 'xo' && (
                    <div className="space-y-4">
                      <div className="text-center text-xs font-extrabold">
                        {activeRoom.participants.length < 2 ? (
                          <span className="text-amber-400">
                            {isArabic
                              ? `في انتظار انضمام اللاعب الثاني... شارك الرمز ${activeRoom.roomCode}`
                              : `Waiting for Player 2 to join... Share code ${activeRoom.roomCode}`}
                          </span>
                        ) : activeRoom.winnerSeat !== null ? (
                          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-sm">
                            <Trophy className="w-4 h-4" />
                            {activeRoom.winnerSeat === 'draw'
                              ? isArabic
                                ? 'تعادل!'
                                : 'Draw Match!'
                              : isArabic
                              ? `الفائز: ${
                                  activeRoom.participants.find(
                                    (p) => p.seat === activeRoom.winnerSeat
                                  )?.displayName || ''
                                }`
                              : `Winner: ${
                                  activeRoom.participants.find(
                                    (p) => p.seat === activeRoom.winnerSeat
                                  )?.displayName || ''
                                }!`}
                          </span>
                        ) : (
                          <span className="text-cyan-400">
                            {activeRoom.currentTurnSeat === mySeat
                              ? isArabic
                                ? 'دورك الآن! اختر خانة'
                                : 'Your turn! Place your mark'
                              : isArabic
                              ? `دور ${
                                  activeRoom.participants.find(
                                    (p) => p.seat === activeRoom.currentTurnSeat
                                  )?.displayName || '...'
                                }`
                              : `Waiting for ${
                                  activeRoom.participants.find(
                                    (p) => p.seat === activeRoom.currentTurnSeat
                                  )?.displayName || 'opponent'
                                }...`}
                          </span>
                        )}
                      </div>

                      <div
                        data-testid="online-xo-board"
                        className="grid grid-cols-3 gap-2.5 max-w-[270px] mx-auto aspect-square"
                      >
                        {activeRoom.board.map((cell, idx) => {
                          const isWinCell = activeRoom.winningLine?.includes(idx);
                          const canPlay =
                            activeRoom.participants.length >= 2 &&
                            activeRoom.status !== 'finished' &&
                            mySeat === activeRoom.currentTurnSeat &&
                            cell === null;
                          return (
                            <button
                              key={idx}
                              type="button"
                              data-testid={`online-xo-cell-${idx}`}
                              disabled={!canPlay}
                              onClick={() => {
                                sfx.playClick();
                                onSubmitMove({ kind: 'xo_move', cellIndex: idx });
                              }}
                              className={`rounded-2xl border text-3xl font-black flex items-center justify-center transition ${
                                isWinCell
                                  ? 'bg-amber-500 text-slate-950 border-amber-300 scale-105'
                                  : cell === 'X'
                                  ? 'bg-slate-900 border-amber-500/40 text-amber-400'
                                  : cell === 'O'
                                  ? 'bg-slate-900 border-cyan-500/40 text-cyan-400'
                                  : canPlay
                                  ? 'bg-slate-950 border-slate-700 hover:border-cyan-400 hover:bg-slate-800 cursor-pointer'
                                  : 'bg-slate-950/60 border-slate-800 text-slate-600'
                              }`}
                            >
                              {cell}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Live Trivia Race */}
                  {activeRoom.gameType === 'trivia' && activeRoom.activeTrivia && (
                    <div className="space-y-3">
                      <div className="text-[11px] font-bold text-amber-400" dir="ltr">
                        Round {activeRoom.roundIndex + 1} / {activeRoom.maxRounds}
                      </div>
                      <h4 className="text-base font-black">
                        {isArabic
                          ? activeRoom.activeTrivia.promptAr
                          : activeRoom.activeTrivia.promptEn}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(isArabic
                          ? activeRoom.activeTrivia.optionsAr
                          : activeRoom.activeTrivia.optionsEn
                        ).map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={
                              activeRoom.status === 'finished' ||
                              activeRoom.roundAnsweredPlayerIds.includes(myIdentity.playerId)
                            }
                            onClick={() => {
                              sfx.playClick();
                              onSubmitMove({ kind: 'trivia_answer', optionIndex: idx });
                            }}
                            className="p-3 rounded-xl border border-slate-700 bg-slate-900 hover:border-cyan-400 text-start text-xs font-bold transition disabled:opacity-50"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Word Scramble Duel */}
                  {activeRoom.gameType === 'word' && activeRoom.activeWord && (
                    <div className="space-y-4 text-center py-2">
                      <div className="text-[11px] font-bold text-amber-400" dir="ltr">
                        Round {activeRoom.roundIndex + 1} / {activeRoom.maxRounds}
                      </div>
                      <div className="text-2xl font-black tracking-[0.3em] text-cyan-400 font-mono" dir="ltr">
                        {activeRoom.activeWord.scrambled}
                      </div>
                      <p className="text-xs text-slate-400">
                        {isArabic
                          ? activeRoom.activeWord.hintAr
                          : activeRoom.activeWord.hintEn}
                      </p>
                      <form onSubmit={handleWordGuessSubmit} className="flex gap-2 max-w-sm mx-auto">
                        <input
                          type="text"
                          value={wordGuessInput}
                          onChange={(e) => setWordGuessInput(e.target.value.toUpperCase())}
                          placeholder={isArabic ? 'اكتب الكلمة بالإنجليزية...' : 'Type decoded word...'}
                          dir="ltr"
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono uppercase text-xs"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
                        >
                          {isArabic ? 'إرسال' : 'Solve'}
                        </button>
                      </form>
                    </div>
                  )}
                </div>

                {/* Private Playroom Chat */}
                <div
                  data-testid="playroom-private-chat"
                  className={`lg:col-span-5 ${panel} border rounded-2xl p-3.5 flex flex-col h-[360px]`}
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-black text-amber-400">
                      <MessageSquare className="w-4 h-4" />
                      <span>
                        {isArabic
                          ? 'دردشة الغرفة الخاصة'
                          : 'Private Playroom Chat'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {isArabic ? 'لأعضاء الغرفة فقط' : 'Room members only'}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {activeRoom.messages.length === 0 ? (
                      <p className="text-center text-xs text-slate-500 py-10">
                        {isArabic
                          ? 'لا توجد رسائل خاصة في الغرفة بعد.'
                          : 'No private room messages yet.'}
                      </p>
                    ) : (
                      activeRoom.messages.map((m) => {
                        const isMe = m.senderPlayerId === myIdentity.playerId;
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5">
                              <PlayerNameBadge
                                name={m.senderName}
                                level={m.senderLevel}
                                isVip={m.isVip}
                                compact
                                nameClassName="font-bold text-cyan-400"
                              />
                            </div>
                            <div
                              className={`px-3 py-2 rounded-2xl text-xs max-w-[85%] ${
                                isMe
                                  ? 'bg-cyan-500 text-slate-950 font-semibold rounded-br-none'
                                  : 'bg-slate-800 text-slate-100 rounded-bl-none'
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  <form onSubmit={handleRoomChatSubmit} className="pt-2.5 mt-2 border-t border-slate-800 flex gap-2">
                    <input
                      type="text"
                      data-testid="playroom-chat-input"
                      value={roomChatInput}
                      onChange={(e) => setRoomChatInput(e.target.value)}
                      placeholder={
                        isArabic
                          ? 'رسالة خاصة لأعضاء الغرفة...'
                          : 'Message room players...'
                      }
                      maxLength={500}
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-cyan-400 ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-900'
                          : 'bg-slate-900 border-slate-700 text-white'
                      }`}
                    />
                    <button
                      type="submit"
                      data-testid="playroom-chat-send-btn"
                      disabled={!roomChatInput.trim()}
                      className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
