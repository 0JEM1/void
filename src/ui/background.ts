export function startBackground(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const dots = Array.from({ length: 70 }, (_, i) => ({ x: Math.random(), y: Math.random(), v: 0.01 + Math.random() * 0.03, rune: i % 9 === 0 }));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = (ms: number) => {
    if (document.body.classList.contains('game')) { requestAnimationFrame(frame); return; }
    const t = still ? 0 : ms / 1000;
    const w = (canvas.width = Math.ceil(innerWidth / 4)), h = (canvas.height = Math.ceil(innerHeight / 4));
    g.fillStyle = '#0d0b1a'; g.fillRect(0, 0, w, h);
    const r = Math.min(w, h) * 0.26;
    const disc = (size: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, h * 0.34, size, 0, 7); g.fill(); };
    disc(r + 3 + Math.sin(t), '#4b2a6b'); disc(r + 1, '#f09a4a'); disc(r, '#05040a');
    ['#231a3d', '#171129', '#0a0813'].forEach((c, layer) => {
      g.fillStyle = c;
      for (let x = 0; x < w; x += 2) {
        const p = x + t * (layer + 1) * 1.5;
        g.fillRect(x, Math.round(h * (0.68 + layer * 0.09) + Math.sin(p / 23) * 8 + Math.sin(p / 7 + layer) * 3), 2, h);
      }
    });
    for (const d of dots) {
      const y = ((((d.y - t * d.v) % 1) + 1) % 1) * h;
      const x = d.x * w + Math.sin(t + d.y * 20) * 3;
      g.fillStyle = d.rune ? '#6fd3c7' : '#f09a4a';
      g.fillRect(x, y, 1, d.rune ? 3 : 1);
      if (d.rune) g.fillRect(x - 1, y + 1, 3, 1);
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (still) addEventListener('resize', () => requestAnimationFrame(frame));
}
