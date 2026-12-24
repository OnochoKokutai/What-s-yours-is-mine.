import Peer, { type DataConnection } from 'peerjs';
import type {
  OnlineActionType,
  OnlineWorldSnapshot,
  ServerRoomId,
} from './onlineTypes';

export interface RtcSquadEvent {
  id: number;
  ownerId: string;
  fromId: string;
  toId: string;
  troops: number;
  speed: number;
  isReinforce: boolean;
  unitType?: string;
  unitTier?: number;
}

export interface RtcShellEvent {
  id: number;
  ownerId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetProvinceId: string;
  duration: number;
  kind: 'artillery' | 'nuke' | 'bomber';
  tier?: number;
}

export type RtcRealtimeEvent =
  | { kind: 'squad'; data: RtcSquadEvent }
  | { kind: 'shell'; data: RtcShellEvent };

export interface RtcActionPayload {
  nationId: string;
  matchId: string;
  type: OnlineActionType;
  provinceId: string;
  targetId: string;
  subType: string;
  ratio: number;
}

export type RtcPacket =
  | { t: 'state'; d: OnlineWorldSnapshot }
  | { t: 'squad'; d: RtcSquadEvent }
  | { t: 'shell'; d: RtcShellEvent }
  | { t: 'action'; d: RtcActionPayload }
  | { t: 'hello'; uid: string };

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function makeHostPeerId(
  roomId: ServerRoomId,
  matchId: string,
  hostUid: string
): string {
  const raw = `cbww-${roomId}-${matchId}-${hostUid.slice(0, 12)}`.toLowerCase();
  return raw.replace(/[^a-z0-9-]/g, '').slice(0, 60);
}

export class HostRtcMesh {
  private peer: Peer | null = null;
  private conns: Set<DataConnection> = new Set();
  private destroyed = false;
  private onPeerCountChange: (count: number) => void;
  private onAction: (action: RtcActionPayload) => void;
  private onGuestJoined: () => void;

  constructor(params: {
    hostPeerId: string;
    onPeerCountChange: (count: number) => void;
    onAction: (action: RtcActionPayload) => void;
    onGuestJoined: () => void;
  }) {
    this.onPeerCountChange = params.onPeerCountChange;
    this.onAction = params.onAction;
    this.onGuestJoined = params.onGuestJoined;

    try {
      const peer = new Peer(params.hostPeerId, {
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('connection', (conn) => {
        this.attachConnection(conn);
      });

      peer.on('disconnected', () => {
        if (!this.destroyed && this.peer && !this.peer.destroyed) {
          try {
            this.peer.reconnect();
          } catch {
            // Firestore fallback stays active
          }
        }
      });

      peer.on('error', () => {
        // Non-fatal: Firestore fallback keeps multiplayer working seamlessly
      });
    } catch {
      this.peer = null;
    }
  }

  private attachConnection(conn: DataConnection): void {
    const notify = () => {
      let open = 0;
      for (const c of this.conns) {
        if (c.open) open += 1;
      }
      this.onPeerCountChange(open);
    };

    conn.on('open', () => {
      if (this.destroyed) {
        conn.close();
        return;
      }
      this.conns.add(conn);
      notify();
      this.onGuestJoined();
    });

    conn.on('data', (raw) => {
      const pkt = raw as RtcPacket | null;
      if (!pkt || typeof pkt !== 'object') return;
      if (pkt.t === 'action' && pkt.d) {
        this.onAction(pkt.d);
      } else if (pkt.t === 'hello') {
        this.onGuestJoined();
      }
    });

    conn.on('close', () => {
      this.conns.delete(conn);
      notify();
    });

    conn.on('error', () => {
      this.conns.delete(conn);
      notify();
    });
  }

  public get connectedCount(): number {
    let open = 0;
    for (const c of this.conns) {
      if (c.open) open += 1;
    }
    return open;
  }

  public broadcast(packet: RtcPacket): void {
    if (this.destroyed || this.conns.size === 0) return;
    for (const conn of this.conns) {
      if (!conn.open) continue;
      try {
        conn.send(packet);
      } catch {
        // ignore transient send error on closing socket
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    for (const conn of this.conns) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.conns.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.onPeerCountChange(0);
  }
}

export class GuestRtcClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private hostPeerId: string;
  private myUid: string;
  private destroyed = false;
  private retryCount = 0;
  private retryTimer: number | null = null;
  private onConnectedChange: (connected: boolean) => void;
  private onPacket: (packet: RtcPacket) => void;

  constructor(params: {
    hostPeerId: string;
    myUid: string;
    onConnectedChange: (connected: boolean) => void;
    onPacket: (packet: RtcPacket) => void;
  }) {
    this.hostPeerId = params.hostPeerId;
    this.myUid = params.myUid;
    this.onConnectedChange = params.onConnectedChange;
    this.onPacket = params.onPacket;

    try {
      const peer = new Peer({
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('open', () => {
        if (!this.destroyed) {
          this.connectToHost();
        }
      });

      peer.on('error', () => {
        this.onConnectedChange(false);
        this.scheduleRetry();
      });

      peer.on('disconnected', () => {
        if (!this.destroyed && this.peer && !this.peer.destroyed) {
          try {
            this.peer.reconnect();
          } catch {
            this.scheduleRetry();
          }
        }
      });
    } catch {
      this.peer = null;
      this.onConnectedChange(false);
    }
  }

  private connectToHost(): void {
    if (this.destroyed || !this.peer || this.peer.destroyed) return;
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    try {
      const conn = this.peer.connect(this.hostPeerId, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        if (this.destroyed) {
          conn.close();
          return;
        }
        this.retryCount = 0;
        this.onConnectedChange(true);
        try {
          conn.send({ t: 'hello', uid: this.myUid } satisfies RtcPacket);
        } catch {
          // ignore
        }
      });

      conn.on('data', (raw) => {
        const pkt = raw as RtcPacket | null;
        if (!pkt || typeof pkt !== 'object') return;
        this.onPacket(pkt);
      });

      conn.on('close', () => {
        this.onConnectedChange(false);
        this.scheduleRetry();
      });

      conn.on('error', () => {
        this.onConnectedChange(false);
        this.scheduleRetry();
      });
    } catch {
      this.onConnectedChange(false);
      this.scheduleRetry();
    }
  }

  private scheduleRetry(): void {
    if (this.destroyed || this.retryTimer !== null || this.retryCount >= 6) return;
    const delay = Math.min(10000, 2200 + this.retryCount * 1500);
    this.retryCount += 1;
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (!this.destroyed && (!this.conn || !this.conn.open)) {
        this.connectToHost();
      }
    }, delay);
  }

  public get isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  public sendAction(action: RtcActionPayload): boolean {
    if (this.destroyed || !this.conn || !this.conn.open) return false;
    try {
      this.conn.send({ t: 'action', d: action } satisfies RtcPacket);
      return true;
    } catch {
      return false;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.onConnectedChange(false);
  }
}
