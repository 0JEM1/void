import { net, toState } from '../services/network';
import { getProfile, getSave, saveProfile } from '../services/storage';
import { SLOTS, type SlotId } from '../types/game';
import { $, click, esc, modal } from './dom';
import { classTitle } from '../data/creationData';
export function openLobby(start: (slot: SlotId) => void) {
  const { dialog, body } = modal('Friends lobby');
  const filled = SLOTS.filter((id) => getSave(id));
  if (!filled.length) { body.innerHTML = '<p>Create a character first, then bring them here.</p>'; return; }
  const label = (id: SlotId) => { const s = getSave(id)!; return `${id === 'quick' ? 'Quicksave' : `Slot ${id.slice(-1)}`}: ${s.name}, ${classTitle(s)}, ${s.weapon ?? 'Unarmed'}`; };
  body.innerHTML = `<select id="slot" class="btn w-full" aria-label="Character">${filled.map((id) => `<option value="${id}">${esc(label(id))}</option>`).join('')}</select>
  <input id="name" maxlength="16" placeholder="Display name" value="${esc(getProfile().displayName)}">
  <button class="btn w-full" data-go="host">Host a room</button>
  <input id="code" maxlength="6" placeholder="Friend's room code">
  <button class="btn w-full" data-go="join">Join room</button>
  <div role="status">${net.online ? '' : 'No server set: you can host a solo preview.'}</div>`;
  const slot = $<HTMLSelectElement>('#slot', body), status = $('[role=status]', body);
  let launched = false;
  const render = () => {
    const room = net.room;
    if (!room) return;
    status.innerHTML = `<p class="text-3xl select-all">${esc(room.code)}</p>${room.players.map((p) => `<p>${esc(p.name)}${p.id === room.hostId ? ' (host)' : ''}: level ${esc(p.level)} ${esc(p.race)}, ${esc(p.weapon)}</p>`).join('')}${room.hostId === net.id ? '<button class="btn w-full" id="enter">Enter World Together</button>' : '<p>Waiting for the host to start.</p>'}`;
    click(status, '#enter', () => net.send({ type: 'launch' }));
  };
  const go = () => { if (launched) return; launched = true; dialog.close(); start(slot.value as SlotId); };
  const off = net.on((e) => {
    if (e.type === 'error') { status.textContent = e.message; slot.disabled = false; }
    if (e.type === 'room') render();
    if (e.type === 'welcome') { slot.disabled = true; if (e.room.launched) go(); else render(); }
    if (e.type === 'launch') go();
  });
  click(body, '[data-go]', (el) => {
    const name = $<HTMLInputElement>('#name', body).value.trim();
    const code = el.dataset.go === 'join' ? $<HTMLInputElement>('#code', body).value.trim().toUpperCase() : null;
    if (!name || code === '') { status.textContent = !name ? 'Enter a display name.' : 'Enter a room code.'; return; }
    saveProfile({ ...getProfile(), displayName: name });
    status.textContent = 'Connecting…';
    net.connect(name, code, toState(getSave(slot.value as SlotId)!));
  });
  dialog.addEventListener('close', () => { off(); if (!launched) net.leave(); });
}
