import {useEffect, useRef, useState} from 'react';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {rustle} from './sound.js';
import {createBook} from './book3d.js';
import {layout, caretAt, NOTE, NW, NH, INKS} from './paper.js';

const today = () => new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
// a page is dated the first time it is written or drawn on
const stamp = (b, n) => ({...b.meta, [n]: b.meta[n]?.date ? b.meta[n] : {ink: b.ink, ...b.meta[n], date: today()}});
const COUNT = 96, KEY = 'notebook';

function load() {
  const fresh = {pages: Array(COUNT).fill(''), s: 0, mark: 0, notes: [], strokes: [], meta: {}, ink: 0};
  const raw = localStorage.getItem(KEY);
  if (!raw) return fresh;
  try { return {...fresh, ...JSON.parse(raw)}; }
  catch { localStorage.setItem(KEY + '-backup', raw); return fresh; }
}

export default function App() {
  const [book, setBook] = useState(load);
  const [flip, setFlip] = useState(null); // {lo, hi, t}: one leaf between two spreads
  const [caret, setCaret] = useState(null);
  const [find, setFind] = useState(null); // card catalogue query, null when closed
  const [dim, setDim] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [, redraw] = useState(0);
  const busy = useRef(false), canvas = useRef(), scene = useRef(), input = useRef();
  const {pages, s, mark, notes, strokes, meta, ink} = book;

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { alert('Could not save your notes.'); } }, [book]);
  useEffect(() => {
    scene.current = createBook(canvas.current);
    const bump = () => redraw(n => n + 1);
    Promise.all(["italic 21px 'IM Fell English'", "16px 'IM Fell English'", '21px Caveat'].map(f => document.fonts.load(f)))
      .then(() => { scene.current.reset(); bump(); }); addEventListener('resize', bump);
    return () => { removeEventListener('resize', bump); scene.current.dispose(); };
  }, []);
  useEffect(() => { scene.current.draw({pages, notes, strokes, meta, s, mark, flip, caret}); });

  function animate(f, end) {
    const from = f.t, t0 = performance.now();
    const dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 300 + 600 * Math.abs(end - from);
    rustle();
    const tick = now => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      setFlip({...f, t: from + (end - from) * e});
      if (k < 1) return requestAnimationFrame(tick);
      setBook(b => ({...b, s: end ? f.hi : f.lo}));
      setFlip(null); busy.current = false;
    };
    requestAnimationFrame(tick);
  }

  const leaf = to => ({lo: Math.min(s, to), hi: Math.max(s, to), t: to > s ? 0 : 1});
  const can = to => !busy.current && to >= 0 && to <= COUNT - 2 && to !== s;

  function turn(to) {
    if (!can(to)) return;
    busy.current = true; setCaret(null); input.current.blur();
    animate(leaf(to), to > s ? 1 : 0);
  }

  function down(e) {
    e.preventDefault();
    if (busy.current) return;
    const {page} = scene.current.cast(e);
    if (!page) { if (e.button === 0) getCurrentWindow().startDragging(); return; }
    if (drawing) return sketch(e, page);
    if (e.button !== 0) return;
    const {n, px, py} = page;
    const hit = notes.findLast(o => o.page === n && px >= o.x && px <= o.x + NW && py >= o.y && py <= o.y + NH);
    if (hit) return drag(e, hit, px - hit.x, py - hit.y);
    const edge = n % 2 ? px > 385 : px < 55;
    if (!edge) {
      const pos = caretAt(pages[n], n, px, py);
      input.current.dataset.n = n; input.current.dataset.id = ''; input.current.value = pages[n]; input.current.focus(); input.current.setSelectionRange(pos, pos);
      return setCaret({n, pos});
    }
    const to = s + (n % 2 ? 2 : -2);
    if (!can(to)) return;
    busy.current = true; setCaret(null); input.current.blur();
    const f = leaf(to), x0 = e.clientX;
    let moved = false;
    setFlip(f);
    const move = ev => {
      moved ||= Math.abs(ev.clientX - x0) > 5;
      if (!moved) return;
      f.t = Math.acos(Math.max(-1, Math.min(1, scene.current.cast(ev).x))) / Math.PI;
      setFlip({...f});
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      animate(f, moved ? Math.round(f.t) : to > s ? 1 : 0);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  const patch = (id, change) => setBook(b => ({...b, notes: b.notes.map(o => o.id === id ? {...o, ...change} : o)}));

  function edit(note) {
    const el = input.current;
    el.dataset.n = note.page; el.dataset.id = note.id; el.value = note.text;
    el.focus(); el.setSelectionRange(note.text.length, note.text.length);
    setCaret({n: note.page, id: note.id, pos: note.text.length});
  }

  function drag(e, note, dx, dy) {
    const x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const move = ev => {
      moved ||= Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5;
      const {page} = scene.current.cast(ev);
      if (moved && page) patch(note.id, {page: page.n,
        x: Math.max(0, Math.min(440 - NW, page.px - dx)), y: Math.max(8, Math.min(600 - NH, page.py - dy))});
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (moved) return setCaret(null);
      if (caret?.id === note.id && dx > NW - 26 && dy < 26) return remove(note.id);
      if (dy < 12 && Math.abs(dx - NW / 2) < 30) patch(note.id, {color: (note.color + 1) % 3});
      edit(note);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  function remove(id) {
    setBook(b => ({...b, notes: b.notes.filter(o => o.id !== id), strokes: b.strokes.filter(k => k.note !== id)}));
    setCaret(null);
  }

  // left button draws, right button erases; ink that starts on a sticky note stays with the note
  function sketch(e, start) {
    const note = notes.findLast(o => o.page === start.n && start.px >= o.x && start.px <= o.x + NW && start.py >= o.y && start.py <= o.y + NH);
    const erase = e.button === 2, key = note ? note.id : 0, id = Date.now();
    const at = q => {
      if (!q || q.n !== start.n) return;
      const x = q.px - (note?.x ?? 0), y = q.py - (note?.y ?? 0);
      setBook(b => {
        if (erase) return {...b, strokes: b.strokes.filter(k => !(k.note === key && (key || k.page === start.n) &&
          k.pts.some((v, i) => i % 2 === 0 && Math.hypot(v - x, k.pts[i + 1] - y) < 9)))};
        const old = b.strokes.find(k => k.id === id);
        const next = {id, page: start.n, note: key, c: b.ink, pts: [...(old?.pts ?? []), x, y]};
        return {...b, meta: stamp(b, start.n), strokes: old ? b.strokes.map(k => k === old ? next : k) : [...b.strokes, next]};
      });
    };
    const move = ev => at(scene.current.cast(ev).page);
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    at(start);
  }

  function addNote() {
    setDrawing(false);
    if (busy.current) return;
    const k = notes.length;
    const note = {id: Date.now(), page: s + 1, x: 230 - (k % 4) * 45, y: 110 + (k % 4) * 90, color: k % 3, tilt: (Math.random() - 0.5) * 0.1, text: ''};
    setBook(b => ({...b, notes: [...b.notes, note]}));
    edit(note);
  }

  function hover(e) {
    const {page} = scene.current.cast(e);
    e.target.style.cursor = !page ? 'move' : drawing ? 'crosshair' : (page.n % 2 ? page.px > 385 : page.px < 55) ? 'grab' : 'text';
  }

  function type() {
    const el = input.current;
    if (!caret || busy.current) return;
    const n = Number(el.dataset.n), id = Number(el.dataset.id);
    if (id) {
      const old = notes.find(o => o.id === id);
      if (!old) return;
      if (layout(el.value, NOTE, NW - 22).length > Math.max(5, layout(old.text, NOTE, NW - 22).length)) el.value = old.text;
      patch(id, {text: el.value});
      return setCaret({n, id, pos: el.selectionStart});
    }
    if (layout(el.value).length > Math.max(18, layout(pages[n]).length)) { el.value = pages[n]; el.setSelectionRange(caret.pos, caret.pos); return; }
    setBook(b => ({...b, pages: b.pages.map((p, i) => i === n ? el.value : p), meta: stamp(b, n)}));
    setCaret({n, pos: el.selectionStart});
  }

  useEffect(() => {
    const key = e => {
      if (e.key === 'F1') { e.preventDefault(); setFind(''); }
      if (e.key === 'Escape') setFind(null);
      const k = e.ctrlKey ? e.key.toLowerCase() : '';
      if (k && 'fil'.includes(k)) e.preventDefault();
      if (k === 'f') { input.current.blur(); setCaret(null); setFind(''); }
      if (k === 'l') setDim(!dim);
      if (k === 'i') setBook(b => {
        const next = (b.ink + 1) % INKS.length;
        return {...b, ink: next, meta: caret && !caret.id ? {...b.meta, [caret.n]: {...b.meta[caret.n], ink: next}} : b.meta};
      });
      if (k && 'ndbgwz'.includes(k) && (k !== 'z' || drawing)) e.preventDefault();
      if (k === 'n') addNote();
      if (k === 'd') { setDrawing(!drawing); setCaret(null); input.current.blur(); }
      if (k === 'b') setBook(b => ({...b, mark: s}));
      if (k === 'g') turn(mark);
      if (k === 'w') getCurrentWindow().close();
      if (k === 'z' && drawing) {
        const shown = o => o.page === s || o.page === s + 1;
        const last = strokes.findLast(t => t.note ? notes.some(o => o.id === t.note && shown(o)) : shown(t));
        setBook(b => ({...b, strokes: b.strokes.filter(t => t !== last)}));
      }
      if (e.key === 'PageDown') { e.preventDefault(); turn(s + 2); }
      if (e.key === 'PageUp') { e.preventDefault(); turn(s - 2); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const q = (find ?? '').toLowerCase();
  const cards = find === null ? [] : pages.flatMap((text, n) => {
    const lines = [text, ...notes.filter(o => o.page === n).map(o => o.text)].join('\n').split('\n').filter(Boolean);
    const title = q ? lines.find(l => l.toLowerCase().includes(q)) : lines[0] ?? (strokes.some(t => !t.note && t.page === n) && 'A drawing');
    return title ? [{n, title}] : [];
  });
  const open = n => { setFind(null); turn(n - n % 2); };

  return (
    <main className={dim ? 'dim' : ''}>
      <canvas ref={canvas} onWheel={e => turn(s + 2 * Math.sign(e.deltaY))} onPointerDown={down} onPointerMove={hover} onContextMenu={e => e.preventDefault()}/>
      <textarea ref={input} aria-label="Page text" spellCheck={false} onInput={type} onSelect={type}/>
      {find !== null && <div className="catalogue" role="dialog" aria-label="Card catalogue">
        <input autoFocus aria-label="Search" placeholder="Search your notebook" value={find}
          onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && cards[0]) open(cards[0].n); }}/>
        <ul>{cards.map(c => <li key={c.n}><button onClick={() => open(c.n)}><span>{c.title}</span><i>{c.n + 1}</i></button></li>)}</ul>
        {!cards.length && <p>{q ? 'Nothing found. Try another word.' : 'Write on a page and it will be listed here.'}</p>}
        <small>Ctrl+N note. Ctrl+D draw, right-drag erases, Ctrl+Z undo. Ctrl+I ink ({['sepia', 'blue-black', 'oxblood'][ink]}). Ctrl+L candlelight. Ctrl+B ribbon, Ctrl+G go to it. Scroll to turn. Esc closes.</small>
      </div>}
    </main>
  );
}
