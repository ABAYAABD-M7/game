import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../locales/translations';
import { db } from '../lib/firebase';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import {
  FriendRequestRecord,
  OnlinePlayroomState,
  PlayerSummary,
  SocialChatMessage,
} from '../utils/socialAndMultiplayer';
import { PlayerNameBadge } from './PlayerNameBadge';
import { sfx } from '../utils/audio';
import {
  Check,
  Copy,
  Gamepad2,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface GlobalChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  currentUser?: string | null;
  firebaseUser?: FirebaseUser | null;
  myIdentity: PlayerSummary;
  wsConnected: boolean;
  generalMessages: SocialChatMessage[];
  friends: PlayerSummary[];
  incomingRequests: FriendRequestRecord[];
  outgoingRequests: FriendRequestRecord[];
  dmThreads: Record<string, SocialChatMessage[]>;
  activeDmFriendId: string | null;
  activeRoom: OnlinePlayroomState | null;
  socialError: string | null;
  socialNotice: string | null;
  onSendGeneralMessage: (text: string) => void;
  onSendFriendRequestById: (targetPlayerId: string) => void;
  onRespondFriendRequest: (requestId: string, action: 'accepted' | 'declined') => void;
  onOpenDmWithFriend: (friendPlayerId: string) => void;
  onSendDirectMessage: (friendPlayerId: string, text: string) => void;
  onInviteFriendToRoom: (friendPlayerId: string) => void;
  onOpenPlayroomModal?: () => void;
  onOpenAuth?: () => void;
}

type SocialTab = 'general' | 'friends' | 'dm';

