export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const click = (root: ParentNode, sel: string, fn: (el: HTMLElement) => void) =>
  root.querySelectorAll<HTMLElement>(sel).forEach((el) => (el.onclick = () => fn(el)));
export function modal(title: string) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h2 class="text-2xl mb-3">${title}</h2><div class="body space-y-3"></div><form method="dialog" class="mt-4 text-right"><button class="btn">Close</button></form>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return { dialog: d, body: $('.body', d) };
}
