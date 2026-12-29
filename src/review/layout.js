// Page layout and note-taking shared by the garage, props and terrain pages.

export const $ = (s) => document.querySelector(s);

const pages = [['../garage/', 'Garage'], ['../props/', 'Props'], ['../terrain/', 'Terrain']];

// stage: HTML shown over the 3D view.
export function buildPage({ title, stage, help }) {
  document.title = `${title} – Reckless Drivin’`;
  const nav = pages.map(([href, name]) => `<a href="${href}"${name === title ? ' aria-current="page"' : ''}>${name}</a>`).join('');
  document.body.innerHTML = `
    <nav aria-label="${title}"><div class="pages">${nav}</div><div id="list"></div></nav>
    <main>
      <canvas id="stage" tabindex="0" aria-label="3D view. Drag to turn, scroll to zoom."></canvas>
      <header><h1 id="name">Loading…</h1><p id="facts"></p></header>
      ${stage}
    </main>
    <aside>
      <h2>Review</h2>
      <div id="verdict" role="group" aria-label="Verdict">
        <button data-verdict="ok">Looks right</button>
        <button data-verdict="change">Needs changes</button>
      </div>
      <label for="note">Notes</label>
      <textarea id="note" rows="8"></textarea>
      <div id="note-tools"></div>
      <p id="progress"></p>
      <button id="copy">Copy all notes</button>
      <p class="small">${help} Reviews are saved in this browser.</p>
      <p class="small"><a href="../">Back to the game</a></p>
    </aside>`;
}

// items: [{ id, name, group }]. onPick(index) is called when one is chosen from the list.
export class Review {
  constructor(storageKey, items, onPick) {
    this.key = storageKey;
    this.items = items;
    this.index = 0;
    try {
      this.saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    } catch {
      this.saved = {}; // damaged or unavailable
    }
    let group = '';
    items.forEach((e, i) => {
      if (e.group !== group) {
        group = e.group;
        $('#list').append(Object.assign(document.createElement('h2'), { textContent: group }));
      }
      const b = document.createElement('button');
      b.dataset.index = i;
      b.append(Object.assign(document.createElement('span'), { textContent: e.name }), document.createElement('span'));
      b.onclick = () => onPick(i);
      $('#list').append(b);
    });
    for (const b of document.querySelectorAll('[data-verdict]')) b.onclick = () => {
      const { verdict } = this.current;
      this.set({ verdict: verdict === b.dataset.verdict ? undefined : b.dataset.verdict });
    };
    $('#note').oninput = (e) => this.set({ note: e.target.value });
    $('#copy').onclick = () => this.copy();
  }

  get current() {
    return this.saved[this.items[this.index].id] ?? {};
  }

  set(change) {
    this.saved[this.items[this.index].id] = { ...this.current, ...change };
    try {
      localStorage.setItem(this.key, JSON.stringify(this.saved));
    } catch {
      // storage unavailable (e.g. private mode)
    }
    this.show(this.index);
  }

  show(index) {
    this.index = index;
    const r = this.current;
    if ($('#note').value !== (r.note ?? '')) $('#note').value = r.note ?? '';
    for (const b of document.querySelectorAll('[data-verdict]')) b.setAttribute('aria-pressed', r.verdict === b.dataset.verdict);
    $('#progress').textContent = `${this.items.filter((e) => this.saved[e.id]?.verdict).length} of ${this.items.length} reviewed`;
    for (const b of document.querySelectorAll('#list button')) {
      const n = Number(b.dataset.index);
      b.setAttribute('aria-current', n === index);
      const s = this.saved[this.items[n].id];
      b.lastChild.textContent = { ok: '✓', change: '✎' }[s?.verdict] ?? (s?.note ? '…' : '');
      if (n === index) b.scrollIntoView({ block: 'nearest' });
    }
  }

  async copy() {
    const text = this.items.filter((e) => this.saved[e.id]?.verdict || this.saved[e.id]?.note).map((e) => {
      const { verdict, note } = this.saved[e.id];
      return `${e.id} ${e.name}: ${{ ok: 'looks right', change: 'needs changes' }[verdict] ?? 'no verdict'}${note ? ` – ${note.trim()}` : ''}`;
    }).join('\n');
    try {
      await navigator.clipboard.writeText(text ? `${document.title}\n${text}` : 'No reviews yet.');
      $('#copy').textContent = 'Copied';
    } catch {
      $('#copy').textContent = 'Couldn’t copy';
    }
    setTimeout(() => ($('#copy').textContent = 'Copy all notes'), 1500);
  }
}

// Drag to turn and tilt, scroll to zoom, or call one of the handlers.
export function dragToTurn(canvas, { onTurn, onZoom }) {
  let last = null;
  canvas.addEventListener('pointerdown', (e) => {
    last = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    onTurn(e.clientX - last.x, e.clientY - last.y);
    last = { x: e.clientX, y: e.clientY };
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => (last = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    onZoom(Math.exp(e.deltaY * 0.001));
  }, { passive: false });
}

export function onArrowKeys(handlers) {
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('textarea, input')) return;
    const go = handlers[e.key];
    if (!go) return;
    e.preventDefault();
    go();
  });
}

export function fitCanvas(renderer, camera, canvas) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.dataset.size === `${w}x${h}`) return;
  canvas.dataset.size = `${w}x${h}`;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}

export function failed(err) {
  console.error(err);
  $('#name').textContent = 'This page couldn’t load';
  $('#facts').textContent = String(err.message ?? err);
}
