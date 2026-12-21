# Security Specification — Country Balls 世界大戦 Online Multiplayer

## 1. Data Invariants
1. Only the 5 fixed server rooms (`server-1` through `server-5`) may exist in `/rooms`.
2. Every write requires an authenticated user with `request.auth.token.email_verified == true`.
3. No PII (`email`, `phone`, `address`) is stored in any Firestore document. Only a short public nickname (`displayName`, 1–32 chars).
4. A player document at `/rooms/{roomId}/players/{uid}` can only be created, updated, or deleted by `uid == request.auth.uid`, and only inside an existing room.
5. An action document at `/rooms/{roomId}/actions/{actionId}` can only be created by a currently joined player in that room, with `uid == request.auth.uid` and `nationId` strictly matching their claimed `players/{uid}.nationId`. Actions are immutable after creation.
6. Only the current `hostUid` recorded on `/rooms/{roomId}` may write `/rooms/{roomId}/state/current` or mutate match state (`scenario`, `difficulty`, `status`, `matchId`, `winnerNationId`).
7. Non-host players can only take over `hostUid` if they are an active player document in that room (`affectedKeys().hasOnly(['hostUid', 'updatedAt'])`).
8. All timestamps (`createdAt`, `updatedAt`, `joinedAt`, `lastSeen`) must equal `request.time`.
9. All `allow list` rules explicitly evaluate `resource.data` (no blanket `isSignedIn()` lists).
10. All document IDs are validated with `isValidId()`.

## 2. "Dirty Dozen" Adversarial Payloads
1. Create room with invalid ID (`room-hacked`) -> DENIED
2. Create room with `hostUid` spoofed to another user -> DENIED
3. Create room with shadow field (`isAdmin: true`) -> DENIED
4. Update room `status` directly as non-host player -> DENIED
5. Update room `createdAt` (immutable field mutation) -> DENIED
6. Write `rooms/server-1/state/current` as non-host player -> DENIED
7. Create `players/{otherUid}` impersonating another user -> DENIED
8. Create `players/{uid}` with `displayName` exceeding 32 chars (1KB junk) -> DENIED
9. Create `actions/{id}` without joining the room first -> DENIED
10. Create `actions/{id}` spoofing `nationId` different from `players/{uid}.nationId` -> DENIED
11. Create `actions/{id}` with forged client timestamp (`createdAt != request.time`) -> DENIED
12. Update an existing `actions/{id}` document after creation -> DENIED
