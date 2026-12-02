import {
  DeviceType,
  FriendRequestRecord,
  ONLINE_TRIVIA_QUESTIONS,
  ONLINE_WORD_PROMPTS,
  OnlineGameType,
  OnlinePlayroomState,
  PlayerSummary,
  SocialChatMessage,
  checkTicTacToeWinner,
  derivePlayerId,
  generateRoomCode,
  isSafePlayerId,
  isVipPlayer,
  makeDmThreadId,
  normalizePlayerId,
  normalizeRoomCode,
  validateChatMessageText,
} from '../utils/socialAndMultiplayer.ts';

export interface RegisterPlayerInput {
  playerId?: string;
  uid: string;
  displayName: string;
  level: number;
  avatarPhotoId?: string;
  deviceType?: DeviceType;
  deviceLabel?: string;
  online?: boolean;
  lastSeenAt?: string;
}

export interface RoomMoveInput {
  kind: 'xo_move' | 'trivia_answer' | 'word_guess';
  cellIndex?: number;
  optionIndex?: number;
  guess?: string;
}

export class SocialMultiplayerHub {
  private players = new Map<string, PlayerSummary>();
  private generalChat: SocialChatMessage[] = [];
  private friendRequests = new Map<string, FriendRequestRecord>();
  private friendships = new Map<string, Set<string>>();
  private dmThreads = new Map<string, SocialChatMessage[]>();
  private rooms = new Map<string, OnlinePlayroomState>();

  // Moderation state
  private bannedPlayerIds = new Set<string>();
  private mutedPlayerIds = new Set<string>();
  private timeouts = new Map<string, number>();
  private playerCurrency = new Map<string, number>();

  registerPlayer(input: RegisterPlayerInput): PlayerSummary {
    const cleanName = input.displayName.trim().slice(0, 80) || 'Player';
    const cleanUid = input.uid.trim().slice(0, 128) || cleanName;
    const rawId = input.playerId ? normalizePlayerId(input.playerId) : derivePlayerId(cleanUid);
    const playerId = isSafePlayerId(rawId) ? rawId : derivePlayerId(cleanUid);
    const existing = this.players.get(playerId);
    const clampedLevel = Math.max(
      existing?.level ?? 1,
      Math.max(1, Math.min(100, Math.floor(Number(input.level) || 1)))
    );
    const isOwner =
      cleanUid.toLowerCase().includes('aza12ghmi80') ||
      cleanUid.toLowerCase().includes('aza12ghmi8') ||
      cleanName.toLowerCase().includes('aza12ghmi8');
    const resolvedOnline = typeof input.online === 'boolean' ? input.online : true;
    const resolvedDeviceType = input.deviceType ?? existing?.deviceType;
    const resolvedDeviceLabel = input.deviceLabel ?? existing?.deviceLabel;
    const summary: PlayerSummary = {
      playerId,
      uid: cleanUid,
      displayName: cleanName,
      level: isOwner ? 100 : clampedLevel,
      isVip: isOwner ? true : isVipPlayer(clampedLevel),
      avatarPhotoId: input.avatarPhotoId || existing?.avatarPhotoId || undefined,
      online: resolvedOnline,
      deviceType: resolvedDeviceType,
      deviceLabel: resolvedDeviceLabel,
      lastSeenAt: input.lastSeenAt || new Date().toISOString(),
      isBanned: this.bannedPlayerIds.has(playerId),
      isMuted: this.mutedPlayerIds.has(playerId),
      currency: this.playerCurrency.get(playerId) ?? (isOwner ? 999999999 : 5000),
      isOwner,
    };
    this.players.set(playerId, summary);

    // Keep participant metadata synced inside active rooms
    for (const room of this.rooms.values()) {
      const p = room.participants.find((item) => item.playerId === playerId);
      if (p) {
        p.displayName = summary.displayName;
        p.level = summary.level;
        p.isVip = summary.isVip;
        p.avatarPhotoId = summary.avatarPhotoId;
        p.online = resolvedOnline;
        p.deviceType = summary.deviceType;
        p.deviceLabel = summary.deviceLabel;
      }
    }
    return summary;
  }

