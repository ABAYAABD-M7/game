import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FriendRequestRecord,
  OnlineGameType,
  OnlinePlayroomState,
  PlayerSummary,
  SocialChatMessage,
  derivePlayerId,
  deriveSafeUidFromName,
  detectClientDeviceInfo,
  isVipPlayer,
} from '../utils/socialAndMultiplayer';
import { User as FirebaseUser } from 'firebase/auth';
import { syncCloudDirectMessage } from '../lib/firestoreSync';
import { safeFetchJson } from '../utils/safeFetch';

export interface RemoteAudioPeer {
  playerId: string;
  stream: MediaStream;
}

export interface IncomingRoomInvite {
  fromPlayer: PlayerSummary;
  roomCode: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export function useSocialMultiplayer(params: {
  currentUser: string | null;
  firebaseUser: FirebaseUser | null;
  profileLevel: number;
  vipExpiresAt?: number;
  avatarPhotoId?: string | null;
}) {
  const { currentUser, firebaseUser, profileLevel, vipExpiresAt = 0, avatarPhotoId } = params;

  const myIdentity = useMemo(() => {
    const cleanName = currentUser?.trim() || 'Guest';
    const uid =
      firebaseUser?.uid ||
      (currentUser ? deriveSafeUidFromName(cleanName) : 'user_guest_local');
    const playerId = derivePlayerId(uid);
    const device = detectClientDeviceInfo();
    return {
      uid,
      playerId,
      displayName: cleanName,
      level: Math.max(1, Math.min(100, Math.floor(profileLevel || 1))),
      isVip: isVipPlayer(profileLevel || 1, vipExpiresAt),
      avatarPhotoId: avatarPhotoId || undefined,
      deviceType: device.deviceType,
      deviceLabel: device.deviceLabel,
    };
  }, [currentUser, firebaseUser?.uid, profileLevel, vipExpiresAt, avatarPhotoId]);

  const wsRef = useRef<WebSocket | null>(null);
  const myIdentityRef = useRef(myIdentity);
  myIdentityRef.current = myIdentity;

  const [wsConnected, setWsConnected] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  // General Chat, Friends & DMs
  const [generalMessages, setGeneralMessages] = useState<SocialChatMessage[]>([]);
  const [friends, setFriends] = useState<PlayerSummary[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestRecord[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestRecord[]>([]);
  const [dmThreads, setDmThreads] = useState<Record<string, SocialChatMessage[]>>({});
  const [activeDmFriendId, setActiveDmFriendId] = useState<string | null>(null);

  // Online Playrooms
  const [publicRooms, setPublicRooms] = useState<OnlinePlayroomState[]>([]);
  const [activeRoom, setActiveRoom] = useState<OnlinePlayroomState | null>(null);
  const activeRoomRef = useRef<OnlinePlayroomState | null>(null);
  activeRoomRef.current = activeRoom;
  const [incomingRoomInvite, setIncomingRoomInvite] = useState<IncomingRoomInvite | null>(null);

  // WebRTC Microphone & Remote Audio State
  const [micEnabled, setMicEnabled] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [remoteAudioPeers, setRemoteAudioPeers] = useState<RemoteAudioPeer[]>([]);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const pendingRoomJoinRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')
      : null
  );

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const closePeerConnection = useCallback((peerPlayerId: string) => {
    const pc = peerConnectionsRef.current.get(peerPlayerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      peerConnectionsRef.current.delete(peerPlayerId);
    }
    setRemoteAudioPeers((prev) => prev.filter((p) => p.playerId !== peerPlayerId));
  }, []);

  const closeAllPeers = useCallback(() => {
    for (const pid of Array.from(peerConnectionsRef.current.keys())) {
      closePeerConnection(pid);
    }
  }, [closePeerConnection]);

  const stopMicrophone = useCallback(() => {
    if (meterTimerRef.current) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setMicEnabled(false);
    setMicMuted(false);
    setMicLevel(0);
    closeAllPeers();
    if (activeRoomRef.current) {
      sendWs({
        type: 'room:voice_state',
        roomCode: activeRoomRef.current.roomCode,
        micMuted: true,
        speaking: false,
      });
    }
  }, [closeAllPeers, sendWs]);

  const createOrGetPeerConnection = useCallback(
    (peerPlayerId: string, roomCode: string) => {
      const existing = peerConnectionsRef.current.get(peerPlayerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnectionsRef.current.set(peerPlayerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          sendWs({
            type: 'rtc:signal',
            roomCode,
            targetPlayerId: peerPlayerId,
            signalType: 'ice',
            data: evt.candidate,
          });
        }
      };

      pc.ontrack = (evt) => {
        const stream = evt.streams?.[0];
        if (!stream) return;
        setRemoteAudioPeers((prev) => {
          const rest = prev.filter((p) => p.playerId !== peerPlayerId);
          return [...rest, { playerId: peerPlayerId, stream }];
        });
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
          closePeerConnection(peerPlayerId);
        }
      };

      return pc;
    },
    [closePeerConnection, sendWs]
  );

  // Sync WebRTC peers whenever activeRoom participants or micEnabled change
  useEffect(() => {
    const room = activeRoom;
    if (!room) {
      closeAllPeers();
      return;
    }

    const otherMembers = room.participants.filter((p) => p.playerId !== myIdentity.playerId);
    const activeIds = new Set(otherMembers.map((m) => m.playerId));

    // Close departed peers
    for (const pid of Array.from(peerConnectionsRef.current.keys())) {
      if (!activeIds.has(pid)) closePeerConnection(pid);
    }

    // Negotiate audio with peers when mic stream is active
    if (localStreamRef.current && micEnabled) {
      for (const peer of otherMembers) {
        if (!peerConnectionsRef.current.has(peer.playerId)) {
          const pc = createOrGetPeerConnection(peer.playerId, room.roomCode);
          if (myIdentity.playerId < peer.playerId) {
            pc.createOffer()
              .then((offer) => pc.setLocalDescription(offer).then(() => offer))
              .then((offer) => {
                sendWs({
                  type: 'rtc:signal',
                  roomCode: room.roomCode,
                  targetPlayerId: peer.playerId,
                  signalType: 'offer',
                  data: offer,
                });
              })
              .catch(() => {});
          }
        }
      }
    }
  }, [activeRoom, micEnabled, myIdentity.playerId, closeAllPeers, closePeerConnection, createOrGetPeerConnection, sendWs]);

  // Connect & maintain /ws/social WebSocket
  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/social`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setWsConnected(true);
        setSocialError(null);
        const id = myIdentityRef.current;
        ws.send(
          JSON.stringify({
            type: 'social:register',
            playerId: id.playerId,
            uid: id.uid,
            displayName: id.displayName,
            level: id.level,
            avatarPhotoId: id.avatarPhotoId,
            deviceType: id.deviceType,
            deviceLabel: id.deviceLabel,
          })
        );
      };

      ws.onmessage = async (event) => {
        try {
          const data = JSON.parse(event.data as string);
          switch (data.type) {
            case 'social:welcome': {
              if (Array.isArray(data.generalChat)) setGeneralMessages(data.generalChat);
              if (Array.isArray(data.publicRooms)) setPublicRooms(data.publicRooms);
              if (data.friendsState) {
                setFriends(data.friendsState.friends || []);
                setIncomingRequests(data.friendsState.incomingRequests || []);
                setOutgoingRequests(data.friendsState.outgoingRequests || []);
              }
              if (pendingRoomJoinRef.current) {
                const code = pendingRoomJoinRef.current;
                pendingRoomJoinRef.current = null;
                ws.send(JSON.stringify({ type: 'room:join', roomCode: code }));
              }
              break;
            }
            case 'social:error': {
              setSocialError(String(data.error || 'Action failed'));
              break;
            }
            case 'social:notice': {
              setSocialNotice(String(data.message || ''));
              break;
            }
            case 'chat:general:new': {
              const msg = data.message as SocialChatMessage;
              if (msg) {
                setGeneralMessages((prev) =>
                  prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-99), msg]
                );
              }
              break;
            }
            case 'friends:state': {
              setFriends(data.friends || []);
              setIncomingRequests(data.incomingRequests || []);
              setOutgoingRequests(data.outgoingRequests || []);
              break;
            }
            case 'dm:history': {
              const fid = String(data.friendPlayerId || '');
              if (fid) {
                setDmThreads((prev) => ({ ...prev, [fid]: data.messages || [] }));
              }
              break;
            }
            case 'dm:new': {
              const peerId = String(data.peerPlayerId || '');
              const msg = data.message as SocialChatMessage;
              if (peerId && msg) {
                setDmThreads((prev) => {
                  const list = prev[peerId] || [];
                  if (list.some((m) => m.id === msg.id)) return prev;
                  return { ...prev, [peerId]: [...list.slice(-99), msg] };
                });
              }
              break;
            }
            case 'rooms:public_list': {
              if (Array.isArray(data.rooms)) setPublicRooms(data.rooms);
              break;
            }
            case 'room:state': {
              if (data.room) {
                setActiveRoom(data.room as OnlinePlayroomState);
              }
              break;
            }
            case 'room:chat:new': {
              const msg = data.message as SocialChatMessage;
              if (msg) {
                setActiveRoom((prev) => {
                  if (!prev || prev.roomCode !== data.roomCode) return prev;
                  if (prev.messages.some((m) => m.id === msg.id)) return prev;
                  return { ...prev, messages: [...prev.messages.slice(-99), msg] };
                });
              }
              break;
            }
            case 'room:left': {
              setActiveRoom(null);
              break;
            }
            case 'room:invite': {
              if (data.fromPlayer && data.roomCode) {
                setIncomingRoomInvite({
                  fromPlayer: data.fromPlayer,
                  roomCode: data.roomCode,
                });
              }
              break;
            }
            case 'rtc:signal': {
              const fromPid = String(data.fromPlayerId || '');
              const roomCode = String(data.roomCode || '');
              if (!fromPid || !roomCode) break;
              const pc = createOrGetPeerConnection(fromPid, roomCode);
              if (data.signalType === 'offer' && data.data) {
                await pc.setRemoteDescription(new RTCSessionDescription(data.data));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendWs({
                  type: 'rtc:signal',
                  roomCode,
                  targetPlayerId: fromPid,
                  signalType: 'answer',
                  data: answer,
                });
              } else if (data.signalType === 'answer' && data.data) {
                await pc.setRemoteDescription(new RTCSessionDescription(data.data));
              } else if (data.signalType === 'ice' && data.data) {
                await pc.addIceCandidate(new RTCIceCandidate(data.data));
              }
              break;
            }
          }
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    };
  }, [currentUser, createOrGetPeerConnection, sendWs]);

  // Re-register whenever player level (VIP at Lv 100!), display name, or avatar updates
  useEffect(() => {
    if (!wsConnected) return;
    sendWs({
      type: 'social:register',
      playerId: myIdentity.playerId,
      uid: myIdentity.uid,
      displayName: myIdentity.displayName,
      level: myIdentity.level,
      avatarPhotoId: myIdentity.avatarPhotoId,
      deviceType: myIdentity.deviceType,
      deviceLabel: myIdentity.deviceLabel,
    });
  }, [wsConnected, myIdentity, sendWs]);

  // REST Presence heartbeat so real logged-in players (Mobile & PC) stay visible in Owner Dashboard
  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;
    const sendPresence = () => {
      safeFetchJson('/api/social/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: myIdentity.playerId,
          uid: myIdentity.uid,
          displayName: myIdentity.displayName,
          level: myIdentity.level,
          avatarPhotoId: myIdentity.avatarPhotoId,
          deviceType: myIdentity.deviceType,
          deviceLabel: myIdentity.deviceLabel,
        }),
      }).catch(() => {});
    };
    sendPresence();
    const timer = window.setInterval(sendPresence, 25_000);
    return () => window.clearInterval(timer);
  }, [currentUser, myIdentity]);

  const sendGeneralMessage = useCallback(
    (text: string) => {
      setSocialError(null);
      sendWs({ type: 'chat:general:send', text });
    },
    [sendWs]
  );

  const sendFriendRequestById = useCallback(
    (targetPlayerId: string) => {
      setSocialError(null);
      setSocialNotice(null);
      sendWs({ type: 'friend:request', targetPlayerId });
    },
    [sendWs]
  );

  const respondFriendRequest = useCallback(
    (requestId: string, action: 'accepted' | 'declined') => {
      setSocialError(null);
      sendWs({ type: 'friend:respond', requestId, action });
    },
    [sendWs]
  );

  const openDmWithFriend = useCallback(
    (friendPlayerId: string) => {
      setActiveDmFriendId(friendPlayerId);
      sendWs({ type: 'dm:history', friendPlayerId });
    },
    [sendWs]
  );

  const sendDirectMessage = useCallback(
    (friendPlayerId: string, text: string) => {
      setSocialError(null);
      sendWs({ type: 'dm:send', friendPlayerId, text });
      const friendObj = friends.find((f) => f.playerId === friendPlayerId);
      if (firebaseUser && friendObj) {
        syncCloudDirectMessage(firebaseUser, {
          friendUid: friendObj.uid,
          friendPlayerId: friendObj.playerId,
          senderPlayerId: myIdentity.playerId,
          senderName: myIdentity.displayName,
          text,
        }).catch(() => {});
      }
    },
    [sendWs, friends, firebaseUser, myIdentity.playerId, myIdentity.displayName]
  );

  const createOnlineRoom = useCallback(
    (options: { gameType: OnlineGameType; isPrivate: boolean; roomCode?: string }) => {
      setSocialError(null);
      sendWs({ type: 'room:create', ...options });
    },
    [sendWs]
  );

  const joinOnlineRoom = useCallback(
    (roomCode: string) => {
      setSocialError(null);
      sendWs({ type: 'room:join', roomCode });
    },
    [sendWs]
  );

  const leaveOnlineRoom = useCallback(() => {
    stopMicrophone();
    if (activeRoomRef.current) {
      sendWs({ type: 'room:leave', roomCode: activeRoomRef.current.roomCode });
    }
    setActiveRoom(null);
  }, [sendWs, stopMicrophone]);

  const sendRoomChat = useCallback(
    (text: string) => {
      if (!activeRoomRef.current) return;
      sendWs({
        type: 'room:chat:send',
        roomCode: activeRoomRef.current.roomCode,
        text,
      });
    },
    [sendWs]
  );

  const submitRoomMove = useCallback(
    (move: {
      kind: 'xo_move' | 'trivia_answer' | 'word_guess';
      cellIndex?: number;
      optionIndex?: number;
      guess?: string;
    }) => {
      if (!activeRoomRef.current) return;
      setSocialError(null);
      sendWs({
        type: 'room:move',
        roomCode: activeRoomRef.current.roomCode,
        ...move,
      });
    },
    [sendWs]
  );

  const resetRoomMatch = useCallback(
    (nextGameType?: OnlineGameType) => {
      if (!activeRoomRef.current) return;
      sendWs({
        type: 'room:reset',
        roomCode: activeRoomRef.current.roomCode,
        gameType: nextGameType,
      });
    },
    [sendWs]
  );

  const inviteFriendToRoom = useCallback(
    (friendPlayerId: string) => {
      if (!activeRoomRef.current) return;
      sendWs({
        type: 'room:invite_friend',
        friendPlayerId,
        roomCode: activeRoomRef.current.roomCode,
      });
    },
    [sendWs]
  );

  const toggleMicrophone = useCallback(async () => {
    if (micEnabled) {
      stopMicrophone();
      return;
    }

    setMicError(null);
    if (!navigator?.mediaDevices?.getUserMedia) {
      setMicError('Microphone API is unavailable in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setMicEnabled(true);
      setMicMuted(false);

      // Attach audio track to any existing peers & renegotiate
      if (activeRoomRef.current) {
        const room = activeRoomRef.current;
        for (const peer of room.participants) {
          if (peer.playerId === myIdentity.playerId) continue;
          const pc = createOrGetPeerConnection(peer.playerId, room.roomCode);
          for (const track of stream.getAudioTracks()) {
            const already = pc.getSenders().some((s) => s.track?.id === track.id);
            if (!already) pc.addTrack(track, stream);
          }
          if (myIdentity.playerId < peer.playerId) {
            pc.createOffer()
              .then((offer) => pc.setLocalDescription(offer).then(() => offer))
              .then((offer) => {
                sendWs({
                  type: 'rtc:signal',
                  roomCode: room.roomCode,
                  targetPlayerId: peer.playerId,
                  signalType: 'offer',
                  data: offer,
                });
              })
              .catch(() => {});
          }
        }
        sendWs({
          type: 'room:voice_state',
          roomCode: room.roomCode,
          micMuted: false,
          speaking: false,
        });
      }

      // Start Web Audio level meter
      const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor) {
        const ctx = new AudioContextCtor();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let prevSpeaking = false;

        meterTimerRef.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          const pct = Math.min(100, Math.round(rms * 320));
          setMicLevel(pct);
          const nowSpeaking = pct > 12 && !micMuted;
          if (nowSpeaking !== prevSpeaking && activeRoomRef.current) {
            prevSpeaking = nowSpeaking;
            sendWs({
              type: 'room:voice_state',
              roomCode: activeRoomRef.current.roomCode,
              speaking: nowSpeaking,
            });
          }
        }, 180);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone permission denied or no mic connected.';
      setMicError(msg);
      setMicEnabled(false);
    }
  }, [micEnabled, micMuted, myIdentity.playerId, stopMicrophone, createOrGetPeerConnection, sendWs]);

  const toggleMicMute = useCallback(() => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getAudioTracks()) {
        t.enabled = !nextMuted;
      }
    }
    if (activeRoomRef.current) {
      sendWs({
        type: 'room:voice_state',
        roomCode: activeRoomRef.current.roomCode,
        micMuted: nextMuted,
        speaking: false,
      });
    }
  }, [micMuted, sendWs]);

  return {
    myIdentity,
    wsConnected,
    socialError,
    socialNotice,
    clearSocialAlerts: () => {
      setSocialError(null);
      setSocialNotice(null);
    },
    generalMessages,
    sendGeneralMessage,
    friends,
    incomingRequests,
    outgoingRequests,
    sendFriendRequestById,
    respondFriendRequest,
    dmThreads,
    activeDmFriendId,
    setActiveDmFriendId,
    openDmWithFriend,
    sendDirectMessage,
    publicRooms,
    activeRoom,
    createOnlineRoom,
    joinOnlineRoom,
    leaveOnlineRoom,
    sendRoomChat,
    submitRoomMove,
    resetRoomMatch,
    inviteFriendToRoom,
    incomingRoomInvite,
    dismissRoomInvite: () => setIncomingRoomInvite(null),
    micEnabled,
    micMuted,
    micLevel,
    micError,
    remoteAudioPeers,
    toggleMicrophone,
    toggleMicMute,
  };
}
