import { claimSupporter, getProfile } from '../services/storage';
import { click, modal } from './dom';
export function openCredits() {
  const { body } = modal('Credits');
  const draw = () => {
    const p = getProfile();
    body.innerHTML = `<p>VOID. Add your team's names here.</p>
    <p>${p.claimed.toLocaleString()} / 100,000 claimed (simulated)</p>
    <button class="btn w-full" ${p.supporter ? 'disabled' : ''}>${p.supporter ? '+10% permanent XP boost unlocked' : "Buy 'lol' Supporter Pack"}</button>
    <p class="text-sm opacity-70">Test purchase. No money is charged.</p>`;
    click(body, 'button', () => { claimSupporter(); draw(); });
  };
  draw();
}