  setPlayerOnline(playerId: string, online: boolean): void {
    const normalized = normalizePlayerId(playerId);
    const existing = this.players.get(normalized);
    if (existing) {
      existing.online = online;
      existing.lastSeenAt = new Date().toISOString();
    }
    for (const room of this.rooms.values()) {
      const p = room.participants.find((item) => item.playerId === normalized);
      if (p) p.online = online;
    }
  }

  lookupPlayerById(rawId: string): PlayerSummary | null {
    const normalized = normalizePlayerId(rawId);
    if (!normalized) return null;
    const found = this.players.get(normalized);
    if (!found) return null;
    const tout = this.isTimedOut(normalized);
    return {
      ...found,
      isBanned: this.bannedPlayerIds.has(normalized),
      isMuted: this.mutedPlayerIds.has(normalized),
      timeoutUntil: tout.timedOut ? this.timeouts.get(normalized) : undefined,
      currency: this.playerCurrency.get(normalized) ?? (found.isOwner ? 999999999 : 5000),
    };
  }

  getOnlinePlayers(): PlayerSummary[] {
    return Array.from(this.players.values()).map((p) => {
      const tout = this.isTimedOut(p.playerId);
      return {
        ...p,
        isBanned: this.bannedPlayerIds.has(p.playerId),
        isMuted: this.mutedPlayerIds.has(p.playerId),
        timeoutUntil: tout.timedOut ? this.timeouts.get(p.playerId) : undefined,
        currency: this.playerCurrency.get(p.playerId) ?? (p.isOwner ? 999999999 : 5000),
      };
    });
  }

  banPlayer(rawId: string, ban: boolean): { ok: boolean; player?: PlayerSummary } {
    const pid = normalizePlayerId(rawId);
    if (ban) this.bannedPlayerIds.add(pid);
    else this.bannedPlayerIds.delete(pid);
    const stored = this.players.get(pid);
    if (stored) stored.isBanned = ban;
    const p = this.lookupPlayerById(pid);
    return { ok: true, player: p || undefined };
  }

  mutePlayer(rawId: string, mute: boolean): { ok: boolean; player?: PlayerSummary } {
    const pid = normalizePlayerId(rawId);
    if (mute) this.mutedPlayerIds.add(pid);
    else this.mutedPlayerIds.delete(pid);
    const stored = this.players.get(pid);
    if (stored) stored.isMuted = mute;
    const p = this.lookupPlayerById(pid);
    return { ok: true, player: p || undefined };
  }

  timeoutPlayer(rawId: string, minutes: number): { ok: boolean; timeoutUntil: number; player?: PlayerSummary } {
    const pid = normalizePlayerId(rawId);
    const timeoutUntil = Date.now() + Math.max(1, minutes) * 60 * 1000;
    this.timeouts.set(pid, timeoutUntil);
    const stored = this.players.get(pid);
    if (stored) stored.timeoutUntil = timeoutUntil;
    const p = this.lookupPlayerById(pid);
    return { ok: true, timeoutUntil, player: p || undefined };
  }

  grantPlayerCurrency(rawId: string, amount: number): { ok: boolean; newBalance: number; player?: PlayerSummary } {
    const pid = normalizePlayerId(rawId);
    const prev = this.playerCurrency.get(pid) || 5000;
    const next = Math.max(0, prev + amount);
    this.playerCurrency.set(pid, next);
    const p = this.lookupPlayerById(pid);
    return { ok: true, newBalance: next, player: p || undefined };
  }

  grantPlayerLevel(rawId: string, level: number): { ok: boolean; newLevel: number; player?: PlayerSummary } {
    const pid = normalizePlayerId(rawId);
    const clamped = Math.max(1, Math.min(100, Math.floor(level)));
    const stored = this.players.get(pid);
    if (stored) {
      stored.level = clamped;
      stored.isVip = isVipPlayer(clamped);
    }
    const p = this.lookupPlayerById(pid);
    return { ok: true, newLevel: clamped, player: p || undefined };
  }

