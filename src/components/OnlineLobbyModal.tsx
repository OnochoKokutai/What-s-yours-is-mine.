import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Globe,
  LogIn,
  LogOut,
  Mail,
  Play,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  POWER_TIER_LABEL,
  SCENARIOS,
  SCENARIO_ORDER,
  getDisplayedAccessory,
  getNationTrait,
} from '../game/gameContent';
import {
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from '../game/firebase';
import {
  claimRoomHost,
  countActiveOtherPlayers,
  ensureRoomExists,
  joinOrUpdatePlayer,
  leaveRoomPlayer,
  resetRoomToLobby,
  sendPlayerHeartbeat,
  startRoomMatch,
  subscribeRoom,
  subscribeRoomPlayers,
  subscribeRooms,
  updateRoomSettings,
} from '../game/onlineService';
import {
  ONLINE_SERVERS,
  type OnlinePlayerDoc,
  type OnlineRoomDoc,
  type OnlineSessionInfo,
  type ServerRoomId,
} from '../game/onlineTypes';
import type { AccessoryId, Difficulty, GameMetaData, ScenarioId } from '../game/types';
import { NATION_MAP } from '../game/worldData';
import { CountryBallIcon } from './CountryBallIcon';

interface OnlineLobbyModalProps {
  user: User | null;
  authReady: boolean;
  meta: GameMetaData;
  onEnterOnlineGame: (
    session: OnlineSessionInfo,
    scenario: ScenarioId,
    difficulty: Difficulty
  ) => void;
  onClose: () => void;
}

const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '易しい',
  normal: '標準',
  hard: '難しい',
};

const STATUS_LABEL: Record<OnlineRoomDoc['status'], { label: string; className: string }> = {
  waiting: {
    label: '待機中',
    className: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
  },
  playing: {
    label: '対戦中',
    className: 'bg-amber-500/15 border-amber-400/45 text-amber-200',
  },
  finished: {
    label: '決着済',
    className: 'bg-slate-700/50 border-white/15 text-slate-300',
  },
};