export const GlobalChatSidebar: React.FC<GlobalChatSidebarProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  currentUser,
  firebaseUser,
  myIdentity,
  wsConnected,
  generalMessages,
  friends,
  incomingRequests,
  outgoingRequests,
  dmThreads,
  activeDmFriendId,
  activeRoom,
  socialError,
  socialNotice,
  onSendGeneralMessage,
  onSendFriendRequestById,
  onRespondFriendRequest,
  onOpenDmWithFriend,
  onSendDirectMessage,
  onInviteFriendToRoom,
  onOpenPlayroomModal,
  onOpenAuth,
}) => {
  const isLight = theme === 'light';
  const isArabic = lang === 'ar';
  const [activeTab, setActiveTab] = useState<SocialTab>('general');
  const [inputText, setInputText] = useState('');
  const [friendIdInput, setFriendIdInput] = useState('');
  const [dmText, setDmText] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const dmEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === 'general') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (activeTab === 'dm') {
      dmEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeTab, generalMessages.length, dmThreads, activeDmFriendId]);

  if (!isOpen) return null;

  const selectedDmFriend =
    friends.find((f) => f.playerId === activeDmFriendId) || friends[0] || null;
  const activeDmMessages = selectedDmFriend
    ? dmThreads[selectedDmFriend.playerId] || []
    : [];

  const formatTime = (iso?: string) => {
    if (!iso) return isArabic ? 'الآن' : 'Now';
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isArabic ? 'الآن' : 'Now';
    }
  };

  const handleCopyMyId = () => {
    try {
      navigator.clipboard?.writeText(myIdentity.playerId);
    } catch {
      // ignore
    }
    sfx.playClick();
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSendGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean) return;
    sfx.playClick();
    onSendGeneralMessage(clean);
    setInputText('');

    if (firebaseUser?.emailVerified) {
      addDoc(collection(db, 'chatMessages'), {
        uid: firebaseUser.uid,
        playerId: myIdentity.playerId,
        senderName: myIdentity.displayName,
        senderLevel: myIdentity.level,
        isVip: myIdentity.isVip,
        text: clean.slice(0, 500),
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendIdInput.trim()) return;
    sfx.playClick();
    onSendFriendRequestById(friendIdInput.trim());
    setFriendIdInput('');
  };

  const handleSendDmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDmFriend || !dmText.trim()) return;
    sfx.playClick();
    onSendDirectMessage(selectedDmFriend.playerId, dmText.trim());
    setDmText('');
  };

  return (
    <div
      data-testid="global-chat-sidebar"
      className="fixed inset-y-0 right-0 z-50 w-full sm:w-[410px] shadow-2xl flex flex-col border-s backdrop-blur-xl transition-all duration-300"
      style={{
        backgroundColor: isLight
          ? 'rgba(255,255,255,0.98)'
          : 'rgba(10, 15, 30, 0.98)',
      }}
    >
      {/* Header */}
      <div
        className={`p-4 border-b flex items-center justify-between ${
          isLight ? 'border-slate-200' : 'border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <PlayerNameBadge
              name={currentUser || (isArabic ? 'ضيف' : 'Guest')}
              level={myIdentity.level}
              isVip={myIdentity.isVip}
              nameClassName="font-extrabold text-sm"
            />
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
              <span
                data-testid="sidebar-my-player-id"
                className="font-mono font-bold text-amber-400"
                dir="ltr"
              >
                {myIdentity.playerId}
              </span>
              <button
                type="button"
                onClick={handleCopyMyId}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-0.5"
              >
                {copiedId ? (
                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                ) : (
                  <Copy className="w-2.5 h-2.5" />
                )}
              </button>
              <span
                className={
                  wsConnected ? 'text-emerald-400 font-bold' : 'text-amber-400'
                }
              >
                · {wsConnected ? (isArabic ? 'متصل' : 'Live') : '...'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            onClose();
          }}
          aria-label="Close chat"
          className={`p-2 rounded-xl border transition ${
            isLight
              ? 'bg-slate-100 border-slate-300 text-slate-700'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Tabs: General Chat | Friends & ID | Special 1-on-1 DM */}
      <div
        className={`p-2 border-b grid grid-cols-3 gap-1 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
        }`}
      >
        <button
          type="button"
          data-testid="social-tab-general"
          onClick={() => setActiveTab('general')}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
            activeTab === 'general'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{isArabic ? 'العامة' : 'General'}</span>
        </button>

        <button
          type="button"
          data-testid="social-tab-friends"
          onClick={() => setActiveTab('friends')}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 relative ${
            activeTab === 'friends'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{isArabic ? 'الأصدقاء' : 'Friends'}</span>
          {incomingRequests.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black">
              {incomingRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="social-tab-dm"
          onClick={() => {
            setActiveTab('dm');
            if (selectedDmFriend) onOpenDmWithFriend(selectedDmFriend.playerId);
          }}
          className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 ${
            activeTab === 'dm'
              ? 'bg-violet-500 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isArabic ? 'خاص صديق' : 'Friend DM'}</span>
        </button>
      </div>

      {/* Playroom Shortcut */}
      {onOpenPlayroomModal && (
        <div className="px-3 pt-2.5">
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onOpenPlayroomModal();
            }}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500/15 to-emerald-500/15 border border-cyan-500/35 text-cyan-300 hover:border-cyan-400 text-xs font-extrabold flex items-center justify-center gap-2 transition"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>
              {activeRoom
                ? isArabic
                  ? `فتح غرفة اللعب (${activeRoom.roomCode})`
                  : `Open Playroom (${activeRoom.roomCode})`
                : isArabic
                ? 'فتح غرف اللعب الأونلاين والصوت'
                : 'Open Online Playrooms & Voice'}
            </span>
          </button>
        </div>
      )}

      {/* Alerts */}
      {socialError && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
          {socialError}
        </div>
      )}
      {socialNotice && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
          {socialNotice}
        </div>
      )}

      {/* TAB 1: GENERAL CHAT FOR EVERYONE */}
      {activeTab === 'general' && (
        <>
          <div
            data-testid="general-chat-messages"
            className="flex-1 overflow-y-auto p-4 space-y-3"
          >
            {generalMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 text-xs">
                <MessageSquare className="w-8 h-8 text-slate-600 mb-2" />
                <p>
                  {isArabic
                    ? 'مرحباً في الدردشة العامة للجميع! ابدأ المحادثة.'
                    : 'Welcome to General Chat for everyone! Say hello.'}
                </p>
              </div>
            ) : (
              generalMessages.map((m) => {
                const isMe = m.senderPlayerId === myIdentity.playerId;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1 ${
                        isMe ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <PlayerNameBadge
                        name={m.senderName}
                        level={m.senderLevel}
                        isVip={m.isVip}
                        compact
                        nameClassName="font-extrabold text-cyan-400"
                      />
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => onSendFriendRequestById(m.senderPlayerId)}
                          title={`${isArabic ? 'إضافة صديق' : 'Add Friend'} (${m.senderPlayerId})`}
                          className="p-0.5 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-400 transition"
                        >
                          <UserPlus className="w-3 h-3" />
                        </button>
                      )}
                      <span className="text-[9px] text-slate-500 font-mono">
                        {formatTime(m.createdAt)}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-2xl text-xs max-w-[85%] leading-relaxed shadow-md ${
                        isMe
                          ? 'bg-cyan-500 text-slate-950 rounded-br-none font-medium'
                          : isLight
                          ? 'bg-slate-100 text-slate-900 border border-slate-200 rounded-bl-none'
                          : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-none'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSendGeneral}
            className={`p-3.5 border-t flex items-center gap-2 ${
              isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-950'
            }`}
          >
            <input
              type="text"
              data-testid="general-chat-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isArabic ? 'اكتب رسالة في الدردشة العامة...' : 'Type in General Chat...'
              }
              maxLength={500}
              className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-cyan-400 transition ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            />
            <button
              type="submit"
              data-testid="general-chat-send-btn"
              disabled={!inputText.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 transition shadow-md"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}

      {/* TAB 2: ADD FRIEND BY ID & FRIENDS LIST */}
      {activeTab === 'friends' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Add Friend by Player ID Box */}
          <form
            onSubmit={handleAddFriendSubmit}
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/90 border-slate-800'
            }`}
          >
            <label className="text-xs font-black text-amber-400 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              <span>
                {isArabic
                  ? 'أضف صديقاً عبر رقم المعرّف (ID)'
                  : 'Add Friend by Player ID'}
              </span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                data-testid="add-friend-id-input"
                value={friendIdInput}
                onChange={(e) => setFriendIdInput(e.target.value.toUpperCase())}
                placeholder={isArabic ? 'مثال: ILY-7K9P2M' : 'e.g. ILY-7K9P2M'}
                dir="ltr"
                maxLength={32}
                className={`flex-1 px-3 py-2 rounded-xl border font-mono text-xs uppercase focus:outline-none focus:border-amber-400 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
              <button
                type="submit"
                data-testid="send-friend-req-btn"
                disabled={!friendIdInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs"
              >
                {isArabic ? 'إضافة' : 'Add'}
              </button>
            </div>
          </form>

          {/* Incoming Friend Requests */}
          {incomingRequests.length > 0 && (
            <div className="space-y-2" data-testid="incoming-friend-requests">
              <h4 className="text-xs font-extrabold text-cyan-400">
                {isArabic ? 'طلبات الصداقة الواردة' : 'Incoming Requests'} (
                {incomingRequests.length})
              </h4>
              {incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <PlayerNameBadge
                      name={req.fromName}
                      level={req.fromLevel}
                      isVip={req.fromIsVip}
                      compact
                      nameClassName="text-xs font-black"
                    />
                    <div className="text-[10px] font-mono text-slate-400" dir="ltr">
                      {req.fromPlayerId}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`accept-friend-${req.fromPlayerId}`}
                      onClick={() => onRespondFriendRequest(req.id, 'accepted')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[11px]"
                    >
                      {isArabic ? 'قبول' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondFriendRequest(req.id, 'declined')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold text-[11px]"
                    >
                      {isArabic ? 'رفض' : 'Decline'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Outgoing Pending */}
          {outgoingRequests.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="text-[11px] font-bold text-slate-400">
                {isArabic ? 'طلبات مرسلة بانتظار الموافقة' : 'Sent Requests'}
              </h4>
              {outgoingRequests.map((req) => (
                <div
                  key={req.id}
                  className="px-3 py-2 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center justify-between text-xs"
                >
                  <span>{req.toName}</span>
                  <span className="font-mono text-[10px] text-amber-400" dir="ltr">
                    {req.toPlayerId}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Accepted Friends List */}
          <div className="space-y-2" data-testid="friends-list">
            <h4 className="text-xs font-extrabold text-slate-300 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span>
                {isArabic ? 'قائمة الأصدقاء' : 'Friends'} ({friends.length})
              </span>
            </h4>
            {friends.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                {isArabic
                  ? 'لا يوجد أصدقاء بعد. اكتب معرّف صديقك أعلاه لإضافته!'
                  : 'No friends yet. Enter your friend ID above to connect!'}
              </p>
            ) : (
              friends.map((f) => (
                <div
                  key={f.playerId}
                  className="p-3 rounded-2xl border border-slate-800 bg-slate-900/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <PlayerNameBadge
                      name={f.displayName}
                      level={f.level}
                      isVip={f.isVip}
                      compact
                      nameClassName="text-xs font-black"
                    />
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          f.online ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                      <span className="font-mono" dir="ltr">
                        {f.playerId}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`open-dm-${f.playerId}`}
                      onClick={() => {
                        onOpenDmWithFriend(f.playerId);
                        setActiveTab('dm');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-300 text-[11px] font-bold"
                    >
                      {isArabic ? 'دردشة خاصة' : 'Chat'}
                    </button>
                    {activeRoom && (
                      <button
                        type="button"
                        onClick={() => onInviteFriendToRoom(f.playerId)}
                        className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-[11px] font-bold"
                      >
                        {isArabic ? 'دعوة' : 'Invite'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {onOpenAuth && !currentUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold"
            >
              {isArabic ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          )}
        </div>
      )}

      {/* TAB 3: SPECIAL 1-ON-1 FRIEND DM CHAT */}
      {activeTab === 'dm' && (
        <>
          <div className="px-3 py-2 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto">
            {friends.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                {isArabic
                  ? 'أضف صديقاً أولاً لفتح دردشة خاصة بينكما.'
                  : 'Add a friend first to start a private 1-on-1 chat.'}
              </span>
            ) : (
              friends.map((f) => (
                <button
                  key={f.playerId}
                  type="button"
                  onClick={() => onOpenDmWithFriend(f.playerId)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border ${
                    selectedDmFriend?.playerId === f.playerId
                      ? 'bg-violet-500 text-white border-violet-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {f.displayName}
                </button>
              ))
            )}
          </div>

          <div
            data-testid="friend-dm-messages"
            className="flex-1 overflow-y-auto p-4 space-y-3"
          >
            {!selectedDmFriend ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-slate-500">
                {isArabic
                  ? 'اختر صديقاً من تبويب الأصدقاء لبدء محادثة خاصة.'
                  : 'Select a friend from the Friends tab to message privately.'}
              </div>
            ) : activeDmMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-slate-500">
                {isArabic
                  ? `محادثة خاصة بينك وبين ${selectedDmFriend.displayName}`
                  : `Private 1-on-1 chat with ${selectedDmFriend.displayName}`}
              </div>
            ) : (
              activeDmMessages.map((m) => {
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
                        nameClassName="font-bold text-violet-400"
                      />
                      <span className="text-[9px] text-slate-500 font-mono">
                        {formatTime(m.createdAt)}
                      </span>
                    </div>
                    <div
                      className={`p-3 rounded-2xl text-xs max-w-[85%] ${
                        isMe
                          ? 'bg-violet-500 text-white rounded-br-none'
                          : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={dmEndRef} />
          </div>

          <form
            onSubmit={handleSendDmSubmit}
            className={`p-3.5 border-t flex items-center gap-2 ${
              isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-950'
            }`}
          >
            <input
              type="text"
              data-testid="friend-dm-input"
              disabled={!selectedDmFriend}
              value={dmText}
              onChange={(e) => setDmText(e.target.value)}
              placeholder={
                selectedDmFriend
                  ? isArabic
                    ? `رسالة خاصة إلى ${selectedDmFriend.displayName}...`
                    : `Private message to ${selectedDmFriend.displayName}...`
                  : isArabic
                  ? 'أضف صديقاً أولاً...'
                  : 'Add a friend first...'
              }
              maxLength={500}
              className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-violet-400 disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            />
            <button
              type="submit"
              data-testid="friend-dm-send-btn"
              disabled={!selectedDmFriend || !dmText.trim()}
              className="p-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white transition shadow-md"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
