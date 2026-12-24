/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  Crown,
  FastForward,
  Film,
  FolderOpen,
  Globe,
  GraduationCap,
  LogOut,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radiation,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { CommandPanel } from './components/CommandPanel';
import { CountryBallIcon } from './components/CountryBallIcon';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { StudyPanel, type LiveStudyTroopEntry } from './components/StudyPanel';
import { TimelapseModal } from './components/TimelapseModal';
import { WorldWarEngine } from './game/engine';
import { getStudyChapters, type StudyScenarioId } from './game/studyData';
import { auth } from './game/firebase';
import {
  ACCESSORIES,
  POWER_TIER_LABEL,
  SCENARIOS,
  SCENARIO_ORDER,
  getDisplayedAccessory,
  getNationTrait,
} from './game/gameContent';
import {
  claimRoomHost,
  deleteProcessedAction,
  finishRoomMatch,
  joinOrUpdatePlayer,
  leaveRoomPlayer,
  publishWorldSnapshot,
  resetRoomToLobby,
  sendPlayerHeartbeat,
  submitOnlineAction,
  subscribeRoom,
  subscribeRoomActions,
  subscribeRoomPlayers,
  subscribeRoomState,
} from './game/onlineService';
import {
  canViewSitePresence,
  registerPresenceHeartbeat,
  subscribeSitePresenceCount,
} from './game/presenceService';
import {
  GuestRtcClient,
  HostRtcMesh,
  makeHostPeerId,
} from './game/onlineRtc';
import type {
  OnlinePlayerDoc,
  OnlineRoomDoc,
  OnlineSessionInfo,
} from './game/onlineTypes';
import type { AccessoryId, CommandTab, Difficulty, HudSnapshot, ScenarioId } from './game/types';
import { NATION_MAP, PROVINCES, REGION_PRESETS } from './game/worldData';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '易しい',
  normal: '標準',
  hard: '難しい',
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WorldWarEngine | null>(null);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<CommandTab>('domestic');
  const [justSaved, setJustSaved] = useState(false);
  const [showTimelapse, setShowTimelapse] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showSaveSlots, setShowSaveSlots] = useState(false);
  const [showOnlineLobby, setShowOnlineLobby] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [onlineSession, setOnlineSession] = useState<OnlineSessionInfo | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomDoc | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerDoc[]>([]);
  const processedActionIdsRef = useRef<Set<string>>(new Set());
  const onlinePlayersRef = useRef<OnlinePlayerDoc[]>([]);
  const onlineRoomRef = useRef<OnlineRoomDoc | null>(null);
  const hostRtcRef = useRef<HostRtcMesh | null>(null);
  const guestRtcRef = useRef<GuestRtcClient | null>(null);
  const [studyMode, setStudyMode] = useState<{ scenario: StudyScenarioId; index: number } | null>(null);
  const [studyAutoPlay, setStudyAutoPlay] = useState(false);
  const [liveStudyTroops, setLiveStudyTroops] = useState<Record<string, LiveStudyTroopEntry>>({});
  const [showRespawnPicker, setShowRespawnPicker] = useState(false);
  const [respawnQuery, setRespawnQuery] = useState('');
  const [respawnBusy, setRespawnBusy] = useState(false);
  const [showOnlinePlayers, setShowOnlinePlayers] = useState(false);
  const onlinePlayersMenuRef = useRef<HTMLDivElement | null>(null);
  const [siteViewerCount, setSiteViewerCount] = useState<number>(1);

  const handleSave = (slot?: number) => {
    if (typeof slot !== 'number' && hud && hud.activeSaveSlot === null) {
      setShowSaveSlots(true);
      return;
    }
    const ok = engineRef.current?.saveGame(false, slot);
    if (ok) {
      setJustSaved(true);
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
      saveFeedbackTimerRef.current = window.setTimeout(() => {
        setJustSaved(false);
        saveFeedbackTimerRef.current = null;
      }, 1800);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new WorldWarEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.resize();
    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(canvas);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      engine.handleWheel(e.clientX, e.clientY, e.deltaY);
    };

    window.addEventListener('resize', onResize);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('wheel', onWheel);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, []);

  // Firebase Auth state listener (only affects online mode; solo needs no login)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    onlinePlayersRef.current = onlinePlayers;
  }, [onlinePlayers]);

  useEffect(() => {
    onlineRoomRef.current = onlineRoom;
  }, [onlineRoom]);

  useEffect(() => {
    return registerPresenceHeartbeat();
  }, []);

  const isPresenceViewer = authReady && canViewSitePresence(authUser);

  useEffect(() => {
    if (!isPresenceViewer) {
      setSiteViewerCount(1);
      return;
    }
    return subscribeSitePresenceCount((count) => {
      setSiteViewerCount(count);
    });
  }, [isPresenceViewer]);

  useEffect(() => {
    if (!showOnlinePlayers) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        onlinePlayersMenuRef.current &&
        !onlinePlayersMenuRef.current.contains(e.target as Node)
      ) {
        setShowOnlinePlayers(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowOnlinePlayers(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showOnlinePlayers]);

  const handleLeaveOnlineMatch = async () => {
    const current = onlineSession;
    const wasHost = Boolean(
      current && (onlineRoomRef.current?.hostUid === current.myUid || current.isHost)
    );
    const now = Date.now();
    const othersActive = current
      ? onlinePlayersRef.current.filter(
          (p) => p.uid !== current.myUid && p.isOnline && now - p.lastSeenMs < 45000
        ).length
      : 0;
    setOnlineSession(null);
    setOnlineRoom(null);
    setOnlinePlayers([]);
    setShowOnlinePlayers(false);
    processedActionIdsRef.current.clear();
    hostRtcRef.current?.destroy();
    hostRtcRef.current = null;
    guestRtcRef.current?.destroy();
    guestRtcRef.current = null;
    engineRef.current?.exitOnlineMode();
    if (current) {
      if (wasHost && othersActive === 0) {
        try {
          await resetRoomToLobby(current.roomId);
        } catch {
          // ignore reset error on exit
        }
      }
      try {
        await leaveRoomPlayer(current.roomId);
      } catch {
        // ignore leave cleanup error
      }
    }
  };

  const handleReselectSurvivingNation = async (nationId: string) => {
    const engine = engineRef.current;
    if (!engine || respawnBusy) return;
    setRespawnBusy(true);
    try {
      const ok = engine.switchPlayerNation(nationId);
      if (!ok) return;
      setShowRespawnPicker(false);
      setRespawnQuery('');
      if (onlineSession) {
        setOnlineSession((prev) => (prev ? { ...prev, myNationId: nationId } : prev));
        const me = onlinePlayersRef.current.find((p) => p.uid === onlineSession.myUid);
        const displayName =
          me?.displayName ||
          (typeof window !== 'undefined'
            ? window.localStorage.getItem('countryballs_online_name')
            : null) ||
          'プレイヤー';
        const accessory = hud ? getDisplayedAccessory(hud.meta, nationId) ?? '' : '';
        try {
          await joinOrUpdatePlayer(onlineSession.roomId, {
            displayName,
            nationId,
            accessory,
            ready: true,
          });
        } catch {
          // non-fatal sync retry on next heartbeat
        }
      }
    } finally {
      setRespawnBusy(false);
    }
  };

  const handleEnterOnlineGame = (
    session: OnlineSessionInfo,
    scenario: ScenarioId,
    difficulty: Difficulty
  ) => {
    processedActionIdsRef.current.clear();
    setStudyAutoPlay(false);
    setStudyMode(null);
    setShowOnlineLobby(false);
    setOnlineRoom(null);
    setOnlineSession(session);
    engineRef.current?.startOnlineGame({
      nationId: session.myNationId,
      scenario,
      difficulty,
      isHost: session.isHost,
      matchId: session.matchId,
      players: session.players,
      onLocalAction: (action) => {
        const sentRealtime = guestRtcRef.current?.sendAction({
          nationId: action.nationId,
          matchId: session.matchId,
          type: action.type,
          provinceId: action.provinceId,
          targetId: action.targetId,
          subType: action.subType,
          ratio: action.ratio,
        });
        if (!sentRealtime) {
          void submitOnlineAction(session.roomId, {
            nationId: action.nationId,
            matchId: session.matchId,
            type: action.type,
            provinceId: action.provinceId,
            targetId: action.targetId,
            subType: action.subType,
            ratio: action.ratio,
          });
        }
      },
      onMatchFinished: (winnerNationId, elapsedSeconds) => {
        void finishRoomMatch(session.roomId, winnerNationId, elapsedSeconds);
      },
      onRealtimeEvent: (ev) => {
        const mesh = hostRtcRef.current;
        if (!mesh || mesh.connectedCount === 0) return;
        if (ev.kind === 'squad') {
          mesh.broadcast({ t: 'squad', d: ev.data });
        } else {
          mesh.broadcast({ t: 'shell', d: ev.data });
        }
      },
    });
  };

  // Live room metadata & players subscription during active online match
  useEffect(() => {
    if (!onlineSession || !authUser) return;
    const { roomId } = onlineSession;
    const unsubRoom = subscribeRoom(roomId, (doc) => {
      setOnlineRoom(doc);
      if (doc) {
        setOnlineSession((prev) =>
          prev && prev.roomId === roomId
            ? {
                ...prev,
                isHost: doc.hostUid === authUser.uid,
                status: doc.status,
              }
            : prev
        );
      }
    });
    const unsubPlayers = subscribeRoomPlayers(roomId, (list) => {
      setOnlinePlayers(list);
      const mapped = list.map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        nationId: p.nationId,
        accessory: (p.accessory || null) as AccessoryId | null,
        isOnline: p.isOnline,
      }));
      const hostNow = onlineRoomRef.current
        ? onlineRoomRef.current.hostUid === authUser.uid
        : onlineSession.isHost;
      engineRef.current?.updateOnlinePlayers(mapped, hostNow);
    });
    const heartbeat = window.setInterval(() => {
      void sendPlayerHeartbeat(roomId);
    }, 20000);
    return () => {
      unsubRoom();
      unsubPlayers();
      window.clearInterval(heartbeat);
    };
  }, [onlineSession?.roomId, onlineSession?.matchId, authUser]);

  // Host authoritative sync (action listener + snapshot publishing) vs Guest snapshot receiver
  useEffect(() => {
    if (!onlineSession || !authUser) return;
    const { roomId, matchId, isHost } = onlineSession;
    const engine = engineRef.current;
    if (!engine) return;

    const currentMappedPlayers = onlinePlayersRef.current.map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      nationId: p.nationId,
      accessory: (p.accessory || null) as AccessoryId | null,
      isOnline: p.isOnline,
    }));
    if (currentMappedPlayers.length > 0) {
      engine.updateOnlinePlayers(currentMappedPlayers, isHost);
    } else {
      engine.updateOnlinePlayers(onlineSession.players, isHost);
    }

    if (isHost) {
      let lastDbPushAt = 0;
      const pushDbSnapshot = () => {
        const cur = engineRef.current;
        if (!cur) return;
        lastDbPushAt = Date.now();
        const snap = cur.exportOnlineSnapshot();
        void publishWorldSnapshot(roomId, { ...snap, hostUid: authUser.uid });
      };
      const pushRtcSnapshot = () => {
        const mesh = hostRtcRef.current;
        const cur = engineRef.current;
        if (!mesh || !cur || mesh.connectedCount === 0) return;
        const snap = cur.exportOnlineSnapshot();
        mesh.broadcast({ t: 'state', d: { ...snap, hostUid: authUser.uid } });
      };
      const pushFallbackSoon = () => {
        const mesh = hostRtcRef.current;
        if (mesh && mesh.connectedCount > 0) {
          pushRtcSnapshot();
          return;
        }
        if (Date.now() - lastDbPushAt >= 450) {
          pushDbSnapshot();
        }
      };

      const hostPeerId = makeHostPeerId(roomId, matchId, authUser.uid);
      const mesh = new HostRtcMesh({
        hostPeerId,
        onPeerCountChange: (count) => {
          engineRef.current?.setOnlineRealtimeConnected(count > 0);
        },
        onAction: (action) => {
          const cur = engineRef.current;
          if (!cur) return;
          cur.applyRemoteAction({
            id: `rtc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            uid: '',
            nationId: action.nationId,
            matchId: action.matchId,
            type: action.type,
            provinceId: action.provinceId,
            targetId: action.targetId,
            subType: action.subType,
            ratio: action.ratio,
          });
          if (action.type === 'sendSquad' || action.type === 'artillery' || action.type === 'nuke') {
            pushRtcSnapshot();
          }
        },
        onGuestJoined: () => {
          pushRtcSnapshot();
        },
      });
      hostRtcRef.current = mesh;

      pushDbSnapshot();
      // Fast 180ms WebRTC state broadcast (~5.5Hz, free & near-zero latency)
      const rtcTimer = window.setInterval(pushRtcSnapshot, 180);
      // Firestore backup snapshot: every 8s when P2P active (saves free quota), else every 1.5s fallback
      const snapTimer = window.setInterval(() => {
        const hasP2p = (hostRtcRef.current?.connectedCount ?? 0) > 0;
        if (hasP2p && Date.now() - lastDbPushAt < 8000) return;
        pushDbSnapshot();
      }, 1500);
      const unsubActions = subscribeRoomActions(roomId, matchId, (action) => {
        if (processedActionIdsRef.current.has(action.id)) return;
        processedActionIdsRef.current.add(action.id);
        engineRef.current?.applyRemoteAction(action);
        if (action.type === 'sendSquad' || action.type === 'artillery' || action.type === 'nuke') {
          pushFallbackSoon();
        }
        void deleteProcessedAction(roomId, action.id);
      });
      return () => {
        window.clearInterval(rtcTimer);
        window.clearInterval(snapTimer);
        unsubActions();
        mesh.destroy();
        if (hostRtcRef.current === mesh) hostRtcRef.current = null;
        engineRef.current?.setOnlineRealtimeConnected(false);
      };
    }

    const hostUid = onlineRoom?.hostUid;
    let client: GuestRtcClient | null = null;
    if (hostUid && hostUid !== authUser.uid) {
      const hostPeerId = makeHostPeerId(roomId, matchId, hostUid);
      client = new GuestRtcClient({
        hostPeerId,
        myUid: authUser.uid,
        onConnectedChange: (connected) => {
          engineRef.current?.setOnlineRealtimeConnected(connected);
        },
        onPacket: (pkt) => {
          const cur = engineRef.current;
          if (!cur) return;
          if (pkt.t === 'squad') {
            cur.applyRealtimeSquad(pkt.d);
          } else if (pkt.t === 'shell') {
            cur.applyRealtimeShell(pkt.d);
          } else if (pkt.t === 'state') {
            cur.applyOnlineSnapshot(pkt.d);
          }
        },
      });
      guestRtcRef.current = client;
    }

    const unsubState = subscribeRoomState(roomId, (snap) => {
      if (snap) {
        engineRef.current?.applyOnlineSnapshot(snap);
      }
    });
    const hostCheck = window.setInterval(() => {
      const room = onlineRoomRef.current;
      if (!room || room.hostUid === authUser.uid) return;
      const hostPlayer = onlinePlayersRef.current.find((p) => p.uid === room.hostUid);
      if (!hostPlayer || !hostPlayer.isOnline || Date.now() - hostPlayer.lastSeenMs > 38000) {
        void claimRoomHost(roomId);
      }
    }, 10000);
    return () => {
      unsubState();
      window.clearInterval(hostCheck);
      if (client) {
        client.destroy();
        if (guestRtcRef.current === client) guestRtcRef.current = null;
      }
      engineRef.current?.setOnlineRealtimeConnected(false);
    };
  }, [
    onlineSession?.roomId,
    onlineSession?.matchId,
    onlineSession?.isHost,
    onlineSession?.isHost ? 'self' : onlineRoom?.hostUid ?? '',
    authUser,
  ]);

  const handleOpenStudy = (scenario?: StudyScenarioId) => {
    const target: StudyScenarioId =
      scenario ?? (hud?.scenario === 'ww1' ? 'ww1' : 'ww2');
    const firstChapter = getStudyChapters(target)[0];
    setStudyAutoPlay(false);
    setStudyMode({ scenario: target, index: 0 });
    engineRef.current?.startStudyMode(target, firstChapter);
    setLiveStudyTroops(engineRef.current?.getStudyTroopSnapshot() ?? {});
  };

  const handleChangeStudyScenario = (scenario: StudyScenarioId) => {
    if (studyMode?.scenario === scenario) return;
    const firstChapter = getStudyChapters(scenario)[0];
    setStudyAutoPlay(false);
    setStudyMode({ scenario, index: 0 });
    engineRef.current?.applyStudyChapter(firstChapter, scenario);
    setLiveStudyTroops(engineRef.current?.getStudyTroopSnapshot() ?? {});
  };

  const handleSelectStudyChapter = (index: number) => {
    if (!studyMode) return;
    const list = getStudyChapters(studyMode.scenario);
    const clamped = Math.max(0, Math.min(list.length - 1, index));
    setStudyMode({ scenario: studyMode.scenario, index: clamped });
    engineRef.current?.applyStudyChapter(list[clamped], studyMode.scenario);
    setLiveStudyTroops(engineRef.current?.getStudyTroopSnapshot() ?? {});
  };

  const handleExitStudy = () => {
    setStudyAutoPlay(false);
    setStudyMode(null);
    setLiveStudyTroops({});
    engineRef.current?.exitStudyMode();
  };

  // Poll live Study Mode troop counts smoothly so StudyPanel numbers drop in sync with map battles
  useEffect(() => {
    if (!studyMode) return;
    const sync = () => {
      const snap = engineRef.current?.getStudyTroopSnapshot();
      if (snap) setLiveStudyTroops(snap);
    };
    sync();
    const timer = window.setInterval(sync, 180);
    return () => window.clearInterval(timer);
  }, [studyMode]);

  // Auto-advance chapters when studyAutoPlay is enabled
  useEffect(() => {
    if (!studyMode || !studyAutoPlay) return;
    const list = getStudyChapters(studyMode.scenario);
    if (studyMode.index >= list.length - 1) {
      setStudyAutoPlay(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextIdx = studyMode.index + 1;
      if (nextIdx < list.length) {
        setStudyMode({ scenario: studyMode.scenario, index: nextIdx });
        engineRef.current?.applyStudyChapter(list[nextIdx], studyMode.scenario);
        setLiveStudyTroops(engineRef.current?.getStudyTroopSnapshot() ?? {});
      } else {
        setStudyAutoPlay(false);
      }
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [studyMode, studyAutoPlay]);

  // Automatically switch to Diplomacy when selecting a foreign country
  useEffect(() => {
    if (studyMode) return;
    if (!hud?.selectedProvince || hud.state !== 'PLAYING') return;
    const isOwned = hud.selectedProvince.ownerId === hud.playerNationId;
    if (!isOwned && activeTab === 'domestic') {
      setActiveTab('diplomacy');
    }
  }, [hud?.selectedProvinceId, studyMode]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const engine = engineRef.current;
      if (!engine || !hud) return;
      if (studyMode) {
        const list = getStudyChapters(studyMode.scenario);
        if (e.key === 'ArrowRight' && studyMode.index < list.length - 1) {
          e.preventDefault();
          const nextIdx = studyMode.index + 1;
          setStudyMode({ scenario: studyMode.scenario, index: nextIdx });
          engine.applyStudyChapter(list[nextIdx], studyMode.scenario);
        } else if (e.key === 'ArrowLeft' && studyMode.index > 0) {
          e.preventDefault();
          const prevIdx = studyMode.index - 1;
          setStudyMode({ scenario: studyMode.scenario, index: prevIdx });
          engine.applyStudyChapter(list[prevIdx], studyMode.scenario);
        } else if (e.key === '+' || e.key === '=') {
          engine.zoomBy(1.25);
        } else if (e.key === '-') {
          engine.zoomBy(1 / 1.25);
        } else if (e.key === '0') {
          engine.resetCamera();
        }
        return;
      }
      if (e.key === ' ') {
        if (hud.state === 'PLAYING' || hud.state === 'PAUSED') {
          e.preventDefault();
          engine.togglePause();
        }
      } else if (e.key === '1') {
        engine.setSpeed(1);
      } else if (e.key === '2') {
        engine.setSpeed(2);
      } else if (e.key === '+' || e.key === '=') {
        engine.zoomBy(1.25);
      } else if (e.key === '-') {
        engine.zoomBy(1 / 1.25);
      } else if (e.key === '0') {
        engine.resetCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud, studyMode]);

  const studyChapters = studyMode ? getStudyChapters(studyMode.scenario) : null;
  const activeStudyChapter =
    studyMode && studyChapters ? studyChapters[studyMode.index] ?? studyChapters[0] : null;

  const playerDef = hud ? NATION_MAP[hud.playerNationId] : NATION_MAP['392'];
  const currentScen = hud ? SCENARIOS[hud.scenario] : SCENARIOS.modern;
  const playerDisplayName = hud
    ? currentScen.nationNameOverrides[hud.playerNationId] ?? playerDef.name
    : playerDef.name;
  const playerTrait = getNationTrait(playerDef.id);
  const defconStyle =
    !hud || hud.defcon === 5
      ? 'text-emerald-300 border-emerald-500/35 bg-emerald-500/12'
      : hud.defcon === 4
      ? 'text-sky-300 border-sky-400/35 bg-sky-500/12'
      : hud.defcon === 3
      ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
      : hud.defcon === 2
      ? 'text-orange-300 border-orange-400/45 bg-orange-500/18'
      : 'text-rose-200 border-rose-400/60 bg-rose-600/30 animate-pulse';

  return (
    <div className="h-screen min-h-[600px] w-full flex flex-col overflow-hidden bg-[#0c1828] text-slate-100 select-none">
      {/* Top Bar: Clean 3-zone header */}
      <header className="h-14 px-3 sm:px-5 flex items-center justify-between gap-4 border-b border-white/10 bg-[#0b1523] shrink-0 z-20">
        <button
          type="button"
          onClick={() => {
            if (studyMode) {
              handleExitStudy();
            } else if (onlineSession) {
              void handleLeaveOnlineMatch();
            } else {
              engineRef.current?.returnToTitle();
            }
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
        >
          <CountryBallIcon
            flagId={playerDef.id}
            size={30}
            accessory={getDisplayedAccessory(hud?.meta, playerDef.id)}
          />
          <span
            className="text-base sm:text-lg font-semibold tracking-wider text-slate-50"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Country Balls 世界大戦
          </span>
        </button>

        {studyMode && activeStudyChapter ? (
          <div className="hidden md:flex items-center gap-2.5 text-xs text-slate-200 whitespace-nowrap overflow-hidden">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-amber-200 font-semibold">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>学習モード · {studyMode.scenario === 'ww1' ? '第一次世界大戦' : '第二次世界大戦'}</span>
            </span>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">
              {activeStudyChapter.dateLabel}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-100 truncate max-w-[260px] lg:max-w-[360px]">
              {activeStudyChapter.title}
            </span>
          </div>
        ) : hud && hud.state !== 'TITLE_MENU' ? (
          <div className="hidden md:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap overflow-hidden">
            <span className="px-1.5 py-0.5 rounded bg-slate-800/80 border border-white/10 text-[10px] font-sans text-slate-300">
              {currentScen.yearLabel}
            </span>
            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${defconStyle}`}>
              DEFCON {hud.defcon}
            </span>
            <span
              title="世界緊張度（85%以上で宣戦正当化なしに即開戦可能）"
              className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                hud.worldTension >= 85
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  : hud.worldTension >= 60
                  ? 'bg-orange-500/18 border-orange-400/50 text-orange-200'
                  : hud.worldTension >= 35
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                  : 'bg-slate-800/80 border-white/10 text-slate-300'
              }`}
            >
              緊張 {hud.worldTension}%
            </span>
            <span>
              <span className="text-slate-400 font-sans mr-1">資金</span>
              <span className="text-amber-300 font-semibold">{hud.playerGold.toLocaleString()}</span>
              <span className="text-emerald-400/90 text-[11px] ml-1">+{hud.playerGoldRate}/s</span>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-400 font-sans mr-1">食料</span>
              <span className="text-emerald-300 font-semibold">{hud.playerFood.toLocaleString()}</span>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span title={`政治力 ${hud.playerPP}（+${hud.playerPPRate}/秒）`}>
              <span className="text-slate-400 font-sans mr-1">政治</span>
              <span className="text-violet-300 font-semibold">{hud.playerPP}</span>
              <span className="text-violet-300/80 text-[10px] ml-0.5">+{hud.playerPPRate}</span>
            </span>
            <span className="hidden xl:inline text-slate-700" aria-hidden="true">·</span>
            <span className="hidden xl:inline" title="安定度 / 戦争協力度">
              <span className="text-slate-400 font-sans mr-1">安定</span>
              <span className="text-emerald-300 font-semibold">{hud.playerStability}%</span>
              <span className="text-slate-500 mx-1">/</span>
              <span className="text-slate-400 font-sans mr-1">協力</span>
              <span className="text-orange-300 font-semibold">{hud.playerWarSupport}%</span>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>
              <span className="text-slate-400 font-sans mr-1">兵力</span>
              <span className="text-sky-300 font-semibold">{hud.playerTotalTroops}</span>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span
              title={
                onlineSession
                  ? `全領土制圧で勝利：自国 ${hud.playerProvinces}領 / 全${hud.conquestTarget}領`
                  : `自国 ${hud.playerProvinces}領 + 同盟 ${hud.alliedProvinces}領 / 目標 ${hud.conquestTarget}領`
              }
            >
              <span className="text-slate-400 font-sans mr-1">
                {onlineSession ? '制圧' : '陣営'}
              </span>
              <span className="text-emerald-200 font-semibold">
                {onlineSession
                  ? `${hud.playerProvinces}/${hud.conquestTarget}`
                  : `${hud.playerProvinces + hud.alliedProvinces}/${hud.conquestTarget}`}
              </span>
              {!onlineSession && hud.alliedProvinces > 0 ? (
                <span className="text-emerald-400/80 text-[10px] ml-1">
                  (自{hud.playerProvinces}+同{hud.alliedProvinces})
                </span>
              ) : (
                <span className="text-slate-500 text-[11px] ml-1">
                  {onlineSession ? '(全領)' : `(全${hud.totalProvinces})`}
                </span>
              )}
            </span>
          </div>
        ) : (
          <div className="hidden md:block text-xs text-slate-400 whitespace-nowrap">
            全{PROVINCES.length}か国の実在世界地図で学ぶ歴史学習・外交シミュレーション
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {!studyMode && hud && (hud.state === 'PLAYING' || hud.state === 'PAUSED') && !onlineSession ? (
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-white/10">
              <button
                type="button"
                onClick={() => engineRef.current?.setSpeed(0)}
                className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
                  hud.speed === 0 ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
                aria-label="一時停止"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setSpeed(1)}
                className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
                  hud.speed === 1 ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
                aria-label="通常速度"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setSpeed(2)}
                className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
                  hud.speed === 2 ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
                aria-label="倍速"
              >
                <FastForward className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {isPresenceViewer ? (
            <div
              title={`現在このサイトを${siteViewerCount}人が開いています（管理者のみ表示）`}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/12 border border-emerald-400/30 text-[11px] font-medium text-emerald-200 whitespace-nowrap shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono tabular-nums">{siteViewerCount}</span>
              <span className="hidden sm:inline text-emerald-300/90">人が閲覧中</span>
            </div>
          ) : null}

          {!studyMode ? (
            <button
              type="button"
              onClick={() => setShowAchievements(true)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-amber-300 hover:text-amber-200 hover:bg-slate-800/80 transition-colors"
              aria-label="実績・記録"
              title="実績図鑑・クリア記録"
            >
              <Trophy className="w-4 h-4" />
            </button>
          ) : null}

          {!studyMode && hud && hud.state !== 'TITLE_MENU' && hud.timelapseCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowTimelapse(true)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors"
              aria-label="タイムラプス再生"
              title="勢力図タイムラプス再生"
            >
              <Film className="w-4 h-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors"
            aria-label={hud?.muted ? '音声を有効にする' : '消音にする'}
          >
            {hud?.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {studyMode ? (
            <button
              type="button"
              onClick={handleExitStudy}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>タイトルへ戻る</span>
            </button>
          ) : onlineSession ? (
            <div className="flex items-center gap-1.5">
              <div ref={onlinePlayersMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowOnlinePlayers((prev) => !prev)}
                  title="参加プレイヤーと担当国の一覧を表示"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[11px] text-sky-100 whitespace-nowrap transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-sky-300" />
                  <span className="hidden sm:inline">{onlineSession.roomName}</span>
                  <span className="hidden sm:inline text-slate-400">·</span>
                  <Users className="w-3 h-3 text-sky-300" />
                  <span>{Math.max(1, onlinePlayers.length)}人</span>
                  {onlineSession.isHost ? (
                    <span className="hidden sm:inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                      <Crown className="w-3 h-3" />
                      ホスト
                    </span>
                  ) : null}
                  <ChevronDown
                    className={`w-3 h-3 text-sky-300 transition-transform ${
                      showOnlinePlayers ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showOnlinePlayers ? (
                  <div className="absolute right-0 mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl bg-slate-900/95 backdrop-blur-md border border-sky-400/35 shadow-2xl overflow-hidden z-50">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-slate-950/60">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-100">
                        <Users className="w-3.5 h-3.5 text-sky-300" />
                        <span>参加プレイヤー（{Math.max(1, onlinePlayers.length)}人）</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowOnlinePlayers(false)}
                        className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                        aria-label="閉じる"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                      {[...onlinePlayers]
                        .sort((a, b) => {
                          const aHost = a.uid === onlineRoom?.hostUid ? 1 : 0;
                          const bHost = b.uid === onlineRoom?.hostUid ? 1 : 0;
                          if (aHost !== bHost) return bHost - aHost;
                          const aMe = a.uid === onlineSession.myUid ? 1 : 0;
                          const bMe = b.uid === onlineSession.myUid ? 1 : 0;
                          if (aMe !== bMe) return bMe - aMe;
                          return a.joinedAtMs - b.joinedAtMs;
                        })
                        .map((pl) => {
                          const isMe = pl.uid === onlineSession.myUid;
                          const isHostPlayer = pl.uid === onlineRoom?.hostUid;
                          const scenId = onlineRoom?.scenario ?? hud?.scenario ?? 'modern';
                          const nationName =
                            SCENARIOS[scenId]?.nationNameOverrides[pl.nationId] ??
                            NATION_MAP[pl.nationId]?.name ??
                            pl.nationId;
                          const liveInfo = hud?.activeNations.find((an) => an.id === pl.nationId);
                          const isEliminated = liveInfo ? liveInfo.eliminated : false;
                          const status = !isMe && liveInfo ? liveInfo.status : null;
                          const statusMeta =
                            status === 'alliance'
                              ? { label: '同盟', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35' }
                              : status === 'war'
                              ? { label: '戦争', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/35' }
                              : status === 'nap'
                              ? { label: '不可侵', cls: 'bg-sky-500/20 text-sky-200 border-sky-400/35' }
                              : null;

                          return (
                            <button
                              key={pl.uid}
                              type="button"
                              onClick={() => {
                                engineRef.current?.selectProvinceById(pl.nationId, true);
                                setShowOnlinePlayers(false);
                              }}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-white/5 ${
                                isMe ? 'bg-sky-500/10' : ''
                              }`}
                            >
                              <CountryBallIcon
                                flagId={pl.nationId}
                                size={26}
                                mood={isEliminated ? 'hurt' : 'calm'}
                                accessory={
                                  pl.accessory && pl.accessory in ACCESSORIES
                                    ? (pl.accessory as AccessoryId)
                                    : null
                                }
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className="text-xs font-semibold text-white truncate max-w-[115px]">
                                    {pl.displayName || 'プレイヤー'}
                                  </span>
                                  {isHostPlayer ? (
                                    <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-semibold text-amber-200">
                                      <Crown className="w-2.5 h-2.5" />
                                      ホスト
                                    </span>
                                  ) : null}
                                  {isMe ? (
                                    <span className="px-1 py-0.2 rounded bg-sky-500/25 border border-sky-400/40 text-[9px] font-semibold text-sky-200">
                                      あなた
                                    </span>
                                  ) : null}
                                  {isEliminated ? (
                                    <span className="px-1 py-0.2 rounded bg-slate-600/40 border border-white/15 text-[9px] text-slate-300">
                                      脱落
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <span className="text-[11px] text-slate-300 truncate">
                                    {nationName}
                                  </span>
                                  {liveInfo && !isEliminated ? (
                                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                      {liveInfo.provinces}領 · {liveInfo.troops}兵
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              {statusMeta ? (
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold shrink-0 ${statusMeta.cls}`}
                                >
                                  {statusMeta.label}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                    </div>
                    <div className="px-3 py-1.5 border-t border-white/5 bg-slate-950/50 text-[10px] text-slate-400">
                      クリックするとその国の首都・領地へ移動します
                    </div>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void handleLeaveOnlineMatch()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>退出</span>
              </button>
            </div>
          ) : (
            <>
              {hud && (hud.state === 'PLAYING' || hud.state === 'PAUSED') ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSave()}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      justSaved
                        ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200'
                        : 'bg-slate-800/80 border-white/15 text-slate-100 hover:bg-slate-700/80'
                    }`}
                    title={
                      hud.activeSaveSlot !== null
                        ? `スロット ${hud.activeSaveSlot + 1} に保存（30秒ごとに自動セーブ）`
                        : '保存先スロットを選択'
                    }
                  >
                    {justSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                    <span>
                      {justSaved
                        ? '保存済'
                        : hud.activeSaveSlot !== null
                        ? `保存(${hud.activeSaveSlot + 1})`
                        : 'セーブ'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSaveSlots(true)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800/80 border border-white/15 text-slate-200 hover:text-white hover:bg-slate-700/80 transition-colors"
                    aria-label="セーブスロット一覧"
                    title={`セーブスロット管理（${hud.saveSlots.filter(Boolean).length}/${hud.saveSlots.length}枠使用中）`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}

              {hud && hud.state !== 'TITLE_MENU' ? (
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#C83E2B] hover:bg-[#b53523] text-white transition-colors whitespace-nowrap"
                >
                  やり直す
                </button>
              ) : null}
            </>
          )}
        </div>
      </header>

      {/* Mobile resource strip */}
      {studyMode && activeStudyChapter ? (
        <div className="md:hidden px-3 py-1.5 bg-[#101c2d] border-b border-white/10 flex items-center justify-between gap-2 text-[11px] shrink-0">
          <span className="font-mono tabular-nums text-amber-300 font-semibold shrink-0">
            {activeStudyChapter.dateLabel}
          </span>
          <span className="text-slate-100 truncate">{activeStudyChapter.title}</span>
          <span className="font-mono text-slate-400 shrink-0">
            {studyMode.index + 1}/{getStudyChapters(studyMode.scenario).length}
          </span>
        </div>
      ) : hud && hud.state !== 'TITLE_MENU' ? (
        <div className="md:hidden px-3 py-1.5 bg-[#101c2d] border-b border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums shrink-0">
          <span>
            <span className="text-slate-400 font-sans mr-1">資金</span>
            <span className="text-amber-300">{hud.playerGold}</span>
          </span>
          <span>
            <span className="text-slate-400 font-sans mr-1">食料</span>
            <span className="text-emerald-300">{hud.playerFood}</span>
          </span>
          <span>
            <span className="text-slate-400 font-sans mr-1">政治</span>
            <span className="text-violet-300">{hud.playerPP}</span>
          </span>
          <span>
            <span className="text-slate-400 font-sans mr-1">兵力</span>
            <span className="text-sky-300">{hud.playerTotalTroops}</span>
          </span>
          <span>
            <span className="text-slate-400 font-sans mr-0.5">緊張</span>
            <span
              className={
                hud.worldTension >= 85
                  ? 'text-rose-300'
                  : hud.worldTension >= 60
                  ? 'text-orange-300'
                  : 'text-amber-300'
              }
            >
              {hud.worldTension}%
            </span>
          </span>
          <span>
            <span className="text-slate-400 font-sans mr-0.5">
              {onlineSession ? '制圧' : '陣営'}
            </span>
            {onlineSession
              ? `${hud.playerProvinces}/${hud.conquestTarget}`
              : `${hud.playerProvinces + hud.alliedProvinces}/${hud.conquestTarget}`}
          </span>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        {/* Map Viewport */}
        <main className="flex-1 min-h-0 relative bg-[#0c1828] overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              engineRef.current?.handlePointerDown(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              engineRef.current?.handlePointerUp(e.clientX, e.clientY);
            }}
            className="w-full h-full touch-none cursor-grab active:cursor-grabbing block"
          />

          {/* Map Controls: Region Jump & Zoom */}
          {hud && hud.state !== 'TITLE_MENU' ? (
            <>
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0d1724]/82 backdrop-blur-sm border border-white/10">
                {REGION_PRESETS.map((reg) => (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => engineRef.current?.focusRegion(reg.lon, reg.lat, reg.zoom)}
                    className="px-2 py-1 text-[11px] font-medium rounded-md text-slate-200 hover:bg-slate-700/80 hover:text-white transition-colors whitespace-nowrap"
                  >
                    {reg.label}
                  </button>
                ))}
              </div>

              <div className="absolute top-3 right-3 flex flex-col gap-1 p-1 rounded-lg bg-[#0d1724]/82 backdrop-blur-sm border border-white/10">
                <button
                  type="button"
                  onClick={() => engineRef.current?.zoomBy(1.3)}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700/80 transition-colors"
                  aria-label="拡大"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.zoomBy(1 / 1.3)}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700/80 transition-colors"
                  aria-label="縮小"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.resetCamera()}
                  className="w-7 h-7 flex items-center justify-center rounded-md text-slate-200 hover:bg-slate-700/80 transition-colors"
                  aria-label="全体表示"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <div className="text-[9px] font-mono tabular-nums text-center text-slate-400 py-0.5">
                  {hud.zoom.toFixed(1)}×
                </div>
              </div>
            </>
          ) : null}

          {/* Incoming Nuclear Retaliation Alert */}
          {hud && hud.state !== 'TITLE_MENU' && hud.incomingNukeAlert ? (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-1.5 rounded-xl bg-rose-600/92 border border-rose-200/70 text-white text-xs font-bold shadow-xl animate-pulse whitespace-nowrap">
              <Radiation className="w-4 h-4" />
              <span>{hud.incomingNukeAlert}</span>
            </div>
          ) : null}

          {/* Active Random World Event Pill */}
          {hud && hud.state !== 'TITLE_MENU' && hud.activeEvent ? (
            <div
              className={`pointer-events-none absolute top-14 left-3 z-10 max-w-xs px-3 py-1.5 rounded-lg backdrop-blur-sm border text-[11px] shadow-md ${
                hud.activeEvent.tone === 'good'
                  ? 'bg-emerald-950/85 border-emerald-400/45 text-emerald-100'
                  : hud.activeEvent.tone === 'bad'
                  ? 'bg-rose-950/85 border-rose-400/45 text-rose-100'
                  : 'bg-slate-900/85 border-amber-400/40 text-amber-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span>🌍 {hud.activeEvent.title}</span>
                <span className="font-mono text-[10px] opacity-80">
                  {Math.ceil(hud.activeEvent.remaining)}s
                </span>
              </div>
              <div className="text-[10px] opacity-90 truncate">{hud.activeEvent.desc}</div>
            </div>
          ) : null}

          {/* Single-player Paused Badge */}
          {!studyMode && hud && hud.state === 'PAUSED' ? (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#101c2d]/92 backdrop-blur-sm border border-amber-400/50 shadow-xl">
              <Pause className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-xs font-semibold text-amber-100 whitespace-nowrap">
                一時停止中
              </span>
              <span className="hidden sm:inline text-[10px] text-slate-400 whitespace-nowrap">
                （Spaceで再開）
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold transition-colors whitespace-nowrap"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>再開</span>
              </button>
            </div>
          ) : null}

          {/* Achievement Unlocked Toast */}
          {hud && hud.latestAchievement ? (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#101c2d]/95 border border-amber-400/70 shadow-2xl">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <div className="text-[10px] text-amber-300 font-semibold leading-none">実績解除！</div>
                <div className="text-xs font-bold text-slate-50 mt-0.5">{hud.latestAchievement.title}</div>
              </div>
            </div>
          ) : null}

          {/* Live World News Bar */}
          {hud && hud.state !== 'TITLE_MENU' && hud.news.length > 0 ? (
            <div className="pointer-events-none absolute left-3 right-3 bottom-3 flex items-center justify-between gap-4 px-3 py-1.5 rounded-lg bg-[#0d1724]/82 backdrop-blur-sm border border-white/10 text-xs">
              <span
                className={`truncate ${
                  hud.news[0].tone === 'war'
                    ? 'text-rose-300'
                    : hud.news[0].tone === 'capture'
                    ? 'text-amber-300'
                    : hud.news[0].tone === 'peace'
                    ? 'text-emerald-300'
                    : 'text-slate-200'
                }`}
              >
                {hud.news[0].text}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                {formatTime(hud.elapsedSeconds)}
              </span>
            </div>
          ) : null}

          {/* TITLE MENU OVERLAY */}
          {hud && hud.state === 'TITLE_MENU' ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#091220]/64 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto">
              <div className="w-full max-w-3xl bg-[#101c2d]/94 border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl text-center my-auto">
                <p className="text-[11px] tracking-[0.22em] text-amber-300 mb-1">
                  全{PROVINCES.length}か国・WW1/WW2学習モード＆4時代シミュレーション
                </p>
                <h1
                  className="text-2xl sm:text-3xl font-bold tracking-wider text-slate-50 mb-2"
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                >
                  Country Balls 世界大戦
                </h1>

                {/* Scenario Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                  {SCENARIO_ORDER.map((sid) => {
                    const s = SCENARIOS[sid];
                    const active = hud.scenario === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => engineRef.current?.setScenario(sid)}
                        className={`p-2 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-amber-400/18 border-amber-400 shadow-sm'
                            : 'bg-slate-900/60 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-xs font-bold ${active ? 'text-amber-200' : 'text-slate-100'}`}>
                            {s.shortName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{s.yearLabel}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5">{s.name}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-300 mb-4 leading-snug">{currentScen.desc}</p>

                {/* Playable Nations with Power Tier Badges */}
                <div className="mb-3">
                  <div className="flex items-center justify-center gap-2 text-xs text-slate-300 mb-2">
                    <span>選択中：<strong className="text-slate-50">{playerDisplayName}</strong></span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${POWER_TIER_LABEL[playerTrait.tier].className}`}>
                      {POWER_TIER_LABEL[playerTrait.tier].label} · {playerTrait.title}
                    </span>
                    <span className="hidden sm:inline text-[10px] text-slate-400">({playerTrait.shortDesc})</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {currentScen.playableNations.map((nid) => {
                      const n = NATION_MAP[nid];
                      if (!n) return null;
                      const active = hud.playerNationId === n.id;
                      const trait = getNationTrait(n.id);
                      const dName = currentScen.nationNameOverrides[n.id] ?? n.name;
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => engineRef.current?.setPlayerNation(n.id)}
                          className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-xl border transition-all ${
                            active
                              ? 'bg-slate-800 border-amber-400 shadow-sm'
                              : 'bg-slate-900/60 border-white/10 hover:border-white/25'
                          }`}
                        >
                          <CountryBallIcon
                            flagId={n.id}
                            size={28}
                            mood={active ? 'happy' : 'calm'}
                            accessory={getDisplayedAccessory(hud.meta, n.id)}
                          />
                          <span className="text-[10px] font-medium text-slate-100 truncate max-w-full">
                            {dName}
                          </span>
                          <span className={`text-[8.5px] leading-none px-1 py-0.5 rounded ${POWER_TIER_LABEL[trait.tier].className}`}>
                            {POWER_TIER_LABEL[trait.tier].label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty & Achievements button row */}
                <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
                  <div className="inline-grid grid-cols-3 gap-1 p-1 bg-slate-950/60 border border-white/10 rounded-lg">
                    {(
                      [
                        ['easy', '易しい'],
                        ['normal', '標準'],
                        ['hard', '難しい'],
                      ] as Array<[Difficulty, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => engineRef.current?.setDifficulty(id)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          hud.difficulty === id
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAchievements(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/75 hover:bg-slate-800 border border-amber-400/35 text-xs text-amber-200 transition-colors"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      実績・装飾 ({Object.keys(hud.meta.unlockedAchievements).length}/12 ·{' '}
                      {Object.keys(hud.meta.unlockedAccessories).length}/{ACCESSORIES.length})
                    </span>
                  </button>
                </div>

                <div className="flex flex-col items-center gap-2.5">
                  {hud.saveInfo ? (
                    <div className="w-full max-w-lg flex items-center gap-2 p-2 rounded-xl bg-slate-900/75 border border-emerald-400/35">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.loadGame(hud.saveInfo?.slot)}
                        className="flex-1 flex items-center gap-3 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-left transition-all min-w-0"
                      >
                        <CountryBallIcon
                          flagId={hud.saveInfo.playerNationId}
                          size={30}
                          mood="happy"
                          accessory={getDisplayedAccessory(hud.meta, hud.saveInfo.playerNationId)}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold leading-tight truncate">
                            続きから再開［枠{hud.saveInfo.slot + 1}］（{SCENARIOS[hud.saveInfo.scenario]?.nationNameOverrides[hud.saveInfo.playerNationId] ?? NATION_MAP[hud.saveInfo.playerNationId]?.name ?? '国家'}）
                          </div>
                          <div className="text-[11px] text-emerald-100/90 font-mono tabular-nums truncate">
                            {SCENARIOS[hud.saveInfo.scenario]?.shortName ?? '現代'} · {hud.saveInfo.playerProvinces}領 · {formatTime(hud.saveInfo.elapsedSeconds)} ·{' '}
                            {DIFF_LABEL[hud.saveInfo.difficulty]} · {formatSavedAt(hud.saveInfo.savedAt)}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSaveSlots(true)}
                        className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-medium text-slate-100 transition-colors shrink-0 whitespace-nowrap"
                        title="セーブスロット一覧を開く"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-emerald-300" />
                        <span>
                          {hud.saveSlots.filter(Boolean).length}/{hud.saveSlots.length}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.deleteSave(hud.saveInfo?.slot)}
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors shrink-0"
                        aria-label="このセーブデータを削除"
                        title={`スロット ${hud.saveInfo.slot + 1} を削除`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startGame()}
                      className="px-8 py-2.5 text-sm font-semibold rounded-xl bg-[#C83E2B] hover:bg-[#b53523] active:scale-[0.98] text-white shadow-lg transition-all whitespace-nowrap"
                    >
                      1人で開始：{playerDisplayName}（{currentScen.shortName}）
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOnlineLobby(true)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 shadow-lg transition-all whitespace-nowrap"
                    >
                      <Globe className="w-4 h-4" />
                      <span>オンライン対戦（5サーバー）</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenStudy()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 shadow-lg transition-all whitespace-nowrap"
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>学習モード（WW1・WW2）</span>
                    </button>
                  </div>
                  {hud.stats.bestWinSeconds !== null ? (
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      最短統一記録 {formatTime(hud.stats.bestWinSeconds)}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* VICTORY / DEFEAT OVERLAY */}
          {hud && (hud.state === 'VICTORY' || hud.state === 'DEFEAT') ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#091220]/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-md bg-[#111e30] border border-white/15 rounded-2xl p-6 sm:p-8 text-center shadow-2xl">
                <CountryBallIcon
                  flagId={playerDef.id}
                  size={74}
                  mood={hud.state === 'VICTORY' ? 'happy' : 'hurt'}
                  accessory={getDisplayedAccessory(hud.meta, playerDef.id)}
                  className="mx-auto mb-3"
                />
                <p
                  className={`text-xs tracking-[0.2em] mb-1 ${
                    hud.state === 'VICTORY' ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {hud.state === 'VICTORY'
                    ? hud.victoryReason === 'coalition'
                      ? '同盟による世界統一'
                      : '世界制覇達成'
                    : '国家滅亡'}
                </p>
                <h2
                  className="text-3xl font-bold text-slate-50 mb-4"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {hud.state === 'VICTORY' ? '勝利！' : '敗北'}
                </h2>

                {hud.state === 'VICTORY' && hud.latestAccessory ? (
                  <div className="mb-4 px-3.5 py-2 rounded-xl bg-amber-500/18 border border-amber-400/55 text-xs text-amber-100">
                    <div className="font-bold text-amber-300">アクセサリ解放！</div>
                    <div className="mt-0.5">
                      「{hud.latestAccessory.name}」を手に入れました！
                    </div>
                  </div>
                ) : null}

                <dl className="grid grid-cols-2 gap-3 text-center mb-6 border-y border-white/10 py-4">
                  <div>
                    <dt className="text-[11px] text-slate-400">制圧地域</dt>
                    <dd className="text-lg font-mono tabular-nums text-slate-100">
                      {hud.stats.captures}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-400">撃破兵力</dt>
                    <dd className="text-lg font-mono tabular-nums text-slate-100">
                      {hud.stats.enemiesDefeated}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-400">結んだ同盟</dt>
                    <dd className="text-lg font-mono tabular-nums text-emerald-300">
                      {hud.stats.alliancesFormed}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-400">所要時間</dt>
                    <dd className="text-lg font-mono tabular-nums text-amber-300">
                      {formatTime(hud.elapsedSeconds)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
                  {hud.timelapseCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setShowTimelapse(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>勢力図タイムラプス</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setShowAchievements(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-amber-200 transition-colors"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    <span>実績・記録</span>
                  </button>
                </div>

                {onlineSession ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void handleLeaveOnlineMatch().then(() => setShowOnlineLobby(true));
                      }}
                      className="inline-flex items-center gap-2 px-7 py-2.5 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors"
                    >
                      <Globe className="w-4 h-4" />
                      <span>サーバー選択へ戻る</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLeaveOnlineMatch()}
                      className="block mx-auto mt-3 text-xs text-slate-300 hover:text-white transition-colors"
                    >
                      タイトルへ戻る
                    </button>
                  </>
                ) : (
                  <div className="space-y-2">
                    {hud.state === 'DEFEAT' &&
                    hud.activeNations.some((n) => !n.eliminated && n.provinces > 0) ? (
                      <button
                        type="button"
                        onClick={() => setShowRespawnPicker(true)}
                        className="inline-flex items-center gap-2 px-7 py-2.5 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors"
                      >
                        <Globe className="w-4 h-4" />
                        <span>残っている国を選んで続行</span>
                      </button>
                    ) : null}
                    <div>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.startGame()}
                        className="inline-flex items-center gap-2 px-7 py-2.5 text-sm font-semibold rounded-xl bg-[#C83E2B] hover:bg-[#b53523] text-white transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>もう一度プレイ</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRespawnPicker(false);
                        engineRef.current?.returnToTitle();
                      }}
                      className="block mx-auto mt-1 text-xs text-slate-300 hover:text-white transition-colors"
                    >
                      時代・国を選び直す
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* SURVIVING NATION RESELECT OVERLAY (Online elimination OR Single-player continue) */}
          {(() => {
            const isOnlineEliminated = Boolean(
              onlineSession &&
                onlineRoom?.status !== 'finished' &&
                hud &&
                hud.state === 'PLAYING' &&
                hud.playerProvinces === 0
            );
            const open = Boolean(hud && !studyMode && (isOnlineEliminated || showRespawnPicker));
            if (!open || !hud) return null;

            const now = Date.now();
            const takenByOthers = new Set(
              onlineSession
                ? onlinePlayers
                    .filter(
                      (p) =>
                        p.uid !== onlineSession.myUid &&
                        p.isOnline &&
                        now - p.lastSeenMs < 45000
                    )
                    .map((p) => p.nationId)
                : []
            );
            const q = respawnQuery.trim().toLowerCase();
            const surviving = hud.activeNations
              .filter((n) => !n.eliminated && n.provinces > 0)
              .filter((n) => !q || n.name.toLowerCase().includes(q))
              .sort((a, b) => b.provinces - a.provinces || b.troops - a.troops);

            return (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#091220]/82 backdrop-blur-sm p-4">
                <div className="w-full max-w-2xl bg-[#101c2d] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[84vh]">
                  <div className="px-5 py-4 border-b border-white/10 text-center space-y-1">
                    <p className="text-[11px] tracking-[0.2em] text-rose-400 font-semibold">
                      国家滅亡
                    </p>
                    <h2 className="text-lg font-bold text-slate-50">
                      残っている国を選んで再参戦
                    </h2>
                    <p className="text-xs text-slate-400">
                      滅亡した国は表示されません（生存 {surviving.length}か国）
                    </p>
                  </div>

                  <div className="px-5 py-3 border-b border-white/10">
                    <input
                      type="text"
                      value={respawnQuery}
                      onChange={(e) => setRespawnQuery(e.target.value)}
                      placeholder="国名で検索..."
                      className="w-full px-3 py-2 rounded-lg bg-slate-950/70 border border-white/15 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="p-4 overflow-y-auto flex-1 min-h-0">
                    {surviving.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        該当する生存国がありません
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {surviving.map((n) => {
                          const isTaken = takenByOthers.has(n.id);
                          return (
                            <button
                              key={n.id}
                              type="button"
                              disabled={isTaken || respawnBusy}
                              onClick={() => void handleReselectSurvivingNation(n.id)}
                              className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                                isTaken
                                  ? 'bg-slate-900/40 border-white/5 opacity-45 cursor-not-allowed'
                                  : 'bg-slate-900/75 border-white/12 hover:border-sky-400 hover:bg-slate-800/80'
                              }`}
                            >
                              <CountryBallIcon flagId={n.id} size={28} mood="calm" />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-100 truncate">
                                  {n.name}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                                  {isTaken ? '操作中' : `${n.provinces}領 · 兵${n.troops}`}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-2 bg-[#0d1827]">
                    {onlineSession ? (
                      <button
                        type="button"
                        onClick={() => void handleLeaveOnlineMatch()}
                        className="px-4 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        退出してタイトルへ
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowRespawnPicker(false)}
                        className="px-4 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        戻る
                      </button>
                    )}
                    <span className="text-[10px] text-slate-500">
                      {onlineSession ? '対戦は全166領制圧まで続きます' : '選んだ国で続きからプレイ'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ONLINE MATCH FINISHED OVERLAY (for guests when host declares match end) */}
          {onlineSession && onlineRoom?.status === 'finished' && hud && hud.state !== 'VICTORY' && hud.state !== 'DEFEAT' ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#091220]/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-md bg-[#111e30] border border-white/15 rounded-2xl p-6 text-center shadow-2xl space-y-4">
                <CountryBallIcon
                  flagId={onlineRoom.winnerNationId || playerDef.id}
                  size={68}
                  mood="happy"
                />
                <div>
                  <p className="text-xs tracking-[0.2em] text-amber-300 mb-1">オンライン対戦終了</p>
                  <h2 className="text-2xl font-bold text-slate-50">
                    {(SCENARIOS[onlineRoom.scenario]?.nationNameOverrides[onlineRoom.winnerNationId] ??
                      NATION_MAP[onlineRoom.winnerNationId]?.name ??
                      '不明')}{' '}
                    の勝利！
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleLeaveOnlineMatch().then(() => setShowOnlineLobby(true));
                  }}
                  className="px-6 py-2.5 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors"
                >
                  サーバー選択へ戻る
                </button>
              </div>
            </div>
          ) : null}
        </main>

        {/* Command / Study Panel */}
        {studyMode && studyChapters ? (
          <StudyPanel
            scenario={studyMode.scenario}
            chapterIndex={studyMode.index}
            chapters={studyChapters}
            liveTroops={liveStudyTroops}
            autoPlay={studyAutoPlay}
            onChangeScenario={handleChangeStudyScenario}
            onSelectChapter={handleSelectStudyChapter}
            onReplay={() => {
              engineRef.current?.replayStudyChapter();
              setLiveStudyTroops(engineRef.current?.getStudyTroopSnapshot() ?? {});
            }}
            onToggleAutoPlay={() => setStudyAutoPlay((prev) => !prev)}
            onExit={handleExitStudy}
          />
        ) : hud &&
          hud.state !== 'TITLE_MENU' &&
          hud.state !== 'PAUSED' &&
          !showRespawnPicker &&
          !(onlineSession && hud.playerProvinces === 0) ? (
          <CommandPanel
            hud={hud}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            engineRef={engineRef}
          />
        ) : null}
      </div>

      {/* Modals */}
      {showTimelapse && hud && engineRef.current ? (
        <TimelapseModal
          frames={engineRef.current.getTimelapseFrames()}
          scenario={hud.scenario}
          onClose={() => setShowTimelapse(false)}
        />
      ) : null}

      {showAchievements && hud ? (
        <AchievementsModal
          meta={hud.meta}
          currentNationId={hud.playerNationId}
          currentNationName={playerDisplayName}
          onEquipAccessory={(nationId, accessory) => {
            engineRef.current?.setEquippedAccessory(nationId, accessory);
          }}
          onClose={() => setShowAchievements(false)}
        />
      ) : null}

      {showSaveSlots && hud ? (
        <SaveSlotsModal
          slots={hud.saveSlots}
          activeSlot={hud.activeSaveSlot}
          canSave={hud.state === 'PLAYING' || hud.state === 'PAUSED'}
          onSaveSlot={(slot) => {
            handleSave(slot);
          }}
          onLoadSlot={(slot) => {
            const ok = engineRef.current?.loadGame(slot);
            if (ok) setShowSaveSlots(false);
          }}
          onDeleteSlot={(slot) => {
            engineRef.current?.deleteSave(slot);
          }}
          onClose={() => setShowSaveSlots(false)}
        />
      ) : null}
      {showOnlineLobby && hud ? (
        <ErrorBoundary
          fallbackTitle="オンラインロビー接続エラー"
          onReset={() => setShowOnlineLobby(false)}
        >
          <OnlineLobbyModal
            user={authUser}
            authReady={authReady}
            meta={hud.meta}
            onEnterOnlineGame={handleEnterOnlineGame}
            onClose={() => setShowOnlineLobby(false)}
          />
        </ErrorBoundary>
      ) : null}
    </div>
  );
}
