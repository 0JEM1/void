import { showCharacterCreation } from './ui/characterCreation';
import './style.css';
import { startGame } from './ui/gameHud';
import type { SlotId } from './types/game';
import { getProfile } from './services/storage';
import { startBackground } from './ui/background';
import { openCredits } from './ui/credits';
import { $, click } from './ui/dom';
import { openLoad } from './ui/load';
import { openLobby } from './ui/lobby';
import { openSettings } from './ui/settings';
const app = $('#app');
const play = (id: SlotId) => startGame(app, id, showMenu);
const actions: Record<string, [string, () => void]> = {
  new: ['Start new game', showNewGame], load: ['Load game', () => openLoad(play)], lobby: ['Multiplayer', () => openLobby((id) => startGame(app, id, showMenu, true))],
  settings: ['Settings', openSettings], credits: ['Credits', () => openCredits()],
};
function showMenu() {
  app.innerHTML = `<h1 class="logo">VOID</h1><nav class="flex flex-col gap-2 w-64">${Object.entries(actions).map(([k, [label]]) => `<button class="btn" data-a="${k}">${label}</button>`).join('')}</nav>${getProfile().supporter ? '<p>Supporter, +10% XP</p>' : ''}`;
  click(app, '[data-a]', (el) => {
    actions[el.dataset.a!][1]();
    if (el.dataset.a === 'credits') document.querySelector('dialog')?.addEventListener('close', showMenu);
  });
  $('button', app).focus();
}
function showNewGame() {
  showCharacterCreation(app, showMenu, play);
}
function showTitle() {
  app.innerHTML = `<h1 class="logo">VOID</h1><button class="btn">Press any key or tap</button>`;
  const start = (e: Event) => { e.preventDefault(); removeEventListener('keydown', start); showMenu(); };
  addEventListener('keydown', start);
  $<HTMLButtonElement>('button', app).onclick = start;
}
addEventListener('keydown', (e) => {
  const buttons = [...app.querySelectorAll<HTMLButtonElement>('nav button')];
  const step = ['ArrowDown', 's'].includes(e.key) ? 1 : ['ArrowUp', 'w'].includes(e.key) ? -1 : 0;
  if (!step || !buttons.length || document.querySelector('dialog')) return;
  e.preventDefault();
  buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + step + buttons.length) % buttons.length].focus();
});
startBackground($<HTMLCanvasElement>('#bg'));
showTitle();