export function OnlineLobbyModal({
  user,
  authReady,
  meta,
  onEnterOnlineGame,
  onClose,
}: OnlineLobbyModalProps) {
  const [rooms, setRooms] = useState<Record<string, OnlineRoomDoc>>({});
  const [roomPlayerCounts, setRoomPlayerCounts] = useState<Record<string, number>>({});
  const [selectedRoomId, setSelectedRoomId] = useState<ServerRoomId | null>(null);
  const [roomDoc, setRoomDoc] = useState<OnlineRoomDoc | null>(null);
  const [players, setPlayers] = useState<OnlinePlayerDoc[]>([]);
  const [nickname, setNickname] = useState(() => {
    if (typeof window === 'undefined') return 'プレイヤー';
    return window.localStorage.getItem('countryballs_online_name') || 'プレイヤー';
  });
  const [chosenNationId, setChosenNationId] = useState<string>('392');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [emailMode, setEmailMode] = useState<'login' | 'signup'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [joinedMatchEntered, setJoinedMatchEntered] = useState<string | null>(null);
  const autoPickedRoomRef = useRef<ServerRoomId | null>(null);

  useEffect(() => {
    if (user?.displayName && nickname === 'プレイヤー') {
      const cleaned = user.displayName.slice(0, 20);
      setNickname(cleaned);
    }
  }, [user?.displayName]);

  // Subscribe to fixed 5 rooms list while signed in
  useEffect(() => {
    if (!authReady || !user) {
      setRooms({});
      return;
    }
    const unsub = subscribeRooms(
      (nextRooms) => setRooms(nextRooms),
      () => setErrorMsg('サーバー一覧の取得に失敗しました。少し待って再試行してください。')
    );
    return unsub;
  }, [authReady, user]);

  // Track live active player count per existing room on the server selection screen
  const existingRoomIdsKey = useMemo(
    () => Object.keys(rooms).sort().join(','),
    [rooms]
  );

  useEffect(() => {
    if (!authReady || !user || selectedRoomId || !existingRoomIdsKey) {
      if (!selectedRoomId && !existingRoomIdsKey) setRoomPlayerCounts({});
      return;
    }
    const ids = existingRoomIdsKey.split(',').filter(Boolean) as ServerRoomId[];
    const unsubs = ids.map((rid) =>
      subscribeRoomPlayers(
        rid,
        (list) => {
          const now = Date.now();
          const active = list.filter((p) => p.isOnline && now - p.lastSeenMs < 45000).length;
          setRoomPlayerCounts((prev) =>
            prev[rid] === active ? prev : { ...prev, [rid]: active }
          );
        },
        () => {
          setRoomPlayerCounts((prev) => (prev[rid] === 0 ? prev : { ...prev, [rid]: 0 }));
        }
      )
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, selectedRoomId, existingRoomIdsKey]);

  // Subscribe to active room & players when inside a server room
  useEffect(() => {
    if (!authReady || !user || !selectedRoomId) {
      setRoomDoc(null);
      setPlayers([]);
      return;
    }
    const unsubRoom = subscribeRoom(selectedRoomId, (doc) => setRoomDoc(doc));
    const unsubPlayers = subscribeRoomPlayers(selectedRoomId, (list) => setPlayers(list));
    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [authReady, user, selectedRoomId]);

  // Keep heartbeat alive while in lobby room
  useEffect(() => {
    if (!user || !selectedRoomId) return;
    const timer = window.setInterval(() => {
      void sendPlayerHeartbeat(selectedRoomId);
    }, 18000);
    return () => window.clearInterval(timer);
  }, [user, selectedRoomId]);

  const activePlayers = useMemo(() => {
    const now = Date.now();
    return players.filter(
      (p) => p.uid === user?.uid || (p.isOnline && now - p.lastSeenMs < 45000)
    );
  }, [players, user?.uid]);

  const myPlayer = useMemo(
    () => activePlayers.find((p) => p.uid === user?.uid) ?? null,
    [activePlayers, user?.uid]
  );

  const takenByOthers = useMemo(() => {
    const map: Record<string, OnlinePlayerDoc> = {};
    for (const p of activePlayers) {
      if (p.uid !== user?.uid) {
        map[p.nationId] = p;
      }
    }
    return map;
  }, [activePlayers, user?.uid]);

  const isHost = Boolean(user && roomDoc && roomDoc.hostUid === user.uid);
  const currentScen = roomDoc ? SCENARIOS[roomDoc.scenario] : SCENARIOS.modern;
  const selectedPresetName = selectedRoomId
    ? ONLINE_SERVERS.find((s) => s.id === selectedRoomId)?.name ?? roomDoc?.name ?? ''
    : '';

  // If entering a room where another earlier player already holds our default nation, auto-shift once
  useEffect(() => {
    if (!selectedRoomId || !user || !roomDoc || !myPlayer) return;
    if (autoPickedRoomRef.current === selectedRoomId) return;
    const conflict = activePlayers.some(
      (p) =>
        p.uid !== user.uid &&
        p.nationId === myPlayer.nationId &&
        p.joinedAtMs <= myPlayer.joinedAtMs
    );
    autoPickedRoomRef.current = selectedRoomId;
    if (conflict) {
      const nextNation = pickFirstOpenNation(roomDoc.scenario, takenByOthers);
      if (nextNation !== myPlayer.nationId) {
        setChosenNationId(nextNation);
        void joinOrUpdatePlayer(selectedRoomId, {
          displayName: myPlayer.displayName,
          nationId: nextNation,
          accessory: getDisplayedAccessory(meta, nextNation) ?? '',
          ready: false,
        });
      }
    }
  }, [selectedRoomId, user, roomDoc, myPlayer, activePlayers, takenByOthers, meta]);

  // Auto-enter match when host starts the game for everyone in this room
  useEffect(() => {
    if (!user || !roomDoc || !myPlayer) return;
    if (roomDoc.status !== 'playing') {
      setJoinedMatchEntered(null);
      return;
    }
    if (joinedMatchEntered === roomDoc.matchId) return;
    // Only auto-enter guests who explicitly pressed Ready (hosts enter directly via start button)
    if (myPlayer.ready) {
      setJoinedMatchEntered(roomDoc.matchId);
      onEnterOnlineGame(
        {
          roomId: roomDoc.id,
          roomName: ONLINE_SERVERS.find((s) => s.id === roomDoc.id)?.name ?? roomDoc.name,
          matchId: roomDoc.matchId,
          myUid: user.uid,
          myNationId: myPlayer.nationId,
          isHost: roomDoc.hostUid === user.uid,
          players: activePlayers.map((p) => ({
            uid: p.uid,
            displayName: p.displayName,
            nationId: p.nationId,
            accessory: (p.accessory || null) as AccessoryId | null,
            isOnline: p.isOnline,
          })),
          status: roomDoc.status,
        },
        roomDoc.scenario,
        roomDoc.difficulty
      );
    }
  }, [roomDoc, myPlayer, user, activePlayers, joinedMatchEntered, onEnterOnlineGame]);

  const formatAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const msg = err instanceof Error ? err.message : '';
    const combined = `${code} ${msg}`;
    if (combined.includes('unauthorized-domain')) {
      return 'このドメインがFirebaseの認証許可ドメインに未登録です。FirebaseコンソールのAuthentication → 設定 → 承認済みドメインに追加してください。';
    }
    if (combined.includes('operation-not-allowed')) {
      return 'メール／パスワード認証がFirebase側でまだ有効化されていません。FirebaseコンソールのAuthentication → Sign-in methodで「メール／パスワード」を有効化してください。';
    }
    if (combined.includes('email-already-in-use')) {
      return 'このメールアドレスはすでに登録されています。「ログイン」タブから入ってください。';
    }
    if (combined.includes('weak-password')) {
      return 'パスワードは6文字以上にしてください。';
    }
    if (combined.includes('invalid-email')) {
      return '正しいメールアドレスを入力してください。';
    }
    if (
      combined.includes('invalid-credential') ||
      combined.includes('wrong-password') ||
      combined.includes('user-not-found')
    ) {
      return 'メールアドレスまたはパスワードが正しくありません。初めての方は「新規登録」タブから作成してください。';
    }
    if (combined.includes('too-many-requests')) {
      return '試行回数が多いため一時的に制限されています。少し待ってからお試しください。';
    }
    if (combined.includes('popup-closed-by-user')) {
      return 'ログインがキャンセルされました。';
    }
    return 'ログインに失敗しました。入力内容とポップアップ許可をご確認のうえ再試行してください。';
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !passwordInput) {
      setErrorMsg('メールアドレスとパスワードを入力してください。');
      return;
    }
    if (emailMode === 'signup' && passwordInput.length < 6) {
      setErrorMsg('パスワードは6文字以上にしてください。');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (emailMode === 'signup') {
        const defaultName = nickname !== 'プレイヤー' ? nickname : trimmedEmail.split('@')[0];
        await signUpWithEmail(trimmedEmail, passwordInput, defaultName);
      } else {
        await signInWithEmail(trimmedEmail, passwordInput);
      }
      setPasswordInput('');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail) {
      setErrorMsg('パスワード再設定用のメールアドレスを入力してから押してください。');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await resetPasswordByEmail(trimmedEmail);
      setInfoMsg('パスワード再設定用のメールを送信しました。受信トレイ（迷惑メール含む）を確認してください。');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const pickFirstOpenNation = (scenId: ScenarioId, others: Record<string, OnlinePlayerDoc>): string => {
    const list = SCENARIOS[scenId]?.playableNations ?? ['392'];
    for (const nid of list) {
      if (!others[nid]) return nid;
    }
    return list[0] ?? '392';
  };

  const handleEnterServer = async (roomId: ServerRoomId) => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const ensured = await ensureRoomExists(roomId);
      const cleanName = (nickname.trim() || user.displayName || 'プレイヤー').slice(0, 20);
      setNickname(cleanName);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('countryballs_online_name', cleanName);
      }
      const startNation = pickFirstOpenNation(ensured.scenario, {});
      setChosenNationId(startNation);
      await joinOrUpdatePlayer(roomId, {
        displayName: cleanName,
        nationId: startNation,
        accessory: getDisplayedAccessory(meta, startNation) ?? '',
        ready: false,
      });
      // If nobody else is active in this room, reset any stale playing/finished match back to waiting
      const otherActive = await countActiveOtherPlayers(roomId);
      if (otherActive === 0 && ensured.status !== 'waiting') {
        if (ensured.hostUid !== user.uid) {
          await claimRoomHost(roomId);
        }
        try {
          await resetRoomToLobby(roomId);
        } catch {
          // non-fatal if another player claimed host at the same instant
        }
      }
      autoPickedRoomRef.current = null;
      setSelectedRoomId(roomId);
    } catch {
      setErrorMsg('サーバー部屋への入室に失敗しました。再試行してください。');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveServer = async () => {
    if (!selectedRoomId) return;
    const prevRoom = selectedRoomId;
    const shouldReset =
      isHost &&
      roomDoc &&
      roomDoc.status !== 'waiting' &&
      activePlayers.filter((p) => p.uid !== user?.uid).length === 0;
    setSelectedRoomId(null);
    try {
      if (shouldReset) {
        await resetRoomToLobby(prevRoom);
      }
    } catch {
      // ignore reset error on leave
    }
    try {
      await leaveRoomPlayer(prevRoom);
    } catch {
      // ignore on leave
    }
  };

  const handleSelectNation = async (nationId: string) => {
    if (!selectedRoomId || !user || takenByOthers[nationId]) return;
    setChosenNationId(nationId);
    setErrorMsg(null);
    try {
      await joinOrUpdatePlayer(selectedRoomId, {
        displayName: (nickname.trim() || 'プレイヤー').slice(0, 20),
        nationId,
        accessory: getDisplayedAccessory(meta, nationId) ?? '',
        ready: myPlayer?.ready ?? false,
      });
    } catch {
      setErrorMsg('国の選択に失敗しました。');
    }
  };

  const handleSaveNickname = async () => {
    if (!selectedRoomId || !user) return;
    const clean = (nickname.trim() || 'プレイヤー').slice(0, 20);
    setNickname(clean);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('countryballs_online_name', clean);
    }
    try {
      await joinOrUpdatePlayer(selectedRoomId, {
        displayName: clean,
        nationId: myPlayer?.nationId ?? chosenNationId,
        accessory: getDisplayedAccessory(meta, myPlayer?.nationId ?? chosenNationId) ?? '',
        ready: myPlayer?.ready ?? false,
      });
    } catch {
      // non-fatal
    }
  };

  const handleToggleReady = async () => {
    if (!selectedRoomId || !myPlayer) return;
    try {
      await joinOrUpdatePlayer(selectedRoomId, {
        displayName: (nickname.trim() || myPlayer.displayName).slice(0, 20),
        nationId: myPlayer.nationId,
        accessory: getDisplayedAccessory(meta, myPlayer.nationId) ?? '',
        ready: !myPlayer.ready,
      });
    } catch {
      setErrorMsg('準備状態の切り替えに失敗しました。');
    }
  };

  const handleStartOrJoin = async () => {
    if (!selectedRoomId || !roomDoc || !user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const myNat = myPlayer?.nationId ?? chosenNationId;
      await joinOrUpdatePlayer(selectedRoomId, {
        displayName: (nickname.trim() || 'プレイヤー').slice(0, 20),
        nationId: myNat,
        accessory: getDisplayedAccessory(meta, myNat) ?? '',
        ready: true,
      });

      if (roomDoc.status === 'playing') {
        const cleanName = (nickname.trim() || 'プレイヤー').slice(0, 20);
        const myAcc = (getDisplayedAccessory(meta, myNat) || null) as AccessoryId | null;
        const mergedPlayers = activePlayers.some((p) => p.uid === user.uid)
          ? activePlayers.map((p) =>
              p.uid === user.uid
                ? {
                    uid: p.uid,
                    displayName: cleanName,
                    nationId: myNat,
                    accessory: myAcc,
                    isOnline: true,
                  }
                : {
                    uid: p.uid,
                    displayName: p.displayName,
                    nationId: p.nationId,
                    accessory: (p.accessory || null) as AccessoryId | null,
                    isOnline: p.isOnline,
                  }
            )
          : [
              ...activePlayers.map((p) => ({
                uid: p.uid,
                displayName: p.displayName,
                nationId: p.nationId,
                accessory: (p.accessory || null) as AccessoryId | null,
                isOnline: p.isOnline,
              })),
              {
                uid: user.uid,
                displayName: cleanName,
                nationId: myNat,
                accessory: myAcc,
                isOnline: true,
              },
            ];
        setJoinedMatchEntered(roomDoc.matchId);
        onEnterOnlineGame(
          {
            roomId: roomDoc.id,
            roomName: ONLINE_SERVERS.find((s) => s.id === roomDoc.id)?.name ?? roomDoc.name,
            matchId: roomDoc.matchId,
            myUid: user.uid,
            myNationId: myNat,
            isHost: roomDoc.hostUid === user.uid,
            players: mergedPlayers,
            status: 'playing',
          },
          roomDoc.scenario,
          roomDoc.difficulty
        );
        return;
      }

      if (isHost) {
        const matchId = await startRoomMatch(selectedRoomId, roomDoc.scenario, roomDoc.difficulty);
        setJoinedMatchEntered(matchId);
        onEnterOnlineGame(
          {
            roomId: roomDoc.id,
            roomName: ONLINE_SERVERS.find((s) => s.id === roomDoc.id)?.name ?? roomDoc.name,
            matchId,
            myUid: user.uid,
            myNationId: myNat,
            isHost: true,
            players: activePlayers.map((p) => ({
              uid: p.uid,
              displayName: p.displayName,
              nationId: p.nationId,
              accessory: (p.accessory || null) as AccessoryId | null,
              isOnline: p.isOnline,
            })),
            status: 'playing',
          },
          roomDoc.scenario,
          roomDoc.difficulty
        );
      }
    } catch {
      setErrorMsg('開戦処理に失敗しました。もう一度お試しください。');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimHost = async () => {
    if (!selectedRoomId) return;
    await claimRoomHost(selectedRoomId);
  };

  const handleResetRoom = async () => {
    if (!selectedRoomId || !isHost) return;
    setBusy(true);
    try {
      await resetRoomToLobby(selectedRoomId);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async () => {
    if (selectedRoomId) {
      await handleLeaveServer();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-3xl bg-[#0f1c2e] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedRoomId ? (
              <button
                type="button"
                onClick={() => void handleLeaveServer()}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
                aria-label="サーバー一覧に戻る"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <Globe className="w-5 h-5 text-sky-300 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-50 truncate">
                {selectedRoomId ? selectedPresetName : 'オンライン対戦サーバー選択'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {selectedRoomId
                  ? '空いている国を選んで開戦！1人プレイのデータはそのまま残ります'
                  : '5つのサーバーから部屋を選んでリアルタイム対戦・協力プレイ'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                {user.email ? (
                  <div
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/60 border border-white/10 text-[11px] text-slate-300 max-w-[230px]"
                    title={user.email}
                  >
                    <span className="truncate">{user.email}</span>
                    {!user.emailVerified ? (
                      <span className="shrink-0 text-[9px] px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                        未確認
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-white/10 text-slate-300 transition-colors"
                  title="ログアウト"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ログアウト</span>
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => void handleClose()}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Error banner */}
        {errorMsg ? (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          {!authReady ? (
            <div className="py-12 text-center text-xs text-slate-400">接続状態を確認中...</div>
          ) : !user ? (
            <div className="max-w-md mx-auto py-4 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center">
                <Globe className="w-6 h-6 text-sky-300" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-100">オンライン対戦にログイン</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  5つのサーバー部屋に入って他のプレイヤーと同じ世界地図で戦えます。
                  <br />
                  1人プレイは今まで通りログインなしで遊べます。
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleLogin()}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{busy ? 'ログイン中...' : 'Googleでログインして入る'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <div className="flex-1 h-px bg-white/10" />
                <span>または Outlook などのメールで</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              <form
                onSubmit={(e) => void handleEmailAuth(e)}
                className="text-left space-y-3 p-4 rounded-xl bg-slate-900/70 border border-white/10"
              >
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-950/70 border border-white/5">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('login');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      emailMode === 'login'
                        ? 'bg-slate-200 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    ログイン
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('signup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      emailMode === 'signup'
                        ? 'bg-slate-200 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    新規登録
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    メールアドレス（Outlook / Hotmail など可）
                  </label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="example@outlook.jp"
                    autoComplete="email"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    パスワード（6文字以上）
                  </label>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950/80 border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>

                {infoMsg ? (
                  <p className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-lg px-2.5 py-1.5 leading-snug">
                    {infoMsg}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-white disabled:opacity-50 text-slate-950 font-semibold text-xs transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  <span>
                    {busy
                      ? '処理中...'
                      : emailMode === 'signup'
                      ? 'アカウントを作成して入る'
                      : 'メールでログインして入る'}
                  </span>
                </button>

                {emailMode === 'login' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePasswordReset()}
                    className="block mx-auto text-[11px] text-sky-300 hover:text-sky-200 underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    パスワードを忘れた場合
                  </button>
                ) : null}
              </form>
            </div>
          ) : !selectedRoomId ? (
            /* 5 Server Room Selection Grid */
            <div className="space-y-2.5">
              {ONLINE_SERVERS.map((preset) => {
                const live = rooms[preset.id];
                const activeCount = roomPlayerCounts[preset.id] ?? 0;
                const hasPlayers = activeCount > 0;
                const scen = SCENARIOS[live?.scenario ?? preset.scenario];
                const diff = live?.difficulty ?? preset.difficulty;
                const status = hasPlayers ? (live?.status ?? 'waiting') : 'waiting';
                const statusMeta = STATUS_LABEL[status];
                return (
                  <div
                    key={preset.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/75 border border-white/12 hover:border-sky-400/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-100">{preset.name}</span>
                        {hasPlayers ? (
                          <>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200">
                              <Users className="w-3 h-3" />
                              {activeCount}人
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-slate-300">
                              {scen.shortName} ({scen.yearLabel})
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-slate-300">
                              AI: {DIFF_LABEL[diff]}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/70 border border-white/10 text-slate-400">
                            空き（0人）
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {hasPlayers
                          ? `現在の設定：${scen.name}（${scen.yearLabel}）`
                          : preset.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleEnterServer(preset.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs transition-colors shrink-0 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>このサーバーに入る</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Inside Selected Server Room: Nation Picker & Lobby */
            <div className="space-y-4">
              {/* Room Status & Nickname */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded border font-medium ${
                      STATUS_LABEL[roomDoc?.status ?? 'waiting'].className
                    }`}
                  >
                    {STATUS_LABEL[roomDoc?.status ?? 'waiting'].label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                    <Users className="w-3.5 h-3.5 text-sky-300" />
                    {activePlayers.length}人参加中
                  </span>
                  {isHost ? (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200">
                      <Crown className="w-3 h-3" />
                      あなたがホスト
                    </span>
                  ) : !activePlayers.some((p) => p.uid === roomDoc?.hostUid) ? (
                    <button
                      type="button"
                      onClick={() => void handleClaimHost()}
                      className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200"
                    >
                      <Shield className="w-3 h-3" />
                      ホストを引き継ぐ
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-[11px] text-slate-400 shrink-0">表示名</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    onBlur={() => void handleSaveNickname()}
                    className="w-32 px-2 py-1 text-xs rounded-lg bg-slate-950/80 border border-white/15 text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Host Scenario/Difficulty controls while waiting */}
              {isHost && roomDoc?.status === 'waiting' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-900/55 border border-white/10">
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">シナリオ（ホスト設定）</div>
                    <div className="grid grid-cols-4 gap-1">
                      {SCENARIO_ORDER.map((sid) => (
                        <button
                          key={sid}
                          type="button"
                          onClick={() =>
                            void updateRoomSettings(selectedRoomId, {
                              scenario: sid,
                              difficulty: roomDoc.difficulty,
                            })
                          }
                          className={`py-1.5 text-[11px] rounded-md border transition-colors ${
                            roomDoc.scenario === sid
                              ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                              : 'bg-slate-950/50 text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {SCENARIOS[sid].shortName}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400 mb-1.5">AI難易度（未選択の国）</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            void updateRoomSettings(selectedRoomId, {
                              scenario: roomDoc.scenario,
                              difficulty: d,
                            })
                          }
                          className={`py-1.5 text-[11px] rounded-md border transition-colors ${
                            roomDoc.difficulty === d
                              ? 'bg-slate-100 text-slate-950 border-white font-semibold'
                              : 'bg-slate-950/50 text-slate-300 border-white/10 hover:text-white'
                          }`}
                        >
                          {DIFF_LABEL[d]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Active Players Strip */}
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">参加プレイヤー</div>
                <div className="flex flex-wrap gap-2">
                  {activePlayers.map((p) => {
                    const dName = currentScen.nationNameOverrides[p.nationId] ?? NATION_MAP[p.nationId]?.name ?? p.nationId;
                    const isMe = p.uid === user.uid;
                    return (
                      <div
                        key={p.uid}
                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                          isMe
                            ? 'bg-sky-500/15 border-sky-400/50 text-sky-100'
                            : 'bg-slate-900/75 border-white/10 text-slate-200'
                        }`}
                      >
                        <CountryBallIcon
                          flagId={p.nationId}
                          size={22}
                          mood="happy"
                          accessory={(p.accessory || null) as AccessoryId | null}
                        />
                        <span className="font-medium truncate max-w-[100px]">{p.displayName}</span>
                        <span className="text-[10px] text-slate-400">({dName})</span>
                        {p.uid === roomDoc?.hostUid ? (
                          <Crown className="w-3 h-3 text-amber-300" />
                        ) : p.ready ? (
                          <span className="text-[9.5px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
                            OK
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Nation Selection Grid */}
              <div>
                <div className="text-[11px] text-slate-400 mb-2">
                  担当する国を選択（{currentScen.shortName}・{currentScen.yearLabel}）
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {currentScen.playableNations.map((nid) => {
                    const n = NATION_MAP[nid];
                    if (!n) return null;
                    const taken = takenByOthers[nid];
                    const selected = (myPlayer?.nationId ?? chosenNationId) === nid;
                    const dName = currentScen.nationNameOverrides[nid] ?? n.name;
                    const trait = getNationTrait(nid);
                    return (
                      <button
                        key={nid}
                        type="button"
                        disabled={Boolean(taken)}
                        onClick={() => void handleSelectNation(nid)}
                        className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all ${
                          taken
                            ? 'bg-slate-950/60 border-white/5 opacity-55 cursor-not-allowed'
                            : selected
                            ? 'bg-sky-500/20 border-sky-400 shadow-sm'
                            : 'bg-slate-900/65 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <CountryBallIcon
                          flagId={nid}
                          size={30}
                          mood={taken ? 'calm' : selected ? 'happy' : 'calm'}
                          accessory={
                            taken
                              ? ((taken.accessory || null) as AccessoryId | null)
                              : getDisplayedAccessory(meta, nid)
                          }
                        />
                        <span className="text-[11px] font-medium text-slate-100 truncate max-w-full">
                          {dName}
                        </span>
                        {taken ? (
                          <span className="text-[9px] text-rose-300 truncate max-w-full">
                            {taken.displayName}
                          </span>
                        ) : (
                          <span
                            className={`text-[8.5px] leading-none px-1 py-0.5 rounded ${
                              POWER_TIER_LABEL[trait.tier].className
                            }`}
                          >
                            {POWER_TIER_LABEL[trait.tier].label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer inside room */}
        {selectedRoomId && user && roomDoc ? (
          <div className="px-5 py-3 border-t border-white/10 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleLeaveServer()}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            >
              部屋を出る
            </button>
            <div className="flex items-center gap-2">
              {roomDoc.status === 'finished' && isHost ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResetRoom()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>次の試合へリセット</span>
                </button>
              ) : null}

              {roomDoc.status === 'playing' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStartOrJoin()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>対戦に参戦する（途中参加）</span>
                </button>
              ) : isHost ? (
                <button
                  type="button"
                  disabled={busy || roomDoc.status === 'finished'}
                  onClick={() => void handleStartOrJoin()}
                  className="inline-flex items-center gap-1.5 px-6 py-2 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>全員で開戦する！</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleToggleReady()}
                  className={`px-5 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                    myPlayer?.ready
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                      : 'bg-sky-500 hover:bg-sky-400 border-sky-300 text-slate-950'
                  }`}
                >
                  {myPlayer?.ready ? '準備OK（ホスト開始待ち）' : '準備完了にする'}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
