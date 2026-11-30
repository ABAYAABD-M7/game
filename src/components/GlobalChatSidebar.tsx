import React, { useState, useEffect, useRef } from 'react';
import { Language, translations } from '../locales/translations';
import { db } from '../lib/firebase';
import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { sfx } from '../utils/audio';
import { MessageSquare, Send, X, User, ShieldCheck, Check } from 'lucide-react';

interface GlobalChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  currentUser?: string | null;
  onUpdateUser?: (name: string) => void;
  onOpenAuth?: () => void;
}

interface ChatMessageDoc {
  id: string;
  uid: string;
  senderName: string;
  text: string;
  createdAt?: Timestamp | null;
}

export const GlobalChatSidebar: React.FC<GlobalChatSidebarProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  currentUser,
  onUpdateUser,
  onOpenAuth,
}) => {
  const isLight = theme === 'light';
  const isArabic = lang === 'ar';
  const [messages, setMessages] = useState<ChatMessageDoc[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  
  // Username / Login state inside chat
  const [localNameInput, setLocalNameInput] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setLocalNameInput(currentUser);
    } else {
      const saved = localStorage.getItem('ilyas_chat_username');
      if (saved) {
        setLocalNameInput(saved);
        if (onUpdateUser && !currentUser) onUpdateUser(saved);
      }
    }
  }, [currentUser, onUpdateUser]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    try {
      const q = query(collection(db, 'chatMessages'), orderBy('createdAt', 'desc'), limit(50));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const docs: ChatMessageDoc[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            docs.push({
              id: docSnap.id,
              uid: data.uid,
              senderName: data.senderName,
              text: data.text,
              createdAt: data.createdAt,
            });
          });
          setMessages(docs.reverse());
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 100);
        },
        () => {}
      );

      return () => unsubscribe();
    } catch {
      // ignore
    }
  }, [isOpen]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const name = localNameInput.trim();
    if (!name) return;
    sfx.playClick();
    localStorage.setItem('ilyas_chat_username', name);
    if (onUpdateUser) onUpdateUser(name);
    setIsEditingName(false);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean || sending) return;

    sfx.playClick();
    setSending(true);

    try {
      const activeName = currentUser || localNameInput.trim() || (isArabic ? 'لاعب ضيف' : 'Guest Player');
      const syntheticUid = activeName.replace(/[^a-zA-Z0-9_-]/g, '_');

      await addDoc(collection(db, 'chatMessages'), {
        uid: syntheticUid,
        senderName: activeName,
        text: clean.substring(0, 500),
        createdAt: serverTimestamp(),
      });

      setInputText('');
    } catch {
      // fallback
    } finally {
      setSending(false);
    }
  };

  const formatTimestamp = (ts?: Timestamp | null) => {
    if (!ts || !ts.toDate) return isArabic ? 'الآن' : 'Just now';
    try {
      const d = ts.toDate();
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isArabic ? 'الآن' : 'Just now';
    }
  };

  if (!isOpen) return null;

  const activeSender = currentUser || localNameInput.trim() || '';

  return (
    <div
      data-testid="global-chat-sidebar"
      className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 shadow-2xl flex flex-col border-s backdrop-blur-xl transition-all duration-300"
      style={{
        backgroundColor: isLight ? 'rgba(255,255,255,0.97)' : 'rgba(10, 15, 30, 0.97)',
      }}
    >
      {/* Header */}
      <div className={`p-4 border-b flex items-center justify-between ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm">
              {isArabic ? 'دردشة الواحة الحية' : 'Live Oasis Global Chat'}
            </h3>
            <p className="text-[10px] text-slate-400">
              {isArabic ? `أنت تسجل باسم: ${activeSender || 'ضيف'}` : `Posting as: ${activeSender || 'Guest'}`}
            </p>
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
            isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Login & Name Entry Bar at the beginning */}
      <div className={`p-3.5 border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
        {!activeSender || isEditingName ? (
          <form onSubmit={handleSaveName} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-400">
                {isArabic ? 'أدخل اسمك أو سجل دخولك للبدء:' : 'Enter your name or login to start:'}
              </span>
              {activeSender && (
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="text-[10px] text-slate-400 hover:text-white"
                >
                  {isArabic ? 'إلغاء' : 'Cancel'}
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={localNameInput}
                  onChange={(e) => setLocalNameInput(e.target.value)}
                  placeholder={isArabic ? 'اكتب اسمك المستعار...' : 'Type your display name...'}
                  maxLength={30}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:border-cyan-400 ${
                    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-md transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isArabic ? 'حفظ' : 'Save'}</span>
              </button>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenAuth();
                }}
                className="w-full mt-1.5 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30 text-[11px] font-bold flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isArabic ? 'تسجيل الدخول السحابي عبر جوجل' : 'Google Cloud Login'}</span>
              </button>
            )}
          </form>
        ) : (
          <div className="flex items-center justify-between text-xs py-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 font-extrabold text-xs">
                {activeSender.charAt(0).toUpperCase()}
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">{isArabic ? 'مسجل باسم' : 'Logged in as'}</span>
                <span className="font-extrabold text-cyan-300">{activeSender}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsEditingName(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 text-[10px] font-bold border border-slate-700 transition"
            >
              {isArabic ? 'تغيير الاسم' : 'Change Name'}
            </button>
          </div>
        )}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5" dir="ltr">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 text-xs">
            <MessageSquare className="w-8 h-8 text-slate-600 mb-2 animate-pulse" />
            <p>{isArabic ? 'لا توجد رسائل بعد. كن أول من يشارك!' : 'No messages yet. Be the first to say hello!'}</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = activeSender && m.senderName === activeSender;
            const timeStr = formatTimestamp(m.createdAt);
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                {/* Sender Name & Timestamp */}
                <div className={`flex items-center gap-2 text-[10px] text-slate-400 mb-1 px-1 ${isMe ? 'flex-row-reverse' : ''}`}>
                  <span className="font-extrabold text-cyan-400">{m.senderName}</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-[9px] text-slate-400 font-mono">{timeStr}</span>
                </div>

                {/* Message Bubble */}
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

      {/* Input Form */}
      <form
        onSubmit={handleSendMessage}
        className={`p-3.5 border-t flex items-center gap-2 ${isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-950'}`}
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isArabic ? 'اكتب رسالة عامة...' : 'Type a public message...'}
          maxLength={500}
          className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-cyan-400 transition ${
            isLight
              ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
              : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500'
          }`}
        />
        <button
          type="submit"
          disabled={sending || !inputText.trim()}
          aria-label="Send message"
          className="p-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 transition shadow-md"
        >
          <Send className="w-4 h-4 fill-slate-950" />
        </button>
      </form>
    </div>
  );
};