  isBanned(rawId: string): boolean {
    return this.bannedPlayerIds.has(normalizePlayerId(rawId));
  }

  isMuted(rawId: string): boolean {
    return this.mutedPlayerIds.has(normalizePlayerId(rawId));
  }

  isTimedOut(rawId: string): { timedOut: boolean; remainingSec: number } {
    const pid = normalizePlayerId(rawId);
    const until = this.timeouts.get(pid);
    if (!until) return { timedOut: false, remainingSec: 0 };
    const diff = until - Date.now();
    if (diff <= 0) {
      this.timeouts.delete(pid);
      return { timedOut: false, remainingSec: 0 };
    }
    return { timedOut: true, remainingSec: Math.ceil(diff / 1000) };
  }

  getGeneralChatHistory(limitCount = 60): SocialChatMessage[] {
    return this.generalChat.slice(-limitCount);
  }

  postGeneralChat(
    playerId: string,
    text: string
  ): { ok: true; message: SocialChatMessage } | { ok: false; error: string } {
    const sender = this.lookupPlayerById(playerId);
    if (!sender) {
      return { ok: false, error: 'Player profile is not registered yet.' };
    }
    if (this.isBanned(sender.playerId)) {
      return { ok: false, error: 'Your account has been banned from chat by the game owner.' };
    }
    if (this.isMuted(sender.playerId)) {
      return { ok: false, error: 'You are currently muted by the game owner.' };
    }
    const timeoutCheck = this.isTimedOut(sender.playerId);
    if (timeoutCheck.timedOut) {
      return { ok: false, error: `You are in timeout for ${timeoutCheck.remainingSec}s.` };
    }
    const validation = validateChatMessageText(text);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }
    const msg: SocialChatMessage = {
      id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderPlayerId: sender.playerId,
      senderUid: sender.uid,
      senderName: sender.displayName,
      senderLevel: sender.level,
      isVip: isVipPlayer(sender.level),
      text: validation.cleaned,
      createdAt: new Date().toISOString(),
      scope: 'general',
    };
    this.generalChat.push(msg);
    if (this.generalChat.length > 120) {
      this.generalChat.splice(0, this.generalChat.length - 120);
    }
    return { ok: true, message: msg };
  }

  sendFriendRequest(
    fromPlayerId: string,
    toPlayerIdRaw: string
  ): { ok: true; request: FriendRequestRecord; autoAccepted?: boolean } | { ok: false; error: string } {
    const fromPlayer = this.lookupPlayerById(fromPlayerId);
    if (!fromPlayer) {
      return { ok: false, error: 'Your player profile is not registered.' };
    }
    const toId = normalizePlayerId(toPlayerIdRaw);
    if (!isSafePlayerId(toId)) {
      return { ok: false, error: 'Invalid Player ID format (example: ILY-XXXXXX).' };
    }
    if (toId === fromPlayer.playerId) {
      return { ok: false, error: 'You cannot add yourself as a friend.' };
    }
    const targetPlayer = this.lookupPlayerById(toId);
    if (!targetPlayer) {
      return { ok: false, error: `No player found with ID ${toId}. Ask them to open the portal first.` };
    }

    const existingFriends = this.friendships.get(fromPlayer.playerId);
    if (existingFriends?.has(toId)) {
      return { ok: false, error: `${targetPlayer.displayName} is already in your Friends list.` };
    }

    // If reverse pending request already exists, auto-accept!
    for (const req of this.friendRequests.values()) {
      if (req.status === 'pending' && req.fromPlayerId === toId && req.toPlayerId === fromPlayer.playerId) {
        this.acceptFriendship(req);
        return { ok: true, request: req, autoAccepted: true };
      }
      if (req.status === 'pending' && req.fromPlayerId === fromPlayer.playerId && req.toPlayerId === toId) {
        return { ok: false, error: 'Friend request already sent and pending.' };
      }
    }

    const now = new Date().toISOString();
    const record: FriendRequestRecord = {
      id: `fr_${fromPlayer.playerId}_${toId}_${Date.now()}`,
      fromPlayerId: fromPlayer.playerId,
      fromUid: fromPlayer.uid,
      fromName: fromPlayer.displayName,
      fromLevel: fromPlayer.level,
      fromIsVip: fromPlayer.isVip,
      toPlayerId: targetPlayer.playerId,
      toUid: targetPlayer.uid,
      toName: targetPlayer.displayName,
      toLevel: targetPlayer.level,
      toIsVip: targetPlayer.isVip,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    this.friendRequests.set(record.id, record);
    return { ok: true, request: record };
  }

  private acceptFriendship(req: FriendRequestRecord): void {
    req.status = 'accepted';
    req.updatedAt = new Date().toISOString();
    if (!this.friendships.has(req.fromPlayerId)) {
      this.friendships.set(req.fromPlayerId, new Set());
    }
    if (!this.friendships.has(req.toPlayerId)) {
      this.friendships.set(req.toPlayerId, new Set());
    }
    this.friendships.get(req.fromPlayerId)!.add(req.toPlayerId);
    this.friendships.get(req.toPlayerId)!.add(req.fromPlayerId);
  }

  respondFriendRequest(
    actorPlayerId: string,
    requestId: string,
    action: 'accepted' | 'declined'
  ): { ok: true; request: FriendRequestRecord } | { ok: false; error: string } {
    const actor = normalizePlayerId(actorPlayerId);
    const req = this.friendRequests.get(requestId);
    if (!req) {
      return { ok: false, error: 'Friend request not found.' };
    }
    if (req.status !== 'pending') {
      return { ok: false, error: 'Friend request already resolved.' };
    }
    if (action === 'accepted' && req.toPlayerId !== actor) {
      return { ok: false, error: 'Only the recipient can accept this request.' };
    }
    if (action === 'declined' && req.toPlayerId !== actor && req.fromPlayerId !== actor) {
      return { ok: false, error: 'Not authorized to decline this request.' };
    }

    if (action === 'accepted') {
      this.acceptFriendship(req);
    } else {
      req.status = 'declined';
      req.updatedAt = new Date().toISOString();
    }
    return { ok: true, request: req };
  }

  getFriendsStateForPlayer(rawPlayerId: string): {
    friends: PlayerSummary[];
    incomingRequests: FriendRequestRecord[];
    outgoingRequests: FriendRequestRecord[];
  } {
    const pid = normalizePlayerId(rawPlayerId);
    const friendIds = Array.from(this.friendships.get(pid) ?? []);
    const friends = friendIds
      .map((id) => this.players.get(id))
      .filter((p): p is PlayerSummary => Boolean(p));

    const incomingRequests: FriendRequestRecord[] = [];
    const outgoingRequests: FriendRequestRecord[] = [];
    for (const req of this.friendRequests.values()) {
      if (req.status !== 'pending') continue;
      if (req.toPlayerId === pid) incomingRequests.push(req);
      else if (req.fromPlayerId === pid) outgoingRequests.push(req);
    }
    return { friends, incomingRequests, outgoingRequests };
  }

  areFriends(playerA: string, playerB: string): boolean {
    const a = normalizePlayerId(playerA);
    const b = normalizePlayerId(playerB);
    return Boolean(this.friendships.get(a)?.has(b));
  }

  sendDirectMessage(
    fromPlayerId: string,
    toPlayerIdRaw: string,
    text: string
  ): { ok: true; threadId: string; message: SocialChatMessage } | { ok: false; error: string } {
    const fromPlayer = this.lookupPlayerById(fromPlayerId);
    const toPlayer = this.lookupPlayerById(toPlayerIdRaw);
    if (!fromPlayer || !toPlayer) {
      return { ok: false, error: 'Both sender and friend must be registered.' };
    }
    if (!this.areFriends(fromPlayer.playerId, toPlayer.playerId)) {
      return { ok: false, error: 'You must be friends before sending private DMs.' };
    }
    const validation = validateChatMessageText(text);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }
    const threadId = makeDmThreadId(fromPlayer.playerId, toPlayer.playerId);
    const msg: SocialChatMessage = {
      id: `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderPlayerId: fromPlayer.playerId,
      senderUid: fromPlayer.uid,
      senderName: fromPlayer.displayName,
      senderLevel: fromPlayer.level,
      isVip: isVipPlayer(fromPlayer.level),
      text: validation.cleaned,
      createdAt: new Date().toISOString(),
      scope: 'dm',
      threadId,
    };
    const existing = this.dmThreads.get(threadId) ?? [];
    existing.push(msg);
    if (existing.length > 100) existing.splice(0, existing.length - 100);
    this.dmThreads.set(threadId, existing);
    return { ok: true, threadId, message: msg };
  }

  getDirectMessages(playerIdA: string, playerIdB: string): SocialChatMessage[] {
    if (!this.areFriends(playerIdA, playerIdB)) return [];
    const threadId = makeDmThreadId(playerIdA, playerIdB);
    return [...(this.dmThreads.get(threadId) ?? [])];
  }

  createRoom(
    hostPlayerId: string,
    options: { gameType?: OnlineGameType; isPrivate?: boolean; roomCode?: string }
  ): { ok: true; room: OnlinePlayroomState } | { ok: false; error: string } {
    const host = this.lookupPlayerById(hostPlayerId);
    if (!host) {
      return { ok: false, error: 'Register your player profile before creating a room.' };
    }

    let code = options.roomCode ? normalizeRoomCode(options.roomCode) : generateRoomCode();
    if (code.length < 4) code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }

    const gameType: OnlineGameType =
      options.gameType && ['xo', 'trivia', 'word'].includes(options.gameType)
        ? options.gameType
        : 'xo';

    const room: OnlinePlayroomState = {
      roomCode: code,
      hostPlayerId: host.playerId,
      hostUid: host.uid,
      gameType,
      isPrivate: Boolean(options.isPrivate),
      status: 'waiting',
      participants: [
        {
          ...host,
          seat: 0,
          score: 0,
          micMuted: true,
          speaking: false,
        },
      ],
      board: Array(9).fill(null),
      currentTurnSeat: 0,
      winnerSeat: null,
      winningLine: null,
      roundIndex: 0,
      maxRounds: gameType === 'xo' ? 1 : 5,
      activeTrivia: gameType === 'trivia' ? ONLINE_TRIVIA_QUESTIONS[0] : null,
      roundAnsweredPlayerIds: [],
      activeWord: gameType === 'word' ? ONLINE_WORD_PROMPTS[0] : null,
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    this.rooms.set(code, room);
    return { ok: true, room };
  }

  joinRoom(
    playerId: string,
    rawCode: string
  ): { ok: true; room: OnlinePlayroomState } | { ok: false; error: string } {
    const player = this.lookupPlayerById(playerId);
    if (!player) {
      return { ok: false, error: 'Register your player profile before joining a room.' };
    }
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Playroom "${code}" was not found.` };
    }

    const existing = room.participants.find((p) => p.playerId === player.playerId);
    if (existing) {
      existing.online = true;
      existing.displayName = player.displayName;
      existing.level = player.level;
      existing.isVip = player.isVip;
      return { ok: true, room };
    }

    if (room.participants.length >= 4) {
      return { ok: false, error: 'Playroom is full (max 4 players).' };
    }

    room.participants.push({
      ...player,
      seat: room.participants.length,
      score: 0,
      micMuted: true,
      speaking: false,
    });
    if (room.status === 'waiting' && room.participants.length >= 2) {
      room.status = 'playing';
    }
    room.updatedAt = new Date().toISOString();
    return { ok: true, room };
  }

  leaveRoom(playerId: string, rawCode: string): OnlinePlayroomState | null {
    const pid = normalizePlayerId(playerId);
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) return null;

    room.participants = room.participants.filter((p) => p.playerId !== pid);
    if (room.participants.length === 0) {
      this.rooms.delete(code);
      return null;
    }

    room.participants.forEach((p, idx) => {
      p.seat = idx;
    });
    if (room.hostPlayerId === pid) {
      room.hostPlayerId = room.participants[0].playerId;
      room.hostUid = room.participants[0].uid;
    }
    room.updatedAt = new Date().toISOString();
    return room;
  }

  getRoom(rawCode: string): OnlinePlayroomState | null {
    return this.rooms.get(normalizeRoomCode(rawCode)) || null;
  }

  listPublicRooms(): OnlinePlayroomState[] {
    return Array.from(this.rooms.values())
      .filter((r) => !r.isPrivate)
      .slice(0, 20);
  }

  updateParticipantVoiceState(
    playerId: string,
    rawCode: string,
    voice: { micMuted?: boolean; speaking?: boolean }
  ): OnlinePlayroomState | null {
    const pid = normalizePlayerId(playerId);
    const room = this.getRoom(rawCode);
    if (!room) return null;
    const participant = room.participants.find((p) => p.playerId === pid);
    if (!participant) return null;
    if (typeof voice.micMuted === 'boolean') participant.micMuted = voice.micMuted;
    if (typeof voice.speaking === 'boolean') participant.speaking = voice.speaking;
    room.updatedAt = new Date().toISOString();
    return room;
  }

  sendRoomChat(
    playerId: string,
    rawCode: string,
    text: string
  ): { ok: true; room: OnlinePlayroomState; message: SocialChatMessage } | { ok: false; error: string } {
    const pid = normalizePlayerId(playerId);
    const room = this.getRoom(rawCode);
    if (!room) {
      return { ok: false, error: 'Playroom not found.' };
    }
    const sender = room.participants.find((p) => p.playerId === pid);
    if (!sender) {
      return { ok: false, error: 'Only members inside this playroom can send private room chat.' };
    }
    const validation = validateChatMessageText(text);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }
    const msg: SocialChatMessage = {
      id: `rm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderPlayerId: sender.playerId,
      senderUid: sender.uid,
      senderName: sender.displayName,
      senderLevel: sender.level,
      isVip: isVipPlayer(sender.level),
      text: validation.cleaned,
      createdAt: new Date().toISOString(),
      scope: 'room',
      roomCode: room.roomCode,
    };
    room.messages.push(msg);
    if (room.messages.length > 100) {
      room.messages.splice(0, room.messages.length - 100);
    }
    room.updatedAt = new Date().toISOString();
    return { ok: true, room, message: msg };
  }

  resetRoomMatch(
    playerId: string,
    rawCode: string,
    nextGameType?: OnlineGameType
  ): { ok: true; room: OnlinePlayroomState } | { ok: false; error: string } {
    const pid = normalizePlayerId(playerId);
    const room = this.getRoom(rawCode);
    if (!room) {
      return { ok: false, error: 'Playroom not found.' };
    }
    const isMember = room.participants.some((p) => p.playerId === pid);
    if (!isMember) {
      return { ok: false, error: 'Not a room participant.' };
    }
    if (nextGameType && ['xo', 'trivia', 'word'].includes(nextGameType)) {
      room.gameType = nextGameType;
    }
    room.board = Array(9).fill(null);
    room.currentTurnSeat = 0;
    room.winnerSeat = null;
    room.winningLine = null;
    room.roundIndex = 0;
    room.maxRounds = room.gameType === 'xo' ? 1 : 5;
    room.activeTrivia = room.gameType === 'trivia' ? ONLINE_TRIVIA_QUESTIONS[0] : null;
    room.activeWord = room.gameType === 'word' ? ONLINE_WORD_PROMPTS[0] : null;
    room.roundAnsweredPlayerIds = [];
    room.status = room.participants.length >= 2 ? 'playing' : 'waiting';
    room.updatedAt = new Date().toISOString();
    return { ok: true, room };
  }

  submitRoomMove(
    playerId: string,
    rawCode: string,
    move: RoomMoveInput
  ): { ok: true; room: OnlinePlayroomState } | { ok: false; error: string } {
    const pid = normalizePlayerId(playerId);
    const room = this.getRoom(rawCode);
    if (!room) {
      return { ok: false, error: 'Playroom not found.' };
    }
    const participant = room.participants.find((p) => p.playerId === pid);
    if (!participant) {
      return { ok: false, error: 'You are not in this playroom.' };
    }

    if (room.status === 'finished') {
      return { ok: false, error: 'Round already finished. Start a new round!' };
    }

    if (room.gameType === 'xo' && move.kind === 'xo_move') {
      if (room.participants.length < 2) {
        return { ok: false, error: 'Waiting for Player 2 to join the room.' };
      }
      if (participant.seat > 1) {
        return { ok: false, error: 'Spectators cannot place XO marks.' };
      }
      if (participant.seat !== room.currentTurnSeat) {
        return { ok: false, error: 'Not your turn yet.' };
      }
      const idx = Number(move.cellIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx > 8) {
        return { ok: false, error: 'Invalid board cell.' };
      }
      if (room.board[idx] !== null) {
        return { ok: false, error: 'Cell is already occupied.' };
      }

      const mark: 'X' | 'O' = participant.seat === 0 ? 'X' : 'O';
      room.board[idx] = mark;
      room.status = 'playing';

      const result = checkTicTacToeWinner(room.board);
      if (result) {
        room.status = 'finished';
        room.winningLine = result.line;
        if (result.winner === 'draw') {
          room.winnerSeat = 'draw';
        } else {
          const winSeat = result.winner === 'X' ? 0 : 1;
          room.winnerSeat = winSeat;
          const winnerPlayer = room.participants.find((p) => p.seat === winSeat);
          if (winnerPlayer) winnerPlayer.score += 50;
        }
      } else {
        room.currentTurnSeat = room.currentTurnSeat === 0 ? 1 : 0;
      }
      room.updatedAt = new Date().toISOString();
      return { ok: true, room };
    }

    if (room.gameType === 'trivia' && move.kind === 'trivia_answer') {
      const q = room.activeTrivia;
      if (!q) return { ok: false, error: 'No active trivia question.' };
      if (room.roundAnsweredPlayerIds.includes(pid)) {
        return { ok: false, error: 'You already answered this question.' };
      }
      room.roundAnsweredPlayerIds.push(pid);
      room.status = 'playing';

      const correct = Number(move.optionIndex) === q.correctIndex;
      if (correct) {
        // First player to answer correctly gets a speed bonus
        const isFirstCorrect = room.roundAnsweredPlayerIds.length === 1;
        participant.score += isFirstCorrect ? 30 : 20;
      }

      if (correct || room.roundAnsweredPlayerIds.length >= room.participants.length) {
        if (room.roundIndex + 1 >= room.maxRounds) {
          room.status = 'finished';
          const sorted = [...room.participants].sort((a, b) => b.score - a.score);
          room.winnerSeat = sorted[0]?.seat ?? 0;
        } else {
          room.roundIndex += 1;
          room.activeTrivia = ONLINE_TRIVIA_QUESTIONS[room.roundIndex % ONLINE_TRIVIA_QUESTIONS.length];
          room.roundAnsweredPlayerIds = [];
        }
      }
      room.updatedAt = new Date().toISOString();
      return { ok: true, room };
    }

    if (room.gameType === 'word' && move.kind === 'word_guess') {
      const prompt = room.activeWord;
      if (!prompt) return { ok: false, error: 'No active word prompt.' };
      const cleanGuess = (move.guess || '').trim().toUpperCase();
      if (!cleanGuess) return { ok: false, error: 'Enter a guess.' };

      room.status = 'playing';
      if (cleanGuess !== prompt.word.toUpperCase()) {
        return { ok: false, error: 'Incorrect word! Try again.' };
      }

      participant.score += 35;
      if (room.roundIndex + 1 >= room.maxRounds) {
        room.status = 'finished';
        const sorted = [...room.participants].sort((a, b) => b.score - a.score);
        room.winnerSeat = sorted[0]?.seat ?? 0;
      } else {
        room.roundIndex += 1;
        room.activeWord = ONLINE_WORD_PROMPTS[room.roundIndex % ONLINE_WORD_PROMPTS.length];
      }
      room.updatedAt = new Date().toISOString();
      return { ok: true, room };
    }

    return { ok: false, error: 'Unsupported move for current room game.' };
  }
}
