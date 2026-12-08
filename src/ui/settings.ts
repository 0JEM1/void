import type { Settings } from '../types/game';
import { getSettings, saveSettings } from '../services/storage';
import { modal } from './dom';
export function openSettings() {
  const { body } = modal('Settings');
  const s = getSettings();
  const select = (key: string, label: string, opts: [string, string][], val: string) =>
    `<label class="flex justify-between items-center gap-3">${label}<select name="${key}" class="btn">${opts.map(([v, t]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const range = (key: 'master' | 'music' | 'sfx', label: string) =>
    `<label class="flex justify-between gap-3">${label}<input type="range" name="${key}" min="0" max="100" value="${s[key]}"></label>`;
  body.innerHTML = select('levelMode', 'Level-up mode', [['manual', 'Manual'], ['automatic', 'Automatic']], s.levelMode)
    + select('combatLog', 'Combat and event log', [['true', 'Enabled'], ['false', 'Disabled']], String(s.combatLog))
    + range('master', 'Master volume') + range('music', 'Music') + range('sfx', 'Sound effects')
    + `<label class="flex justify-between">Mute all<input type="checkbox" name="muted" ${s.muted ? 'checked' : ''}></label>`
    + select('dpad', 'Controls', [['false', 'WASD + mouse'], ['true', 'On-screen D-pad']], String(s.dpad));
  body.oninput = () => {
    const v = (n: string) => body.querySelector<HTMLInputElement>(`[name=${n}]`)!;
    saveSettings({ levelMode: v('levelMode').value as Settings['levelMode'], combatLog: v('combatLog').value === 'true',
      master: +v('master').value, music: +v('music').value, sfx: +v('sfx').value, muted: v('muted').checked, dpad: v('dpad').value === 'true' });
  };
}
