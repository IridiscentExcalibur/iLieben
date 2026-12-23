const meter = document.createElement('canvas').getContext('2d');
export const INK = "italic 21px 'IM Fell English'", NOTE = '21px Caveat', NW = 140, NH = 134;
export function layout(text, font = INK, wide = 344) {
  meter.font = font;
  const lines = []; let start = 0, space = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') { lines.push([start, i]); start = i + 1; continue; }
    if (text[i] === ' ') space = i;
    else if (meter.measureText(text.slice(start, i + 1)).width > wide) {
      const cut = space >= start ? space + 1 : i; lines.push([start, cut]); start = cut;
    }
  }
  lines.push([start, text.length]);
  return lines;
}
const inkLeft = n => n % 2 ? 58 : 42;
export function caretAt(text, n, x, y) {
  const lines = layout(text), [a, b] = lines[Math.max(0, Math.min(lines.length - 1, Math.floor((y - 56) / 28)))];
  const off = k => Math.abs(inkLeft(n) + meter.measureText(text.slice(a, k)).width - x);
  let best = a;
  for (let k = a; k <= b; k++) if (off(k) < off(best)) best = k;
  return best;
}
export function noise(g, w, h, count, rgb, alpha, size = 2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${rgb},${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}
function blot(g, x, y, r, color) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, color); f.addColorStop(1, 'transparent');
  g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function parchment() {
  const c = document.createElement('canvas'); c.width = 440; c.height = 600;
  const g = c.getContext('2d');
  g.fillStyle = '#f2e6c9'; g.fillRect(0, 0, 440, 600);
  const rnd = k => Math.random() * k;
  for (let i = 0; i < 7; i++) blot(g, rnd(440), rnd(600), 90 + rnd(120), 'rgba(150,105,45,.06)');
  // foxing: small ragged clusters that gather near the page edges
  for (let i = 0; i < 7; i++) {
    const x = i % 2 ? rnd(440) : (rnd(1) < 0.5 ? rnd(50) : 390 + rnd(50)), y = i % 2 ? 540 + rnd(60) : rnd(600);
    for (let k = 0; k < 9; k++) blot(g, x + rnd(12) - 6, y + rnd(12) - 6, 0.6 + rnd(1.8), 'rgba(125,70,20,.35)');
  }
  noise(g, 440, 600, 14000, '95,65,30', 0.14, 1);
  g.lineWidth = 0.5; g.strokeStyle = 'rgba(110,75,35,.16)';
  for (let i = 0; i < 900; i++) {
    const x = rnd(440), y = rnd(600);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(6) - 3, y + rnd(6) - 3, x + rnd(10) - 5, y + rnd(10) - 5); g.stroke();
  }
  const v = g.createRadialGradient(220, 300, 200, 220, 300, 390);
  v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(125,82,35,.2)');
  g.fillStyle = v; g.fillRect(0, 0, 440, 600);
  return c;
}
function write(g, text, lines, x, y, gap, caret) {
  lines.forEach(([a, b], i) => g.fillText(text.slice(a, b), x, y + i * gap));
  if (caret == null) return;
  const i = lines.findLastIndex(([a]) => a <= caret);
  g.fillRect(x + g.measureText(text.slice(lines[i][0], caret)).width, y - 17 + i * gap, 1.5, 21);
}
// shown only while the first page is blank, so the shortcuts have a home without a toolbar
function bookplate(g) {
  g.save(); g.textAlign = 'center'; g.fillStyle = g.strokeStyle = '#5a3a20';
  g.lineWidth = 1.5; g.strokeRect(100, 150, 240, 290); g.lineWidth = 0.5; g.strokeRect(106, 156, 228, 278);
  g.font = "italic 34px 'IM Fell English'"; g.fillText('Ex libris', 220, 208);
  g.fillRect(170, 224, 100, 0.75);
  g.font = "17px 'IM Fell English'";
  ['Click a page to write', 'Ctrl+N, a sticky note', 'Ctrl+D, draw or type', 'F1, everything else', 'Ctrl+B, leave the ribbon', 'Ctrl+G, open at the ribbon', 'Ctrl+W, close']
    .forEach((t, i) => g.fillText(t, 220, 260 + i * 26));
  g.restore();
}
export const INKS = ['#3b2313', '#1c2d57', '#74201c'];
function ink(g, list) {
  g.lineCap = 'round';
  for (const {pts, c = 0} of list) {
    g.strokeStyle = INKS[c];
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = [pts[i], pts[i + 1]], [a, b] = i ? [pts[i - 2], pts[i - 1]] : [x - 0.1, y];
      g.lineWidth = 0.8 + 2.4 * Math.abs(Math.sin(Math.atan2(y - b, x - a) + Math.PI / 4)); // broad-nib pen
      g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke();
    }
  }
}
export function drawPage(c, n, text, caret, notes, sel, strokes, meta) {
  const g = c.getContext('2d');
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.drawImage(c.grain ||= parchment(), 0, 0);
  g.fillStyle = 'rgba(110,85,60,.3)';
  for (let y = 83; y < 570; y += 28) g.fillRect(0, y, 440, 1);
  g.fillStyle = 'rgba(110,70,40,.45)';
  g.fillRect(28, 47, 384, 1.4); g.fillRect(28, 51, 384, 0.6);
  g.font = "italic 14px 'IM Fell English'";
  const date = n % 2 ? 292 : 42;
  g.fillText('Date', date, 38); g.fillRect(date + 32, 39, 86, 0.6);
  g.fillStyle = 'rgba(140,45,35,.38)';
  g.fillRect(inkLeft(n) - 12, 0, 1, 600); g.fillRect(inkLeft(n) - 9, 0, 1, 600);
  if (meta?.date) { g.font = '17px Caveat'; g.fillStyle = INKS[meta.ink ?? 0]; g.fillText(meta.date, date + 36, 37); }
  g.font = INK; g.fillStyle = INKS[meta?.ink ?? 0];
  write(g, text, layout(text), inkLeft(n), 81, 28, sel ? null : caret);
  g.font = "16px 'IM Fell English'"; g.textAlign = 'center'; g.fillText(`— ${n + 1} —`, 220, 588); g.textAlign = 'left';
  if (n === 0 && !text && caret == null && !notes.length && !strokes.length) bookplate(g);
  ink(g, strokes.filter(k => !k.note));
  for (const note of notes) {
    g.save();
    g.translate(note.x + NW / 2, note.y + NH / 2); g.rotate(note.tilt); g.translate(-NW / 2, -NH / 2);
    g.shadowColor = 'rgba(50,25,5,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 7;
    g.fillStyle = ['#e3c878', '#b9bd92', '#d3a18c'][note.color]; g.fillRect(0, 0, NW, NH);
    g.shadowColor = 'transparent';
    if (note.id === sel) { g.strokeStyle = '#6b2a1f'; g.lineWidth = 2; g.strokeRect(0, 0, NW, NH); }
    g.fillStyle = 'rgba(244,232,200,.7)'; g.fillRect(NW / 2 - 28, -9, 56, 18); // tape
    g.font = NOTE; g.fillStyle = '#35200f';
    write(g, note.text, layout(note.text, NOTE, NW - 22), 11, 33, 22, note.id === sel ? caret : null);
    if (note.id === sel) { g.font = "22px 'IM Fell English'"; g.fillText('×', NW - 18, 20); }
    g.beginPath(); g.rect(0, 0, NW, NH); g.clip();
    ink(g, strokes.filter(k => k.note === note.id));
    g.restore();
  }
}
