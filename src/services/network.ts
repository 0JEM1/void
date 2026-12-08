import type { CoopHit, PlayerState, Room, SaveData } from '../types/game';
export type NetEvent =
  | { type: 'welcome'; id: string; room: Room } | { type: 'room'; room: Room } | { type: 'state'; id: string; state: PlayerState }
  | { type: 'hit'; hit: CoopHit } | { type: 'chat'; name: string; text: string } | { type: 'error'; message: string } | { type: 'launch' };
export type NetMessage =
  | { type: 'host' | 'join'; name: string; code?: string; state: PlayerState } | { type: 'leave' | 'launch' }
  | { type: 'state'; state: PlayerState } | { type: 'hit'; hit: CoopHit } | { type: 'chat'; text: string };
export const toState = (s: SaveData, live: Partial<PlayerState> = {}): PlayerState => ({
  race: `Human [${s.subClass ?? s.mainClass}]`, level: s.level, weapon: s.weapon ?? 'Unarmed', zoneId: s.currentZoneId, x: s.position.x, y: s.position.y,
  hp: s.currentHp, maxHp: s.stats.health, mode: 'Aura', air: false, attacking: false, ...live,
});
const url = import.meta.env.VITE_WS_URL as string | undefined;
class Network {
  readonly online = !!url;
  room: Room | null = null;
  id = '';
  private ws?: WebSocket;
  private listeners = new Set<(e: NetEvent) => void>();
  on(fn: (e: NetEvent) => void) { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private emit(e: NetEvent) {
    if (e.type === 'welcome') this.id = e.id;
    if (e.type === 'welcome' || e.type === 'room') this.room = e.room;
    if (e.type === 'state') { const p = this.room?.players.find((x) => x.id === e.id); if (p) Object.assign(p, e.state); }
    this.listeners.forEach((fn) => fn(e));
  }
  connect(name: string, code: string | null, state: PlayerState) {
    this.leave();
    if (!url) {
      if (code) return this.emit({ type: 'error', message: 'Joining needs a server. See the README.' });
      return this.emit({ type: 'welcome', id: 'me', room: { code: 'SOLO', hostId: 'me', launched: false, players: [{ ...state, id: 'me', name }] } });
    }
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { return this.emit({ type: 'error', message: 'The server address is invalid.' }); }
    this.ws = ws;
    ws.onopen = () => this.send(code ? { type: 'join', name, code, state } : { type: 'host', name, state });
    ws.onmessage = (m) => {
      let e: NetEvent;
      try { e = JSON.parse(m.data) as NetEvent; } catch { return; }
      this.emit(e);
    };
    ws.onclose = () => { if (this.ws === ws) { this.leave(); this.emit({ type: 'error', message: 'Disconnected from the server.' }); } };
  }
  send(msg: NetMessage) {
    if (!url) { if (msg.type === 'launch') this.emit({ type: 'launch' }); return; }
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }
  leave() {
    const ws = this.ws;
    this.send({ type: 'leave' });
    this.ws = undefined; this.room = null;
    ws?.close();
  }
}
export const net = new Network();
