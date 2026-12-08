import { SLOTS, type SaveData, type SlotId } from '../types/game';
import { createTestSave, deleteSave, getSave } from '../services/storage';
import { click, esc, modal } from './dom';
import { CLASSES, affinityBadge, classTitle } from '../data/creationData';
export function sheet(s: SaveData) {
  const x = s.stats;
  return `<p class="text-sm"><b>${esc(s.name)}</b>, ${esc(classTitle(s))}<br>
  Power: ${esc(s.dranaAffinity)}${s.elementalBranch ? ` (${esc(s.elementalBranch)})` : ''}<br>Weapon: ${esc(s.weapon ?? 'Not set')}. ${affinityBadge(s.mainClass, s.weapon)}<br>
  Subclass paths: ${CLASSES[s.mainClass].subclasses.join(', ')}. Hidden classes: ${esc(s.unlockedHiddenClasses.join(', ') || 'none discovered')}<br>
  Talents: ${esc(s.talents.join(', ') || 'None')}<br>HP ${x.health}, MP ${x.mana}, Aura ${x.aura}, STR ${x.strength}, SPD ${x.speed}, Mind ${x.mind}<br>
  ${esc(s.continent)}, ${esc(new Date(s.timestamp).toLocaleString())}${s.xpBoost ? '<br><b>+10% XP ("lol")</b>' : ''}</p>`;
}
export function openLoad(play: (id: SlotId) => void) {
  const { dialog, body } = modal('Load game');
  const draw = (note = '') => {
    body.innerHTML = SLOTS.map((id) => {
      const s = getSave(id);
      return `<section class="border border-violet-900 p-2"><h3>${id === 'quick' ? 'Quicksave' : `Slot ${id.slice(-1)}`}</h3>${s ? sheet(s) : '<p>Empty</p>'}
      <div class="flex gap-2 justify-center mt-2">${s ? `<button class="btn" data-load="${id}">Load</button><button class="btn" data-del="${id}">Delete</button>` : `<button class="btn" data-new="${id}">Generate test save</button>`}</div></section>`;
    }).join('') + `<p role="status">${esc(note)}</p>`;
    click(body, '[data-new]', (el) => { createTestSave(el.dataset.new as SlotId); draw(); });
    click(body, '[data-del]', (el) => { if (el.textContent === 'Delete') el.textContent = 'Confirm delete'; else { deleteSave(el.dataset.del as SlotId); draw(); } });
    click(body, '[data-load]', (el) => { dialog.close(); play(el.dataset.load as SlotId); });
  };
  draw();
}
