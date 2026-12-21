import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './firebase';
import {
  ONLINE_SERVERS,
  SERVER_ROOM_IDS,
  type OnlineActionDoc,
  type OnlineActionType,
  type OnlinePlayerDoc,
  type OnlineRoomDoc,
  type OnlineWorldSnapshot,
  type ServerRoomId,
} from './onlineTypes';
import type { Difficulty, ScenarioId } from './types';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'プレイヤー').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'プレイヤー';
  return cleaned.slice(0, 32);
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function subscribeRooms(
  onUpdate: (rooms: Record<string, OnlineRoomDoc>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'rooms';
  const q = query(
    collection(db, path),
    where('id', 'in', SERVER_ROOM_IDS),
    limit(5)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, OnlineRoomDoc> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data() as OnlineRoomDoc;
        if (d && d.id) {
          map[d.id] = d;
        }
      });
      onUpdate(map);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeRoom(
  roomId: ServerRoomId,
  onUpdate: (room: OnlineRoomDoc | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `rooms/${roomId}`;
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snap.data() as OnlineRoomDoc);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeRoomPlayers(
  roomId: ServerRoomId,
  onUpdate: (players: OnlinePlayerDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `rooms/${roomId}/players`;
  const q = query(
    collection(db, 'rooms', roomId, 'players'),
    where('isOnline', '==', true),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: OnlinePlayerDoc[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        list.push({
          uid: String(raw.uid ?? d.id),
          displayName: String(raw.displayName ?? 'プレイヤー'),
          nationId: String(raw.nationId ?? '392'),
          accessory: String(raw.accessory ?? ''),
          ready: Boolean(raw.ready),
          isOnline: Boolean(raw.isOnline),
          joinedAtMs: toMs(raw.joinedAt),
          lastSeenMs: toMs(raw.lastSeen),
        });
      });
      list.sort((a, b) => a.joinedAtMs - b.joinedAtMs || a.uid.localeCompare(b.uid));
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeRoomState(
  roomId: ServerRoomId,
  onUpdate: (state: OnlineWorldSnapshot | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `rooms/${roomId}/state/current`;
  return onSnapshot(
    doc(db, 'rooms', roomId, 'state', 'current'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data() as OnlineWorldSnapshot;
      onUpdate(d);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeRoomActions(
  roomId: ServerRoomId,
  matchId: string,
  onAdded: (action: OnlineActionDoc) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `rooms/${roomId}/actions`;
  const q = query(
    collection(db, 'rooms', roomId, 'actions'),
    where('matchId', '==', matchId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const raw = change.doc.data() as OnlineActionDoc;
          if (raw && raw.id && raw.matchId === matchId) {
            onAdded(raw);
          }
        }
      });
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function ensureRoomExists(roomId: ServerRoomId): Promise<OnlineRoomDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('認証が必要です');
  const preset = ONLINE_SERVERS.find((s) => s.id === roomId) ?? ONLINE_SERVERS[0];
  const path = `rooms/${roomId}`;
  const ref = doc(db, 'rooms', roomId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as OnlineRoomDoc;
    }
    const payload = {
      id: preset.id,
      name: preset.name,
      scenario: preset.scenario,
      difficulty: preset.difficulty,
      status: 'waiting' as const,
      hostUid: uid,
      winnerNationId: '',
      matchId: makeSafeId('m'),
      elapsedSeconds: 0,
      defcon: 5,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return payload as OnlineRoomDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function joinOrUpdatePlayer(
  roomId: ServerRoomId,
  params: {
    displayName: string;
    nationId: string;
    accessory: string;
    ready: boolean;
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('認証が必要です');
  const path = `rooms/${roomId}/players/${uid}`;
  const ref = doc(db, 'rooms', roomId, 'players', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: sanitizeDisplayName(params.displayName),
        nationId: params.nationId.slice(0, 16),
        accessory: (params.accessory || '').slice(0, 24),
        ready: Boolean(params.ready),
        isOnline: true,
        lastSeen: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        displayName: sanitizeDisplayName(params.displayName),
        nationId: params.nationId.slice(0, 16),
        accessory: (params.accessory || '').slice(0, 24),
        ready: Boolean(params.ready),
        isOnline: true,
        joinedAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendPlayerHeartbeat(roomId: ServerRoomId): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `rooms/${roomId}/players/${uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', uid), {
      isOnline: true,
      lastSeen: serverTimestamp(),
    });
  } catch {
    // Non-fatal transient heartbeat failure
  }
}

export async function countActiveOtherPlayers(roomId: ServerRoomId): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) return 0;
  try {
    const q = query(
      collection(db, 'rooms', roomId, 'players'),
      where('isOnline', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    let count = 0;
    snap.forEach((d) => {
      const raw = d.data();
      const otherUid = String(raw.uid ?? d.id);
      if (otherUid === uid) return;
      const lastSeenMs = toMs(raw.lastSeen);
      if (Boolean(raw.isOnline) && now - lastSeenMs < 45000) {
        count += 1;
      }
    });
    return count;
  } catch {
    return 0;
  }
}

export async function leaveRoomPlayer(roomId: ServerRoomId): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `rooms/${roomId}/players/${uid}`;
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'players', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function claimRoomHost(roomId: ServerRoomId): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      hostUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Another player may have claimed host first or host is still online
  }
}

export async function updateRoomSettings(
  roomId: ServerRoomId,
  settings: { scenario: ScenarioId; difficulty: Difficulty }
): Promise<void> {
  const path = `rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      scenario: settings.scenario,
      difficulty: settings.difficulty,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function startRoomMatch(
  roomId: ServerRoomId,
  scenario: ScenarioId,
  difficulty: Difficulty
): Promise<string> {
  const path = `rooms/${roomId}`;
  const matchId = makeSafeId('m');
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      scenario,
      difficulty,
      status: 'playing',
      winnerNationId: '',
      matchId,
      elapsedSeconds: 0,
      defcon: 5,
      updatedAt: serverTimestamp(),
    });
    return matchId;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function resetRoomToLobby(roomId: ServerRoomId): Promise<void> {
  const path = `rooms/${roomId}`;
  const matchId = makeSafeId('m');
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'waiting',
      winnerNationId: '',
      matchId,
      elapsedSeconds: 0,
      defcon: 5,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function finishRoomMatch(
  roomId: ServerRoomId,
  winnerNationId: string,
  elapsedSeconds: number
): Promise<void> {
  const path = `rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status: 'finished',
      winnerNationId: winnerNationId.slice(0, 16),
      elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

export async function publishWorldSnapshot(
  roomId: ServerRoomId,
  snapshot: OnlineWorldSnapshot
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `rooms/${roomId}/state/current`;
  try {
    await setDoc(doc(db, 'rooms', roomId, 'state', 'current'), {
      hostUid: uid,
      matchId: snapshot.matchId,
      seq: snapshot.seq,
      elapsedSeconds: Math.floor(snapshot.elapsedSeconds),
      defcon: snapshot.defcon,
      nukeThreat: Math.round(snapshot.nukeThreat),
      provinces: snapshot.provinces,
      nations: snapshot.nations,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Snapshot publish skipped:', err);
  }
}

export async function submitOnlineAction(
  roomId: ServerRoomId,
  params: {
    nationId: string;
    matchId: string;
    type: OnlineActionType;
    provinceId?: string;
    targetId?: string;
    subType?: string;
    ratio?: number;
  }
): Promise<string | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const id = makeSafeId('a');
  const path = `rooms/${roomId}/actions/${id}`;
  try {
    await setDoc(doc(db, 'rooms', roomId, 'actions', id), {
      id,
      uid,
      nationId: params.nationId.slice(0, 16),
      matchId: params.matchId.slice(0, 64),
      type: params.type,
      provinceId: (params.provinceId ?? '').slice(0, 16),
      targetId: (params.targetId ?? '').slice(0, 16),
      subType: (params.subType ?? '').slice(0, 24),
      ratio: Math.max(0, Math.min(1, Number(params.ratio ?? 0.5))),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    console.warn('Action submit error:', err);
    return null;
  }
}

export async function deleteProcessedAction(
  roomId: ServerRoomId,
  actionId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'actions', actionId));
  } catch {
    // ignore cleanup errors
  }
}
