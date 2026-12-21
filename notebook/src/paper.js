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
  g.fillStyle = '#ead9b3'; g.fillRect(0, 0, 440, 600);
  for (let i = 0; i < 26; i++) blot(g, Math.random() * 440, Math.random() * 600, 20 + Math.random() * 90, 'rgba(150,105,45,.09)');
  for (let i = 0; i < 40; i++) blot(g, Math.random() * 440, Math.random() * 600, 1 + Math.random() * 4, 'rgba(120,70,25,.3)');
  noise(g, 440, 600, 11000, '95,65,30', 0.16, 1);
  const v = g.createRadialGradient(220, 300, 200, 220, 300, 390);
  v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(115,72,28,.32)');
  g.fillStyle = v; g.fillRect(0, 0, 440, 600);
  return c;
}
function write(g, text, lines, x, y, gap, caret) {
  lines.forEach(([a, b], i) => g.fillText(text.slice(a, b), x, y + i * gap));
  if (caret == null) return;
  const i = lines.findLastIndex(([a]) => a <= caret);
  g.fillRect(x + g.measureText(text.slice(lines[i][0], caret)).width, y - 17 + i * gap, 1.5, 21);
}
function ink(g, list) {
  g.strokeStyle = '#3b2313'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round';
  for (const {pts} of list) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i] + 0.1, pts[i + 1]);
    g.stroke();
  }
}
export function drawPage(c, n, text, caret, notes, sel, strokes) {
  const g = c.getContext('2d');
  g.setTransform(2, 0, 0, 2, 0, 0);
  g.drawImage(c.grain ||= parchment(), 0, 0);
  g.fillStyle = 'rgba(110,85,60,.3)';
  for (let y = 83; y < 570; y += 28) g.fillRect(0, y, 440, 1);
  g.fillStyle = 'rgba(140,45,35,.38)';
  g.fillRect(inkLeft(n) - 12, 0, 1, 600); g.fillRect(inkLeft(n) - 9, 0, 1, 600);
  g.font = INK; g.fillStyle = '#3b2313';
  write(g, text, layout(text), inkLeft(n), 77, 28, sel ? null : caret);
  g.font = "16px 'IM Fell English'"; g.fillText(`~ ${n + 1} ~`, n % 2 ? 380 : 30, 586);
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
