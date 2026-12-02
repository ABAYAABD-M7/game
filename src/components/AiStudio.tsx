import React, { useEffect, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import {
  ChatModelId,
  ImageAspectRatio,
  ImageSize,
  MusicModelId,
  VideoAspectRatio,
} from '../utils/aiValidation';
import {
  base64PcmToAudioBuffer,
  fileToBase64,
  floatTo16BitBase64,
} from '../utils/liveAudio';
import { saveCloudAiCreation } from '../lib/firestoreSync';
import { safeFetchJson } from '../utils/safeFetch';
import {
  AudioLines,
  Bot,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
  AlertCircle,
} from 'lucide-react';

export type AiStudioTab = 'chat' | 'image' | 'music' | 'video' | 'voice' | 'transcribe';

interface AiStudioProps {
  lang: Language;
  theme: string;
  firebaseUser: FirebaseUser | null;
  onExit: () => void;
  initialTab?: AiStudioTab;
  onAiAction?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
}

interface LiveTranscriptItem {
  id: string;
  speaker: 'user' | 'ai';
  text: string;
}

export const AiStudio: React.FC<AiStudioProps> = ({
  lang,
  theme,
  firebaseUser,
  onExit,
  initialTab = 'chat',
  onAiAction,
}) => {
  const isArabic = lang === 'ar';
  const [activeTab, setActiveTab] = useState<AiStudioTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- Chatbot State ---
  const [chatModel, setChatModel] = useState<ChatModelId>('gemini-4-hydrogen');
  const [systemInstruction, setSystemInstruction] = useState<string>(
    isArabic
      ? 'أنت مساعد ذكي ومبدع داخل بوابة ألعاب إلياس. أجب بوضوح وبطريقة مفيدة.'
      : 'You are a helpful, creative AI companion inside Bawabat Al-Aab Ilyas.'
  );
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // --- Image Studio State ---
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageAspect, setImageAspect] = useState<ImageAspectRatio>('1:1');
  const [imageSize, setImageSize] = useState<ImageSize>('1K');
  const [editSourceImage, setEditSourceImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');

  // --- Music Studio State ---
  const [musicPrompt, setMusicPrompt] = useState(
    'High-energy electronic music fused with Gnawa rhythms and Moroccan trap beats, instrumental backing track suitable for an action-packed gaming website, modern and engaging.'
  );
  const [musicModel, setMusicModel] = useState<MusicModelId>('lyria-3-clip-preview');
  const [musicRefImage, setMusicRefImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [musicAudioUrl, setMusicAudioUrl] = useState<string | null>(null);
  const [musicLyrics, setMusicLyrics] = useState('');
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState('');

  // --- Video & Animator State ---
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoAspect, setVideoAspect] = useState<VideoAspectRatio>('16:9');
  const [videoRefImage, setVideoRefImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState('');

  // --- Live Voice State ---
  const [liveVoice, setLiveVoice] = useState<'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir'>('Zephyr');
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveConnecting, setLiveConnecting] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [liveTranscripts, setLiveTranscripts] = useState<LiveTranscriptItem[]>([]);
  const [liveTextNudge, setLiveTextNudge] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlaybackTimeRef = useRef<number>(0);

  // --- Transcribe State ---
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [transcribeLoading, setTranscribeLoading] = useState(false);
  const [transcribeResult, setTranscribeResult] = useState('');
  const [transcribeError, setTranscribeError] = useState('');
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatLoading]);

  const stopLiveSession = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    nextPlaybackTimeRef.current = 0;
    setLiveConnected(false);
    setLiveConnecting(false);
  };

  useEffect(() => {
    return () => {
      stopLiveSession();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // --- Handlers ---
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    sfx.playClick();
    setChatError('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const historyPayload = chatMessages.map((m) => ({ role: m.role, text: m.text }));
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await safeFetchJson<{ text?: string; error?: string }>('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: chatModel,
          message: trimmed,
          systemInstruction,
          history: historyPayload,
        }),
      });
      if (!res.ok || !res.data) {
        setChatError(res.error || res.data?.error || 'Chat request failed.');
      } else {
        const replyText = String(res.data.text || '');
        setChatMessages((prev) => [
          ...prev,
          { id: `m_${Date.now()}`, role: 'model', text: replyText, model: chatModel },
        ]);
        onAiAction?.();
        saveCloudAiCreation(firebaseUser, {
          kind: 'chat',
          model: chatModel,
          prompt: trimmed,
          summary: replyText,
        }).catch(() => {});
      }
    } catch {
      setChatError(isArabic ? 'تعذر الاتصال بالخادم.' : 'Failed to connect to the server.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imagePrompt.trim();
    if (!trimmed || imageLoading) return;
    sfx.playClick();
    setImageError('');
    setImageLoading(true);

    try {
      const res = await safeFetchJson<{ imageDataUrl?: string; caption?: string; error?: string }>('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          aspectRatio: imageAspect,
          imageSize,
          imageBase64: editSourceImage?.base64,
          mimeType: editSourceImage?.mimeType,
        }),
      });
      if (!res.ok || !res.data?.imageDataUrl) {
        setImageError(res.error || res.data?.error || 'Image generation failed.');
      } else {
        setGeneratedImageUrl(res.data.imageDataUrl);
        setImageCaption(res.data.caption || '');
        sfx.playSuccess();
        onAiAction?.();
        saveCloudAiCreation(firebaseUser, {
          kind: 'image',
          model: 'gemini-nano-banana-2.1',
          prompt: trimmed,
          summary: `${imageAspect} ${imageSize} generated image`,
        }).catch(() => {});
      }
    } catch {
      setImageError(isArabic ? 'حدث خطأ أثناء إنشاء الصورة.' : 'Network error while generating image.');
    } finally {
      setImageLoading(false);
    }
  };

  const handleGenerateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = musicPrompt.trim();
    if (!trimmed || musicLoading) return;
    sfx.playClick();
    setMusicError('');
    setMusicLoading(true);

    try {
      const res = await safeFetchJson<{ audioDataUrl?: string; lyrics?: string; error?: string }>('/api/ai/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          model: musicModel,
          imageBase64: musicRefImage?.base64,
          mimeType: musicRefImage?.mimeType,
        }),
      });
      if (!res.ok || !res.data?.audioDataUrl) {
        setMusicError(res.error || res.data?.error || 'Music generation failed.');
      } else {
        setMusicAudioUrl(res.data.audioDataUrl);
        setMusicLyrics(res.data.lyrics || '');
        sfx.playSuccess();
        onAiAction?.();
        saveCloudAiCreation(firebaseUser, {
          kind: 'music',
          model: musicModel,
          prompt: trimmed,
          summary: res.data.lyrics || 'Generated audio track',
        }).catch(() => {});
      }
    } catch {
      setMusicError(isArabic ? 'تعذر توليد الموسيقى.' : 'Network error while generating music.');
    } finally {
      setMusicLoading(false);
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoPrompt.trim();
    if (!trimmed || videoLoading) return;
    sfx.playClick();
    setVideoError('');
    setVideoLoading(true);

    try {
      const res = await safeFetchJson<{ videoDataUrl?: string; videoUri?: string; error?: string }>('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          aspectRatio: videoAspect,
          imageBase64: videoRefImage?.base64,
          mimeType: videoRefImage?.mimeType,
        }),
      });
      if (!res.ok || !res.data) {
        setVideoError(res.error || res.data?.error || 'Video generation failed.');
      } else {
        setVideoUrl(res.data.videoDataUrl || res.data.videoUri || null);
        sfx.playSuccess();
        onAiAction?.();
        saveCloudAiCreation(firebaseUser, {
          kind: 'video',
          model: 'gemini-omni-1.2-flash',
          prompt: trimmed,
          summary: videoRefImage ? `Animated image (${videoAspect})` : `Text-to-video (${videoAspect})`,
        }).catch(() => {});
      }
    } catch {
      setVideoError(isArabic ? 'تعذر إنشاء الفيديو.' : 'Network error while creating video.');
    } finally {
      setVideoLoading(false);
    }
  };

  const startLiveSession = async () => {
    if (liveConnected || liveConnecting) return;
    sfx.playClick();
    setLiveError('');
    setLiveConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextPlaybackTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live?voice=${liveVoice}&lang=${lang}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as {
            status?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };

          if (data.status === 'connected') {
            setLiveConnected(true);
            setLiveConnecting(false);
          }
          if (data.error) {
            setLiveError(data.error);
            stopLiveSession();
            return;
          }
          if (data.inputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-20),
              { id: `u_${Date.now()}_${Math.random()}`, speaker: 'user', text: data.inputTranscript! },
            ]);
          }
          if (data.outputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-20),
              { id: `a_${Date.now()}_${Math.random()}`, speaker: 'ai', text: data.outputTranscript! },
            ]);
          }
          if (data.interrupted && outputAudioCtxRef.current) {
            nextPlaybackTimeRef.current = outputAudioCtxRef.current.currentTime;
          }
          if (data.audio && outputAudioCtxRef.current) {
            const ctx = outputAudioCtxRef.current;
            const buffer = base64PcmToAudioBuffer(ctx, data.audio, 24000);
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(ctx.destination);
            const startAt = Math.max(ctx.currentTime, nextPlaybackTimeRef.current);
            src.start(startAt);
            nextPlaybackTimeRef.current = startAt + buffer.duration;
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        setLiveError(isArabic ? 'انقطع الاتصال بالمحادثة الصوتية المباشرة.' : 'Live voice WebSocket error.');
        stopLiveSession();
      };

      ws.onclose = () => {
        setLiveConnected(false);
        setLiveConnecting(false);
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (ev) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const floatSamples = ev.inputBuffer.getChannelData(0);
        const audioBase64 = floatTo16BitBase64(floatSamples);
        ws.send(JSON.stringify({ audio: audioBase64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone permission denied.';
      setLiveError(msg);
      stopLiveSession();
    }
  };

  const handleSendLiveNudge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !liveTextNudge.trim()) return;
    const text = liveTextNudge.trim();
    wsRef.current.send(JSON.stringify({ text }));
    setLiveTranscripts((prev) => [
      ...prev.slice(-20),
      { id: `ut_${Date.now()}`, speaker: 'user', text },
    ]);
    setLiveTextNudge('');
  };

  const runTranscription = async (audioBase64: string, mimeType: string) => {
    setTranscribeError('');
    setTranscribeLoading(true);
    try {
      const res = await safeFetchJson<{ transcript?: string; error?: string }>('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, mimeType, lang }),
      });
      if (!res.ok || !res.data) {
        setTranscribeError(res.error || res.data?.error || 'Transcription failed.');
      } else {
        const text = String(res.data.transcript || '');
        setTranscribeResult(text);
        sfx.playSuccess();
        onAiAction?.();
        saveCloudAiCreation(firebaseUser, {
          kind: 'transcript',
          model: 'gemini-3.5-transcribe',
          prompt: `Audio transcription (${mimeType})`,
          summary: text,
        }).catch(() => {});
      }
    } catch {
      setTranscribeError(isArabic ? 'تعذر تفريغ الصوت.' : 'Network error during transcription.');
    } finally {
      setTranscribeLoading(false);
    }
  };

  const toggleRecordingTranscribe = async () => {
    sfx.playClick();
    if (isRecordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      return;
    }

    setTranscribeError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          if (base64) {
            runTranscription(base64, mimeType);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setIsRecordingAudio(true);
    } catch (err) {
      setTranscribeError(err instanceof Error ? err.message : 'Microphone access denied.');
    }
  };

  const cardBg =
    theme === 'light'
      ? 'bg-white border-slate-200 text-slate-900'
      : 'bg-slate-900/95 border-slate-800 text-slate-100';
  const inputBg =
    theme === 'light'
      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
      : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500';

  const tabs: Array<{ id: AiStudioTab; labelEn: string; labelAr: string; icon: React.ReactNode }> = [
    { id: 'chat', labelEn: 'Gemini Chat', labelAr: 'دردشة جيميني', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'image', labelEn: 'Image Studio', labelAr: 'استوديو الصور', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'music', labelEn: 'Lyria Music', labelAr: 'توليد الموسيقى', icon: <Music className="w-4 h-4" /> },
    { id: 'video', labelEn: 'Video & Animate', labelAr: 'الفيديو والتحريك', icon: <Film className="w-4 h-4" /> },
    { id: 'voice', labelEn: 'Live Voice', labelAr: 'محادثة صوتية', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'transcribe', labelEn: 'Transcribe', labelAr: 'تفريغ الصوت', icon: <AudioLines className="w-4 h-4" /> },
  ];

  const renderErrorBox = (msg: string) =>
    msg ? (
      <div
        role="alert"
        className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-semibold flex items-start gap-2.5"
      >
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{msg}</span>
      </div>
    ) : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
      {/* Studio Top Header */}
      <div className={`${cardBg} border rounded-3xl p-6 mb-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4`}>
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-lg">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black">
              {isArabic ? 'استوديو إلياس للذكاء الاصطناعي' : 'Ilyas AI Creative & Voice Studio'}
            </h2>
            <p className="text-xs text-slate-400">
              {isArabic
                ? 'دردشة ذكية، إنشاء وتعديل الصور، تأليف الموسيقى، توليد الفيديو، محادثة صوتية مباشرة وتفريغ الصوت'
                : 'Multi-turn Gemini chat, Nano Banana images, Lyria music, Omni video & animation, Live voice, and transcription'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            stopLiveSession();
            onExit();
          }}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition"
        >
          {isArabic ? '← العودة للألعاب' : '← Back to Games'}
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className={`${cardBg} border rounded-2xl p-2 mb-6 flex items-center gap-1.5 overflow-x-auto`}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`ai-tab-${tab.id}`}
            onClick={() => {
              sfx.playClick();
              setActiveTab(tab.id);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg'
                : theme === 'light'
                ? 'text-slate-600 hover:bg-slate-100'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.icon}
            <span>{isArabic ? tab.labelAr : tab.labelEn}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: GEMINI CHATBOT */}
      {activeTab === 'chat' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col gap-4`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="chat-model-select" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'نموذج جيميني' : 'Gemini Model'}
              </label>
              <select
                id="chat-model-select"
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as ChatModelId)}
                className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-amber-500`}
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Free · Fast)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Free · Ultra-Light)</option>
                <option value="gemini-4-neon">gemini-4-neon (Paid Key · Thinking)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Paid Key · Pro Reasoning)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="chat-system-input" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'تعليمات النظام (شخصية المساعد)' : 'System Instructions (Persona)'}
              </label>
              <input
                id="chat-system-input"
                type="text"
                value={systemInstruction}
                onChange={(e) => setSystemInstruction(e.target.value)}
                className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-amber-500`}
              />
            </div>
          </div>

          <div
            ref={chatScrollRef}
            className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'} border rounded-2xl p-4 h-80 overflow-y-auto space-y-3`}
          >
            {chatMessages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-xs">
                <Bot className="w-8 h-8 text-amber-500 mb-2" />
                <p>
                  {isArabic
                    ? 'ابدأ محادثة متعددة الأدوار بالعربية أو الإنجليزية مع جيميني.'
                    : 'Start a multi-turn conversation in Arabic or English with Gemini.'}
                </p>
              </div>
            )}

            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : theme === 'light'
                      ? 'bg-white border border-slate-200 text-slate-800'
                      : 'bg-slate-900 border border-slate-800 text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isArabic ? 'جاري التفكير والكتابة...' : 'Gemini is thinking...'}</span>
              </div>
            )}
          </div>

          {renderErrorBox(chatError)}

          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={isArabic ? 'اكتب رسالتك هنا...' : 'Ask Gemini anything...'}
              className={`flex-1 ${inputBg} border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-amber-500`}
            />
            <button
              type="button"
              onClick={() => {
                setChatMessages([]);
                setChatError('');
              }}
              title={isArabic ? 'مسح المحادثة' : 'Clear Chat'}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>{isArabic ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: IMAGE CREATE & EDIT */}
      {activeTab === 'image' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-6`}>
          <form onSubmit={handleGenerateImage} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">
                {isArabic ? 'إنشاء وتعديل الصور (Nano Banana 2.1)' : 'Create & Edit Images (gemini-nano-banana-2.1)'}
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                {isArabic ? 'مفتاح مدفوع' : 'Paid Key Model'}
              </span>
            </div>

            <div>
              <label htmlFor="image-prompt" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'وصف الصورة أو التعديل المطلوب' : 'Prompt (Generation or Edit Instruction)'}
              </label>
              <textarea
                id="image-prompt"
                rows={3}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder={
                  isArabic
                    ? 'مثال: واحة مغربية ذهبية تحت النجوم مع أقواس هندسية مضيئة...'
                    : 'e.g. Golden Arabian oasis courtyard under twilight stars with geometric lanterns...'
                }
                className={`w-full ${inputBg} border rounded-xl p-3 text-sm focus:outline-none focus:border-amber-500`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="image-aspect" className="block text-xs font-bold text-slate-400 mb-1.5">
                  {isArabic ? 'نسبة الأبعاد' : 'Aspect Ratio'}
                </label>
                <select
                  id="image-aspect"
                  value={imageAspect}
                  onChange={(e) => setImageAspect(e.target.value as ImageAspectRatio)}
                  className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs font-semibold`}
                >
                  <option value="1:1">1:1 (Square)</option>
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Portrait)</option>
                  <option value="4:3">4:3</option>
                  <option value="3:4">3:4</option>
                </select>
              </div>
              <div>
                <label htmlFor="image-size" className="block text-xs font-bold text-slate-400 mb-1.5">
                  {isArabic ? 'الدقة' : 'Resolution'}
                </label>
                <select
                  id="image-size"
                  value={imageSize}
                  onChange={(e) => setImageSize(e.target.value as ImageSize)}
                  className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs font-semibold`}
                >
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'صورة اختيارية للتعديل (Edit Image)' : 'Optional Source Image to Edit'}
              </label>
              <div className="flex items-center gap-3">
                <label className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer flex items-center gap-2">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>{isArabic ? 'رفع صورة' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const parsed = await fileToBase64(file);
                      setEditSourceImage({
                        ...parsed,
                        preview: `data:${parsed.mimeType};base64,${parsed.base64}`,
                      });
                    }}
                  />
                </label>
                {editSourceImage && (
                  <button
                    type="button"
                    onClick={() => setEditSourceImage(null)}
                    className="text-xs text-rose-400 font-bold"
                  >
                    {isArabic ? 'إزالة' : 'Remove'}
                  </button>
                )}
              </div>
              {editSourceImage && (
                <img
                  src={editSourceImage.preview}
                  alt="Edit source"
                  className="mt-3 h-24 rounded-xl border border-slate-700 object-cover"
                />
              )}
            </div>

            {renderErrorBox(imageError)}

            <button
              type="submit"
              disabled={imageLoading || !imagePrompt.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
            >
              {imageLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
              <span>{editSourceImage ? (isArabic ? 'تعديل الصورة' : 'Edit Image') : isArabic ? 'إنشاء الصورة' : 'Generate Image'}</span>
            </button>
          </form>

          <div className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'} border rounded-2xl p-4 flex flex-col items-center justify-center min-h-[300px]`}>
            {generatedImageUrl ? (
              <div className="w-full space-y-3">
                <img src={generatedImageUrl} alt="Generated output" className="w-full rounded-xl shadow-lg max-h-96 object-contain" />
                {imageCaption && <p className="text-xs text-slate-400">{imageCaption}</p>}
                <a
                  href={generatedImageUrl}
                  download={`ilyas-ai-${Date.now()}.png`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>{isArabic ? 'تحميل الصورة' : 'Download PNG'}</span>
                </a>
              </div>
            ) : (
              <div className="text-center text-slate-400 text-xs">
                <ImageIcon className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                <p>{isArabic ? 'ستظهر الصورة المولدة أو المعدلة هنا' : 'Your generated or edited image will appear here'}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MUSIC GENERATION */}
      {activeTab === 'music' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-6`}>
          <form onSubmit={handleGenerateMusic} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">
                {isArabic ? 'تأليف الموسيقى بالذكاء الاصطناعي (Lyria 3)' : 'AI Music Studio (Lyria 3)'}
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                {isArabic ? 'مفتاح مدفوع' : 'Paid Key Model'}
              </span>
            </div>

            <div>
              <label htmlFor="music-model-select" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'وضع التأليف' : 'Track Mode'}
              </label>
              <select
                id="music-model-select"
                value={musicModel}
                onChange={(e) => setMusicModel(e.target.value as MusicModelId)}
                className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs font-semibold`}
              >
                <option value="lyria-3-clip-preview">lyria-3-clip-preview (30s Clip)</option>
                <option value="lyria-3-pro-preview">lyria-3-pro-preview (Full Track)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="music-prompt" className="block text-xs font-bold text-slate-400">
                  {isArabic ? 'وصف اللحن والآلات والمزاج' : 'Musical Prompt (Genre, Instruments, Mood)'}
                </label>
                <button
                  type="button"
                  onClick={() => setMusicPrompt('High-energy electronic music fused with Gnawa rhythms and Moroccan trap beats, instrumental backing track suitable for an action-packed gaming website, modern and engaging.')}
                  className="text-[10px] text-cyan-400 hover:underline font-bold"
                >
                  {isArabic ? '✨ تحميل إيقاعات غناوة تراب' : '✨ Load Gnawa Trap Preset'}
                </button>
              </div>
              <textarea
                id="music-prompt"
                rows={3}
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                placeholder={
                  isArabic
                    ? 'مثال: مقطوعة عود وإيقاع أندلسي حماسي لعرض مسابقات احترافي...'
                    : 'e.g. Energetic oud and ambient synth game show theme at 110 BPM...'
                }
                className={`w-full ${inputBg} border rounded-xl p-3 text-sm focus:outline-none focus:border-amber-500`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'صورة إلهام اختيارية' : 'Optional Image Inspiration'}
              </label>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4 text-amber-400" />
                <span>{isArabic ? 'رفع صورة للإلهام' : 'Upload Inspiration Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const parsed = await fileToBase64(file);
                    setMusicRefImage({ ...parsed, preview: `data:${parsed.mimeType};base64,${parsed.base64}` });
                  }}
                />
              </label>
              {musicRefImage && (
                <button
                  type="button"
                  onClick={() => setMusicRefImage(null)}
                  className="ml-3 text-xs text-rose-400 font-bold"
                >
                  {isArabic ? 'إزالة' : 'Remove'}
                </button>
              )}
            </div>

            {renderErrorBox(musicError)}

            <button
              type="submit"
              disabled={musicLoading || !musicPrompt.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
            >
              {musicLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Music className="w-4 h-4" />}
              <span>{isArabic ? 'توليد المقطع الموسيقي' : 'Generate Music'}</span>
            </button>
          </form>

          <div className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'} border rounded-2xl p-5 flex flex-col justify-center min-h-[260px]`}>
            {musicAudioUrl ? (
              <div className="space-y-4">
                <audio controls src={musicAudioUrl} className="w-full" />
                {musicLyrics && (
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {musicLyrics}
                  </div>
                )}
                <a
                  href={musicAudioUrl}
                  download={`ilyas-lyria-${Date.now()}.mp3`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>{isArabic ? 'تحميل المقطع' : 'Download Audio'}</span>
                </a>
              </div>
            ) : (
              <div className="text-center text-slate-400 text-xs">
                <Music className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                <p>{isArabic ? 'سيظهر مشغل الموسيقى والكلمات هنا' : 'Your generated audio track and lyrics will appear here'}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: VIDEO GENERATION & IMAGE ANIMATION */}
      {activeTab === 'video' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-6`}>
          <form onSubmit={handleGenerateVideo} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">
                {isArabic ? 'توليد الفيديو وتحريك الصور (Omni 1.2 Flash)' : 'Text-to-Video & Image Animator (gemini-omni-1.2-flash)'}
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                {isArabic ? 'مفتاح مدفوع' : 'Paid Key Model'}
              </span>
            </div>

            <div>
              <label htmlFor="video-prompt" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'وصف المشهد أو الحركة' : 'Video Scene or Animation Motion Prompt'}
              </label>
              <textarea
                id="video-prompt"
                rows={3}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder={
                  isArabic
                    ? 'مثال: تحليق سينمائي بطيء فوق واحة صحراوية عند الغروب...'
                    : 'e.g. Smooth cinematic drone glide over a glowing golden desert pavilion at dusk...'
                }
                className={`w-full ${inputBg} border rounded-xl p-3 text-sm focus:outline-none focus:border-amber-500`}
              />
            </div>

            <div>
              <label htmlFor="video-aspect" className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'أبعاد الفيديو' : 'Video Aspect Ratio'}
              </label>
              <select
                id="video-aspect"
                value={videoAspect}
                onChange={(e) => setVideoAspect(e.target.value as VideoAspectRatio)}
                className={`w-full ${inputBg} border rounded-xl px-3 py-2.5 text-xs font-semibold`}
              >
                <option value="16:9">16:9 (Widescreen)</option>
                <option value="9:16">9:16 (Vertical Shorts)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1.5">
                {isArabic ? 'صورة اختيارية للتحريك إلى فيديو' : 'Optional Starting Image (Animate into Video)'}
              </label>
              <div className="flex items-center gap-3">
                <label className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer flex items-center gap-2">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>{isArabic ? 'رفع صورة للتحريك' : 'Upload Starting Frame'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const parsed = await fileToBase64(file);
                      setVideoRefImage({ ...parsed, preview: `data:${parsed.mimeType};base64,${parsed.base64}` });
                    }}
                  />
                </label>
                {videoRefImage && (
                  <button
                    type="button"
                    onClick={() => setVideoRefImage(null)}
                    className="text-xs text-rose-400 font-bold"
                  >
                    {isArabic ? 'إزالة' : 'Remove'}
                  </button>
                )}
              </div>
              {videoRefImage && (
                <img
                  src={videoRefImage.preview}
                  alt="Animate frame"
                  className="mt-3 h-24 rounded-xl border border-slate-700 object-cover"
                />
              )}
            </div>

            {renderErrorBox(videoError)}

            <button
              type="submit"
              disabled={videoLoading || !videoPrompt.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
            >
              {videoLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
              <span>
                {videoRefImage
                  ? isArabic
                    ? 'تحريك الصورة إلى فيديو'
                    : 'Animate Image to Video'
                  : isArabic
                  ? 'توليد الفيديو من النص'
                  : 'Generate Video from Text'}
              </span>
            </button>
          </form>

          <div className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'} border rounded-2xl p-4 flex flex-col items-center justify-center min-h-[300px]`}>
            {videoUrl ? (
              <div className="w-full space-y-3">
                <video controls src={videoUrl} className="w-full rounded-xl max-h-96 bg-black" />
                <a
                  href={videoUrl}
                  download={`ilyas-video-${Date.now()}.mp4`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>{isArabic ? 'تحميل الفيديو' : 'Download MP4'}</span>
                </a>
              </div>
            ) : (
              <div className="text-center text-slate-400 text-xs">
                <Film className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                <p>{isArabic ? 'سيظهر الفيديو المولد أو المتحرك هنا' : 'Your generated or animated video will appear here'}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: REAL-TIME VOICE CONVERSATION (LIVE API) */}
      {activeTab === 'voice' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl space-y-5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-black">
                {isArabic ? 'محادثة صوتية فورية (Gemini 3.8 Live)' : 'Real-Time Voice Conversation (gemini-3.8-live)'}
              </h3>
              <p className="text-xs text-slate-400">
                {isArabic
                  ? 'بث صوتي ثنائي الاتجاه بزمن استجابة منخفض عبر الميكروفون'
                  : 'Low-latency bidirectional voice streaming with live transcription'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="live-voice-select" className="text-xs font-bold text-slate-400">
                {isArabic ? 'الصوت' : 'Voice'}
              </label>
              <select
                id="live-voice-select"
                disabled={liveConnected || liveConnecting}
                value={liveVoice}
                onChange={(e) => setLiveVoice(e.target.value as typeof liveVoice)}
                className={`${inputBg} border rounded-xl px-3 py-2 text-xs font-semibold`}
              >
                <option value="Zephyr">Zephyr</option>
                <option value="Puck">Puck</option>
                <option value="Charon">Charon</option>
                <option value="Kore">Kore</option>
                <option value="Fenrir">Fenrir</option>
              </select>

              {!liveConnected ? (
                <button
                  type="button"
                  onClick={startLiveSession}
                  disabled={liveConnecting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-2 transition"
                >
                  {liveConnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                  <span>{isArabic ? 'بدء المحادثة' : 'Start Voice Chat'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopLiveSession}
                  className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs flex items-center gap-2 transition"
                >
                  <MicOff className="w-4 h-4" />
                  <span>{isArabic ? 'إنهاء الجلسة' : 'End Session'}</span>
                </button>
              )}
            </div>
          </div>

          {renderErrorBox(liveError)}

          <div className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'} border rounded-2xl p-4 h-64 overflow-y-auto space-y-2.5`}>
            {liveTranscripts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-xs text-slate-400 text-center">
                <Volume2 className={`w-8 h-8 mb-2 ${liveConnected ? 'text-emerald-400' : 'text-slate-600'}`} />
                <p>
                  {liveConnected
                    ? isArabic
                      ? 'الجلسة متصلة! تحدث الآن في الميكروفون.'
                      : 'Connected! Speak into your microphone.'
                    : isArabic
                    ? 'اضغط على بدء المحادثة للتحدث مباشرة مع جيميني.'
                    : 'Press Start Voice Chat to converse in real time.'}
                </p>
              </div>
            ) : (
              liveTranscripts.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl text-xs ${
                    item.speaker === 'user'
                      ? 'bg-amber-500/15 border border-amber-500/30 text-amber-200'
                      : 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-200'
                  }`}
                >
                  <strong className="mr-1.5">{item.speaker === 'user' ? (isArabic ? 'أنت:' : 'You:') : 'Gemini:'}</strong>
                  <span>{item.text}</span>
                </div>
              ))
            )}
          </div>

          {liveConnected && (
            <form onSubmit={handleSendLiveNudge} className="flex items-center gap-2">
              <input
                type="text"
                value={liveTextNudge}
                onChange={(e) => setLiveTextNudge(e.target.value)}
                placeholder={isArabic ? 'أرسل رسالة نصية أثناء الجلسة...' : 'Send a text prompt mid-conversation...'}
                className={`flex-1 ${inputBg} border rounded-xl px-3.5 py-2.5 text-xs`}
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {isArabic ? 'إرسال' : 'Send'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 6: AUDIO TRANSCRIPTION */}
      {activeTab === 'transcribe' && (
        <div className={`${cardBg} border rounded-3xl p-5 sm:p-6 shadow-xl space-y-5`}>
          <div>
            <h3 className="text-base font-black">
              {isArabic ? 'تفريغ الصوت إلى نص (Gemini 3.5 Transcribe)' : 'Audio Transcription (gemini-3.5-transcribe)'}
            </h3>
            <p className="text-xs text-slate-400">
              {isArabic
                ? 'سجل صوتك مباشرة أو ارفع ملفاً صوتياً لتحويله إلى نص دقيق.'
                : 'Record directly from your microphone or upload an audio file for accurate transcription.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleRecordingTranscribe}
              disabled={transcribeLoading}
              className={`px-5 py-3 rounded-xl font-black text-xs flex items-center gap-2 transition ${
                isRecordingAudio
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {isRecordingAudio ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>
                {isRecordingAudio
                  ? isArabic
                    ? 'إيقاف وتفريغ التسجيل'
                    : 'Stop & Transcribe'
                  : isArabic
                  ? 'تسجيل من الميكروفون'
                  : 'Record Microphone'}
              </span>
            </button>

            <label className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer flex items-center gap-2">
              <Upload className="w-4 h-4 text-cyan-400" />
              <span>{isArabic ? 'رفع ملف صوتي' : 'Upload Audio File'}</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const parsed = await fileToBase64(file);
                  runTranscription(parsed.base64, parsed.mimeType);
                }}
              />
            </label>

            {transcribeLoading && (
              <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isArabic ? 'جاري تفريغ الصوت...' : 'Transcribing audio...'}</span>
              </div>
            )}
          </div>

          {renderErrorBox(transcribeError)}

          <div className={`${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'} border rounded-2xl p-4 min-h-[160px] relative`}>
            {transcribeResult ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(transcribeResult);
                    setCopiedTranscript(true);
                    setTimeout(() => setCopiedTranscript(false), 1800);
                  }}
                  className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  {copiedTranscript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTranscript ? (isArabic ? 'تم النسخ' : 'Copied') : isArabic ? 'نسخ' : 'Copy'}</span>
                </button>
                <p className="text-sm leading-relaxed whitespace-pre-wrap pr-20">{transcribeResult}</p>
              </>
            ) : (
              <div className="h-32 flex items-center justify-center text-xs text-slate-400">
                {isArabic ? 'سيظهر النص المفرغ هنا' : 'Your transcribed text will appear here'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
