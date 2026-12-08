import { modal } from './dom';
export function openCredits() {
  modal('Credits').body.innerHTML = '<p>VOID. Add your team’s names here.</p>';
}
