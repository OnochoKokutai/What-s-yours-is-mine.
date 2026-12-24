import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';

const PRESENCE_COLLECTION = 'presence';
const PRESENCE_ADMIN_EMAIL = 'onochokokutai.official@gmail.com';
const HEARTBEAT_INTERVAL_MS = 60_000;
const VISIBILITY_REFRESH_MS = 45_000;
const ACTIVE_WINDOW_MS = 150_000;
const RECOMPUTE_INTERVAL_MS = 20_000;
const QUERY_LIMIT = 500;

export function canViewSitePresence(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === PRESENCE_ADMIN_EMAIL
  );
}

function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const r1 = Math.random().toString(36).slice(2, 12);
  const r2 = Math.random().toString(36).slice(2, 12);
  return `p-${Date.now().toString(36)}-${r1}-${r2}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function toMs(val: unknown): number | null {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return null;
}

function logFirestoreIssue(err: unknown, op: OperationType, path: string): void {
  try {
    handleFirestoreError(err, op, path);
  } catch {
    // Keep site UI running smoothly even if presence encounters transient network/quota issues
  }
}

/**
 * Registers this browser tab in /presence/{sessionId} and keeps a low-frequency
 * heartbeat (60s, paused while tab is hidden) so the site owner can see total live viewers.
 */
export function registerPresenceHeartbeat(): () => void {
  const sessionId = generateSessionId();
  const docPath = `${PRESENCE_COLLECTION}/${sessionId}`;
  const docRef = doc(db, PRESENCE_COLLECTION, sessionId);

  let stopped = false;
  let created = false;
  let deactivated = false;
  let lastBeatAt = Date.now();

  const sendHeartbeat = async () => {
    if (stopped || deactivated || !created) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    lastBeatAt = Date.now();
    try {
      await updateDoc(docRef, {
        active: true,
        lastSeen: serverTimestamp(),
      });
    } catch (err) {
      logFirestoreIssue(err, OperationType.UPDATE, docPath);
    }
  };

  const markInactive = () => {
    if (!created || deactivated) return;
    deactivated = true;
    void updateDoc(docRef, {
      active: false,
      lastSeen: serverTimestamp(),
    }).catch((err) => {
      logFirestoreIssue(err, OperationType.UPDATE, docPath);
    });
  };

  void setDoc(docRef, {
    id: sessionId,
    active: true,
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
  })
    .then(() => {
      created = true;
      lastBeatAt = Date.now();
      if (stopped) {
        markInactive();
      }
    })
    .catch((err) => {
      logFirestoreIssue(err, OperationType.CREATE, docPath);
    });

  const beatTimer = window.setInterval(() => {
    void sendHeartbeat();
  }, HEARTBEAT_INTERVAL_MS);

  const onVisibilityChange = () => {
    if (document.hidden) return;
    if (Date.now() - lastBeatAt >= VISIBILITY_REFRESH_MS) {
      void sendHeartbeat();
    }
  };

  const onPageHide = () => {
    markInactive();
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    stopped = true;
    window.clearInterval(beatTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    markInactive();
  };
}

/**
 * Subscribes to the live active viewer count. Call ONLY when canViewSitePresence(user) is true.
 */
export function subscribeSitePresenceCount(onCount: (count: number) => void): () => void {
  const sessions = new Map<string, number>();
  let stopped = false;

  const recompute = () => {
    if (stopped) return;
    const now = Date.now();
    let count = 0;
    for (const [, seenAt] of sessions) {
      if (now - seenAt < ACTIVE_WINDOW_MS) {
        count += 1;
      }
    }
    onCount(Math.max(1, count));
  };

  const q = query(
    collection(db, PRESENCE_COLLECTION),
    where('active', '==', true),
    limit(QUERY_LIMIT)
  );
  const unsub: Unsubscribe = onSnapshot(
    q,
    (snap) => {
      sessions.clear();
      const now = Date.now();
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const ms = toMs(data.lastSeen);
        sessions.set(docSnap.id, ms ?? now);
      });
      recompute();
    },
    (err) => {
      logFirestoreIssue(err, OperationType.LIST, PRESENCE_COLLECTION);
    }
  );

  onCount(1);
  const recomputeTimer = window.setInterval(recompute, RECOMPUTE_INTERVAL_MS);

  return () => {
    stopped = true;
    window.clearInterval(recomputeTimer);
    unsub();
  };
}
