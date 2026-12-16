import { WebSocketServer } from 'ws';
import { randomUUID } from 'node:crypto';
const rooms = new Map();
const wss = new WebSocketServer({ port: Number(process.env.PORT) || 8080, maxPayload: 2048 });
const str = (v, n = 32) => String(v ?? '').slice(0, n);
const num = (v) => (Number.isFinite(v) ? v : 0);
const clean = (p = {}) => ({ race: str(p?.race), level: num(p?.level), weapon: str(p?.weapon), zoneId: str(p?.zoneId), x: num(p?.x), y: num(p?.y), hp: num(p?.hp), maxHp: num(p?.maxHp), mode: p?.mode === 'Flowing' ? 'Flowing' : 'Aura', air: !!p?.air, attacking: !!p?.attacking });
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
const view = (r) => ({ code: r.code, hostId: r.hostId, launched: r.launched, players: [...r.clients.values()] });
const relay = (r, msg, except) => r.clients.forEach((_, ws) => ws !== except && send(ws, msg));

wss.on('connection', (ws) => {
  let room, me;
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  const leave = () => {
    if (!room) return;
    room.clients.delete(ws);
    if (!room.clients.size) rooms.delete(room.code);
    else {
      if (room.hostId === me.id) room.hostId = room.clients.values().next().value.id;
      relay(room, { type: 'room', room: view(room) });
    }
    room = undefined;
  };
  ws.on('error', () => {});
  ws.on('close', leave);
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (!room && (m.type === 'host' || m.type === 'join')) {
      const host = m.type === 'host';
      const r = host ? { code: randomUUID().slice(0, 6).toUpperCase(), launched: false, clients: new Map() } : rooms.get(str(m.code).toUpperCase());
      if (!r || r.clients.size >= 8) return send(ws, { type: 'error', message: r ? 'Room is full.' : 'Room not found.' });
      room = r;
      me = { ...clean(m.state), id: randomUUID(), name: str(m.name, 16) || 'Player' };
      if (host) { r.hostId = me.id; rooms.set(r.code, r); }
      r.clients.set(ws, me);
      send(ws, { type: 'welcome', id: me.id, room: view(r) });
      return relay(r, { type: 'room', room: view(r) }, ws);
    }
    if (!room) return;
    if (m.type === 'leave') leave();
    else if (m.type === 'launch' && room.hostId === me.id) { room.launched = true; relay(room, { type: 'launch' }); }
    else if (m.type === 'state') { Object.assign(me, clean(m.state)); relay(room, { type: 'state', id: me.id, state: clean(me) }, ws); }
    else if (m.type === 'chat') relay(room, { type: 'chat', name: me.name, text: str(m.text, 120) }, ws);
    else if (m.type === 'hit') {
      const h = m.hit ?? {};
      relay(room, { type: 'hit', hit: { zoneId: str(h.zoneId), foe: str(h.foe, 48), hp: num(h.hp), damage: Math.max(0, num(h.damage)), posture: num(h.posture), stagger: Math.min(3, num(h.stagger)), by: me.name, lvl: me.level } }, ws);
    }
  });
});
setInterval(() => wss.clients.forEach((ws) => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 30000);
