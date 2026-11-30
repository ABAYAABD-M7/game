# Security Specification — Bawabat Al-A'ab Ilyas Firestore Rules

## 1. Data Invariants
1. **Owner-Isolated Profiles & Subcollections**: Documents under `/users/{userId}` (including `email` PII), `/users/{userId}/missions/{missionKey}`, `/users/{userId}/creations/{creationId}`, and `/users/{userId}/achievements/{achievementId}` can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Non-PII Public Leaderboard**: `/leaderboard/{entryId}` stores only public display aliases and numeric game scores (`uid`, `displayName`, `totalPoints`, `gamesPlayed`, `wins`, `avatar`, `badgeEn`, `badgeAr`, `updatedAt`). Users can only create/update their own document (`entryId == request.auth.uid` and `incoming().uid == request.auth.uid`), with strict integer bounds and length caps.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be modified after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update; achievement records enforce `unlockedAt == request.time` and are immutable.
4. **No Shadow Fields / Size Exhaustion**: Every write checks `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update, with `.size()` bounds on every string and valid `isValidId()` regex checks on every path ID.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated write to `/users/user_a` -> DENIED (`isSignedIn()`).
2. Unverified email user writing `/users/user_a` (`email_verified: false`) -> DENIED (`isVerifiedUser()`).
3. Cross-user PII read `/users/user_b` by `user_a` -> DENIED (`isOwner(userId)`).
4. Cross-user profile write `/users/user_b` by `user_a` -> DENIED.
5. Identity spoofing: `user_a` writes `/users/user_a` with `uid: "user_b"` -> DENIED.
6. Shadow field injection: `user_a` writes `/users/user_a` with extra `isAdmin: true` -> DENIED (`keys().hasOnly`).
7. Timestamp spoofing: `user_a` writes `/users/user_a` with past `createdAt` (`!= request.time`) -> DENIED.
8. Oversized string DoS: `displayName` with 200+ characters -> DENIED (`displayName.size() <= 80`).
9. Malicious path ID (`../admin` or 200-char ID) on `/users/{userId}/creations/{creationId}` or `/achievements/{achievementId}` -> DENIED (`isValidId`).
10. Invalid `AiCreationRecord.kind` (`"executable"`) -> DENIED (enum check).
11. Leaderboard spoofing: `user_a` writes `/leaderboard/user_b` or sets `totalPoints: -500` or `999999999` -> DENIED.
12. Changing `uid` or `createdAt` during an update on `/users/user_a`, or forging `xpReward: 999999` on `/users/user_a/achievements/first_win` -> DENIED (`affectedKeys().hasOnly` / bounded `xpReward`).
