# Security Specification — Bawabat Al-A'ab Ilyas Firestore Rules

## 1. Data Invariants
1. **Owner-Isolated Profiles & Subcollections**: Documents under `/users/{userId}`, `/missions`, `/creations`, `/achievements`, `/gameProgress`, and `/gallery` are readable and writable only by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Non-PII Public Player Directory & Leaderboard**: `/playerDirectory/{playerId}` and `/leaderboard/{entryId}` contain zero email/PII fields. Directory entries are keyed by `playerId` (`isValidId`) and writable only by the verified owner (`uid == request.auth.uid`), with `level` capped at `100` (`isVip == (level >= 100)`).
3. **Friend Request Participant Isolation**: `/friendRequests/{requestId}` can only be read, listed, or updated by `fromUid` or `toUid`, created only by `fromUid == request.auth.uid` with `status == 'pending'`, and accepted/declined only by `toUid == request.auth.uid` while preserving immutable participants.
4. **Master Gate on Direct Friend Chats**: `/directThreads/{threadId}` strictly bounds `participantUids` to 2 distinct UIDs (`size() == 2`). `/directThreads/{threadId}/messages/{messageId}` enforces a `get()` Master Gate ensuring only those 2 participant UIDs can read or post 1-on-1 messages (`text.size() <= 500`, `createdAt == request.time`).
5. **Master Gate on Playroom Private Chats**: `/playrooms/{roomId}` bounds `participantUids` (`size() >= 1 && size() <= 4`) and locks terminal state (`status == 'finished'` blocks non-host mutations). `/playrooms/{roomId}/messages/{messageId}` uses a `get()` Master Gate requiring `request.auth.uid in room.participantUids` so non-members cannot read or inject private room chat messages.
6. **Immutable Ownership, Strict Keys & Server Timestamps**: All writes enforce `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, string `.size()` limits, `isValidId()`, and `request.time`.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated write to `/playerDirectory/ILY-TEST1` or `/playrooms/RM-1234` -> DENIED (`isSignedIn()`).
2. Unverified email user writing `/friendRequests/req_1` -> DENIED (`isVerifiedUser()`).
3. Cross-user PII read `/users/user_b` by `user_a` -> DENIED (`isOwner(userId)`).
4. Reading or posting to `/directThreads/uidA__uidB/messages/m1` by third user `uidC` -> DENIED (Master Gate `uidC in participantUids` fails).
5. Reading or posting to `/playrooms/RM-1234/messages/m1` by user `uidC` not in `playrooms/RM-1234.participantUids` -> DENIED (Master Gate fails).
6. Identity spoofing: `user_a` creates `/friendRequests/req_1` with `fromUid: "user_b"` -> DENIED.
7. Friend state shortcutting: `fromUid` (`user_a`) tries to update `status: "accepted"` on `/friendRequests/req_1` without `toUid` (`user_b`) consent -> DENIED.
8. Shadow field injection: writing `isAdmin: true` or `email: "leak@x.com"` on `/playerDirectory/ILY-1234` -> DENIED (`keys().hasOnly`).
9. Oversized array DoS: `/directThreads/t1` with `participantUids` length `3` or `/playrooms/r1` with `participantUids` length `10` -> DENIED.
10. Timestamp spoofing: sending `createdAt` or `updatedAt != request.time` -> DENIED.
11. Out-of-range VIP exploit: `/playerDirectory/ILY-1` setting `level: 10` and `isVip: true` -> DENIED (`level >= 100` check), or `level: 999` -> DENIED.
12. Malicious path ID (`../admin` or 200-char ID) on `/playrooms/{roomId}` or `/directThreads/{threadId}` -> DENIED (`isValidId`).
