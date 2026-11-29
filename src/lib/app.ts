import { icon } from './icons';
import { CATEGORIES, DEFAULT_PHRASES, PAIN_FACES, categoryById, painLabel, type Phrase, type Stock } from './data';

/* ==========================================================================
   Storage
   Patient content (board text, log) lives under VISIT and is wiped by 結束家訪.
   Settings and the phrase library are not patient data and survive visits.
   ========================================================================== */

const KEYS = {
  settings: 'ctb.settings.v1',
  phrases: 'ctb.phrases.v1',
  visit: 'ctb.visit.v1',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string): T[] | null {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the app still works for this session */
  }
}

type Theme = 'black-yellow' | 'black-white' | 'white-black';

interface Settings {
  theme: Theme;
  /** Upper bound for the auto-fitted board text, in px. */
  maxSize: number;
  rate: number;
  autoSpeak: boolean;
  haptics: boolean;
}

interface LogEntry {
  id: string;
  who: 'staff' | 'elder';
  text: string;
  t: number;
}

interface Visit {
  board: string;
  log: LogEntry[];
}

const settings: Settings = load(KEYS.settings, {
  theme: 'black-yellow',
  maxSize: 150,
  rate: 0.9,
  autoSpeak: true,
  haptics: true,
} as Settings);

const visit: Visit = load(KEYS.visit, { board: '', log: [] } as Visit);
let phrases: Phrase[] = loadArray<Phrase>(KEYS.phrases) ?? DEFAULT_PHRASES.map((p) => ({ ...p }));

const saveSettings = () => save(KEYS.settings, settings);
const saveVisit = () => save(KEYS.visit, visit);
const savePhrases = () => save(KEYS.phrases, phrases);

/* ==========================================================================
   Helpers
   ========================================================================== */

// The Web Speech API is not in TypeScript's DOM lib yet.
const SpeechRec: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const uid = () => Math.random().toString(36).slice(2, 10);

function buzz(ms = 15) {
  if (!settings.haptics) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}

function timeLabel(t: number) {
  return new Date(t).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/**
 * Fits text into its box. It binary-searches the largest font size, up to max,
 * at which the text neither overflows nor wraps a single CJK word off the box.
 */
function fitText(el: HTMLElement, box: HTMLElement, max: number, min = 26) {
  if (!el.textContent) return;
  // Short lines (a body part, a short answer) never wrap mid-word: the text
  // shrinks to fit instead. Longer sentences wrap normally.
  const lines = el.textContent.split('\n');
  el.style.whiteSpace = lines.every((l) => l.length <= 8) ? 'pre' : '';
  let lo = min;
  let hi = max;
  const fits = () => el.scrollHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    el.style.fontSize = `${mid}px`;
    if (fits()) lo = mid;
    else hi = mid;
  }
  el.style.fontSize = `${lo}px`;
}

/* ==========================================================================
   Toast with undo
   ========================================================================== */

let toastTimer = 0;
let toastUndo: (() => void) | null = null;

function toast(text: string, undo?: () => void, ms = 6000) {
  const box = $('toast');
  $('toastText').textContent = text;
  const action = $<HTMLButtonElement>('toastAction');
  toastUndo = undo ?? null;
  action.hidden = !undo;
  box.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hideToast, undo ? ms : 3200);
}

function hideToast() {
  $('toast').hidden = true;
  toastUndo = null;
}

$('toastAction').addEventListener('click', () => {
  const fn = toastUndo;
  hideToast();
  if (fn) {
    fn();
    buzz(20);
  }
});

/* ==========================================================================
   Confirm dialog (returns a promise)
   ========================================================================== */

function confirmAction(title: string, body: string, okLabel = '確定'): Promise<boolean> {
  const dlg = $<HTMLDialogElement>('confirmDialog');
  $('confirmTitle').textContent = title;
  $('confirmBody').textContent = body;
  $('confirmOk').textContent = okLabel;
  dlg.showModal();
  // The safe choice gets focus, so an accidental Enter does nothing destructive.
  $('confirmCancel').focus();
  return new Promise((resolve) => {
    const done = (v: boolean) => {
      dlg.close();
      $('confirmOk').removeEventListener('click', ok);
      $('confirmCancel').removeEventListener('click', cancel);
      dlg.removeEventListener('cancel', cancel);
      resolve(v);
    };
    const ok = () => done(true);
    const cancel = () => done(false);
    $('confirmOk').addEventListener('click', ok);
    $('confirmCancel').addEventListener('click', cancel);
    dlg.addEventListener('cancel', cancel);
  });
}

// Generic close buttons and backdrop clicks for sheets.
document.querySelectorAll<HTMLDialogElement>('dialog.sheet').forEach((dlg) => {
  dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && dlg.id !== 'confirmDialog') dlg.close();
  });
});

/* ==========================================================================
   Speech synthesis (唸出來)
   ========================================================================== */

let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  voice =
    voices.find((v) => v.lang === 'zh-TW') ??
    voices.find((v) => /zh[-_]Hant/i.test(v.lang)) ??
    voices.find((v) => v.lang.startsWith('zh')) ??
    null;
  updateSpeechNote();
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

function speak(text: string) {
  if (!('speechSynthesis' in window) || !text.trim()) {
    if (!('speechSynthesis' in window)) toast('這個瀏覽器不能唸出文字');
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? 'zh-TW';
  if (voice) u.voice = voice;
  u.rate = settings.rate;
  // Pause dictation while speaking so the app does not transcribe its own voice.
  const resume = pauseDictation();
  u.onend = u.onerror = () => resume();
  speechSynthesis.speak(u);
}

/* ==========================================================================
   Log
   ========================================================================== */

function addLog(who: LogEntry['who'], text: string) {
  const clean = text.trim();
  if (!clean) return;
  visit.log.push({ id: uid(), who, text: clean, t: Date.now() });
  saveVisit();
  renderLogCount();
}

function renderLogCount() {
  $('logCount').textContent = String(visit.log.length);
}

function renderLog() {
  const list = $('logList');
  list.innerHTML = '';
  $('logEmpty').hidden = visit.log.length > 0;
  [...visit.log].reverse().forEach((e) => {
    const li = document.createElement('li');
    li.className = `log-item log-${e.who}`;
    const meta = document.createElement('span');
    meta.className = 'log-meta';
    meta.textContent = `${timeLabel(e.t)} ${e.who === 'elder' ? '長輩' : '家訪員'}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'log-text';
    btn.textContent = e.text;
    btn.setAttribute('aria-label', `${meta.textContent}：${e.text}，再顯示一次`);
    btn.addEventListener('click', () => {
      $<HTMLDialogElement>('logSheet').close();
      setBoard(e.text);
      switchTab('speak');
    });
    li.append(meta, btn);
    list.append(li);
  });
}

$('openLog').addEventListener('click', () => {
  renderLog();
  $<HTMLDialogElement>('logSheet').showModal();
});

/* ==========================================================================
   Board (說給他看)
   ========================================================================== */

const boardText = $('boardText');
const boardFit = $('boardFit');

function setBoard(text: string, interim = false) {
  if (!interim) {
    visit.board = text;
    saveVisit();
  }
  boardText.textContent = text;
  boardText.classList.toggle('is-interim', interim);
  const empty = !text.trim();
  boardText.hidden = empty;
  $('boardEmpty').hidden = !empty;
  if (!empty) fitText(boardText, boardFit, settings.maxSize);
}

new ResizeObserver(() => {
  if (boardText.textContent) fitText(boardText, boardFit, settings.maxSize);
}).observe(boardFit);

document.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) =>
  b.addEventListener('click', () => {
    const step = Number(b.dataset.size) * 20;
    settings.maxSize = Math.max(60, Math.min(260, settings.maxSize + step));
    saveSettings();
    setBoard(boardText.textContent ?? '', boardText.classList.contains('is-interim'));
    buzz();
  }),
);

const typeInput = $<HTMLTextAreaElement>('typeInput');

typeInput.addEventListener('input', () => {
  // Grow with content, then show it live on the board.
  typeInput.style.height = 'auto';
  typeInput.style.height = `${Math.min(typeInput.scrollHeight, 120)}px`;
  setBoard(typeInput.value, true);
});

typeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $<HTMLFormElement>('typeForm').requestSubmit();
  }
});

$('typeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = typeInput.value.trim();
  if (!text) {
    typeInput.focus();
    return;
  }
  setBoard(text);
  addLog('staff', text);
  typeInput.value = '';
  typeInput.style.height = '';
  buzz();
});

$('speakBtn').addEventListener('click', () => {
  const text = boardText.textContent ?? '';
  if (!text.trim()) {
    toast('畫面上還沒有字可以唸');
    return;
  }
  speak(text);
  buzz();
});

$('holdBoardBtn').addEventListener('click', () => {
  const text = (boardText.textContent ?? '').trim();
  if (!text) {
    toast('先說話或打字，再放大給長輩看');
    return;
  }
  holdUp({ text, who: '家訪員說', stock: null });
});

$('clearBoardBtn').addEventListener('click', () => {
  const before = visit.board;
  if (!before && !typeInput.value) return;
  const typed = typeInput.value;
  setBoard('');
  typeInput.value = '';
  buzz(20);
  toast('已清除畫面', () => {
    setBoard(before);
    typeInput.value = typed;
  });
});

/* ==========================================================================
   Dictation (continuous, zh-TW)
   ========================================================================== */


let rec: any = null;
let wantListening = false;
let paused = false;
let restarts = 0;

function setDictateUI(on: boolean) {
  const btn = $('dictateBtn');
  btn.setAttribute('aria-pressed', String(on));
  btn.classList.toggle('is-on', on);
  btn.innerHTML = `${icon(on ? 'mic-off' : 'mic', 26)}<span id="dictateLabel">${on ? '停止聽寫' : '開始聽寫'}</span>`;
  $('liveDot').hidden = !on;
  $('boardStatus').textContent = on ? '正在聽…說完會自動顯示' : '家訪員說';
}

function startRec() {
  if (!SpeechRec) return;
  rec = new SpeechRec();
  rec.lang = 'zh-TW';
  rec.continuous = true;
  rec.interimResults = true;

  rec.onresult = (ev: any) => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      const text = r[0].transcript.trim();
      if (r.isFinal) {
        if (text) {
          setBoard(text);
          addLog('staff', text);
        }
      } else {
        interim += text;
      }
    }
    if (interim) setBoard(interim, true);
    restarts = 0;
  };

  rec.onerror = (ev: any) => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    wantListening = false;
    setDictateUI(false);
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
      toast('沒有麥克風權限。請在瀏覽器允許麥克風，或改用鍵盤上的麥克風打字。');
    } else if (ev.error === 'network') {
      toast('聽寫需要網路。沒網路時請用鍵盤上的麥克風或直接打字。');
    } else {
      toast('聽寫暫時不能用，請改用打字。');
    }
  };

  // Browsers stop recognition after silence; keep it running while the user wants it.
  rec.onend = () => {
    if (wantListening && !paused) {
      if (++restarts > 8) {
        wantListening = false;
        setDictateUI(false);
        toast('聽寫一直中斷，請再按一次「開始聽寫」。');
        return;
      }
      window.setTimeout(() => wantListening && !paused && safeStart(), 250);
    }
  };
  safeStart();
}

function safeStart() {
  try {
    rec?.start();
  } catch {
    /* already started */
  }
}

/** Stops listening for the moment; the returned function resumes it if it was on. */
function pauseDictation(): () => void {
  if (!wantListening || !rec) return () => {};
  paused = true;
  try {
    rec.abort();
  } catch {
    /* ignore */
  }
  return () => {
    paused = false;
    if (wantListening) safeStart();
  };
}

$('dictateBtn').addEventListener('click', () => {
  buzz(20);
  if (!SpeechRec) {
    toast('這個瀏覽器不支援聽寫。請點打字框，用鍵盤上的麥克風說話。');
    typeInput.focus();
    return;
  }
  if (wantListening) {
    wantListening = false;
    try {
      rec?.stop();
    } catch {
      /* ignore */
    }
    setDictateUI(false);
    // Commit whatever interim text is showing.
    if (boardText.classList.contains('is-interim') && boardText.textContent) {
      const t = boardText.textContent;
      setBoard(t);
      addLog('staff', t);
    }
  } else {
    wantListening = true;
    restarts = 0;
    setDictateUI(true);
    startRec();
  }
});

/* ==========================================================================
   Hold-up overlay: a card held up full screen
   ========================================================================== */

const holdup = $('holdup');
let lastFocus: HTMLElement | null = null;

interface HoldOpts {
  text: string;
  who: string;
  stock: Stock | string | null;
  iconSvg?: string;
}

function holdUp(o: HoldOpts) {
  lastFocus = document.activeElement as HTMLElement;
  const card = $('holdupCard');
  card.classList.toggle('is-board', !o.stock);
  card.style.setProperty('--stock', o.stock ? (o.stock.startsWith('#') ? o.stock : `var(--stock-${o.stock})`) : 'var(--ground)');
  $('holdupWho').textContent = o.who;
  $('holdupIcon').innerHTML = o.iconSvg ?? '';
  const t = $('holdupText');
  t.textContent = o.text;
  holdup.hidden = false;
  // Restart the lift animation.
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
  requestAnimationFrame(() => fitText(t, $('holdupFit'), 320, 32));
  document.documentElement.requestFullscreen?.().catch(() => {});
  $('holdupSpeak').focus();
  buzz(25);
}

function putDown() {
  holdup.hidden = true;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  lastFocus?.focus();
}

new ResizeObserver(() => {
  if (!holdup.hidden) fitText($('holdupText'), $('holdupFit'), 320, 32);
}).observe($('holdupFit'));

$('holdupSpeak').addEventListener('click', () => speak($('holdupText').textContent ?? ''));

// Long press to put the card down, so a shaky touch never closes it by accident.
// Keyboard users press Enter or Escape, which close it immediately.
(function longPress() {
  const btn = $('holdupClose');
  const HOLD = 900;
  btn.style.setProperty('--hold-ms', `${HOLD}ms`);
  let timer = 0;
  const cancel = () => {
    window.clearTimeout(timer);
    btn.classList.remove('is-pressing');
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add('is-pressing');
    timer = window.setTimeout(() => {
      cancel();
      buzz(30);
      putDown();
    }, HOLD);
  });
  btn.addEventListener('pointerup', cancel);
  btn.addEventListener('pointercancel', cancel);
  btn.addEventListener('lostpointercapture', cancel);
  btn.addEventListener('click', (e) => {
    // A synthetic click from the keyboard has detail 0.
    if ((e as MouseEvent).detail === 0) putDown();
  });
})();

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !holdup.hidden) putDown();
});

/* ==========================================================================
   Elder responses
   ========================================================================== */

function elderSays(text: string, stock: Stock | string, iconSvg?: string, logText = text) {
  addLog('elder', logText);
  holdUp({ text, who: '長輩說', stock, iconSvg });
  if (settings.autoSpeak) speak(text);
}

// Sub-tabs inside 長輩回應
const subTabs = document.querySelectorAll<HTMLButtonElement>('[data-sub]');
subTabs.forEach((b) =>
  b.addEventListener('click', () => {
    subTabs.forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll<HTMLElement>('[data-subpanel]').forEach((p) => (p.hidden = p.dataset.subpanel !== b.dataset.sub));
    buzz();
  }),
);

document.querySelectorAll<HTMLButtonElement>('.card-answer, .card-quick, .card-need').forEach((b) =>
  b.addEventListener('click', () => {
    const say = b.dataset.answer ?? '';
    const iconSvg = b.querySelector('.card-icon')?.innerHTML;
    elderSays(say, b.dataset.stock ?? 'yellow', iconSvg);
  }),
);

function painSay(score: number) {
  const face = [...PAIN_FACES].reverse().find((f) => score >= f.score) ?? PAIN_FACES[0];
  const label = painLabel(score);
  const text = score === 0 ? '我不痛' : `${label}\n${score} 分`;
  const iconSvg = document.querySelector(`.pain-face[data-pain="${face.score}"] .card-icon`)?.innerHTML;
  elderSays(text, face.color, iconSvg, `疼痛 ${score} 分（${label}）`);
}

document.querySelectorAll<HTMLButtonElement>('[data-pain]').forEach((b) =>
  b.addEventListener('click', () => painSay(Number(b.dataset.pain))),
);

// Body map
const picked = new Map<string, string>();

function renderPicked() {
  const p = $('wherePicked');
  const names = [...picked.values()];
  if (!names.length) {
    p.textContent = '點身體上會痛的地方，可以點很多個。';
  } else {
    p.innerHTML = '';
    const s = document.createElement('strong');
    s.textContent = names.join('、');
    p.append('會痛：', s);
  }
  $<HTMLButtonElement>('whereShow').disabled = !names.length;
}

function toggleRegion(el: Element) {
  const id = el.getAttribute('data-region')!;
  const label = el.getAttribute('data-label')!;
  const on = !picked.has(id);
  if (on) picked.set(id, label);
  else picked.delete(id);
  el.setAttribute('aria-checked', String(on));
  renderPicked();
  buzz();
}

document.querySelectorAll('.region').forEach((r) => {
  r.addEventListener('click', () => toggleRegion(r));
  r.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      toggleRegion(r);
    }
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    document.querySelectorAll<HTMLElement>('.bodymap-view').forEach((v) => (v.hidden = v.dataset.bodyview !== b.dataset.view));
    buzz();
  }),
);

function clearPicked() {
  picked.clear();
  document.querySelectorAll('.region').forEach((r) => r.setAttribute('aria-checked', 'false'));
  renderPicked();
}

$('whereClear').addEventListener('click', clearPicked);
$('whereShow').addEventListener('click', () => {
  const names = [...picked.values()];
  if (!names.length) return;
  elderSays(`這裡痛：\n${names.join('\n')}`, 'pink', icon('hand', 84), `哪裡痛：${names.join('、')}`);
});

/* ==========================================================================
   Handwriting canvas
   ========================================================================== */

interface Stroke {
  size: number;
  pts: { x: number; y: number }[];
}

const canvas = $<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
let strokes: Stroke[] = [];
let current: Stroke | null = null;
let activePointer: number | null = null;
let brush = 12;

function inkColor() {
  return getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#ffe600';
}

function resizeCanvas() {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redraw();
}

function redraw() {
  const r = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);
  ctx.strokeStyle = ctx.fillStyle = inkColor();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    const p = s.pts;
    ctx.lineWidth = s.size;
    if (p.length === 1) {
      ctx.beginPath();
      ctx.arc(p[0].x, p[0].y, s.size / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length - 1; i++) {
      ctx.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
    }
    ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    ctx.stroke();
  }
  $('canvasHint').hidden = strokes.length > 0;
}

const pt = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

canvas.addEventListener('pointerdown', (e) => {
  if (activePointer !== null) return; // ignore a second finger or a resting palm
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  activePointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  current = { size: brush, pts: [pt(e)] };
  strokes.push(current);
  redraw();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePointer || !current) return;
  const events = (e as any).getCoalescedEvents?.() ?? [e];
  for (const ce of events) current.pts.push(pt(ce));
  redraw();
});

const endStroke = (e: PointerEvent) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  current = null;
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);

new ResizeObserver(resizeCanvas).observe(canvas);

document.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach((b) =>
  b.addEventListener('click', () => {
    brush = Number(b.dataset.brush);
    document.querySelectorAll('[data-brush]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    buzz();
  }),
);

$('drawUndo').addEventListener('click', () => {
  if (!strokes.length) {
    toast('沒有可以復原的筆畫');
    return;
  }
  strokes.pop();
  redraw();
  buzz();
});

$('drawClear').addEventListener('click', () => {
  if (!strokes.length) return;
  const before = strokes;
  strokes = [];
  redraw();
  buzz(20);
  toast('已清除手寫', () => {
    strokes = before;
    redraw();
  });
});

/* ==========================================================================
   Phrase library
   ========================================================================== */

let filter = 'all';
let editing = false;

const catIcon: Record<string, string> = {
  greet: 'hand',
  need: 'hand-heart',
  body: 'stethoscope',
  food: 'utensils',
  meds: 'pill',
  calm: 'heart-handshake',
};

function renderFilter() {
  const wrap = $('phraseFilter');
  wrap.innerHTML = '';
  const used = new Set(phrases.map((p) => p.cat));
  const all = [{ id: 'all', label: '全部' }, ...CATEGORIES.filter((c) => used.has(c.id))];
  for (const c of all) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = c.label;
    b.setAttribute('aria-pressed', String(filter === c.id));
    b.addEventListener('click', () => {
      filter = c.id;
      renderFilter();
      renderPhrases();
      buzz();
    });
    wrap.append(b);
  }
}

function renderPhrases() {
  const list = $('phraseList');
  list.innerHTML = '';
  const shown = phrases.filter((p) => filter === 'all' || p.cat === filter);
  if (!shown.length) {
    const li = document.createElement('li');
    li.className = 'phrase-empty';
    li.textContent = '這個分類還沒有句子，按「新增常用語」加一句。';
    list.append(li);
  }
  for (const p of shown) {
    const cat = categoryById(p.cat);
    const li = document.createElement('li');
    li.className = 'phrase-row';

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'phrase';
    main.innerHTML = `<span class="phrase-icon stock-${cat.stock}">${icon(p.icon, 26)}</span><span class="phrase-text"></span><span class="phrase-cat">${cat.label}</span>`;
    main.querySelector('.phrase-text')!.textContent = p.text;
    main.addEventListener('click', () => usePhrase(p));
    li.append(main);

    if (editing) {
      const idx = phrases.indexOf(p);
      const tools = document.createElement('div');
      tools.className = 'phrase-tools';
      tools.append(
        toolBtn('chevron-up', `往上移：${p.text}`, idx === 0, () => movePhrase(idx, -1)),
        toolBtn('chevron-down', `往下移：${p.text}`, idx === phrases.length - 1, () => movePhrase(idx, 1)),
        toolBtn('trash-2', `刪除：${p.text}`, false, () => deletePhrase(idx), 'danger'),
      );
      li.append(tools);
    }
    list.append(li);
  }
}

function toolBtn(name: string, label: string, disabled: boolean, fn: () => void, extra = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn btn-icon phrase-tool ${extra}`;
  b.innerHTML = icon(name, 24);
  b.setAttribute('aria-label', label);
  b.disabled = disabled;
  b.addEventListener('click', fn);
  return b;
}

function usePhrase(p: Phrase) {
  setBoard(p.text);
  addLog('staff', p.text);
  switchTab('speak');
  if (settings.autoSpeak) speak(p.text);
  buzz();
}

function movePhrase(i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= phrases.length) return;
  [phrases[i], phrases[j]] = [phrases[j], phrases[i]];
  savePhrases();
  renderPhrases();
  buzz();
}

function deletePhrase(i: number) {
  const [removed] = phrases.splice(i, 1);
  savePhrases();
  renderFilter();
  renderPhrases();
  buzz(20);
  toast(`已刪除「${removed.text}」`, () => {
    phrases.splice(i, 0, removed);
    savePhrases();
    renderFilter();
    renderPhrases();
  });
}

$('phraseEdit').addEventListener('click', () => {
  editing = !editing;
  $('phraseEdit').setAttribute('aria-pressed', String(editing));
  $('phraseEditLabel').textContent = editing ? '完成' : '編輯';
  renderPhrases();
  renderRestore();
  buzz();
});

function renderRestore() {
  const list = $('phraseList');
  if (!editing) return;
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-quiet restore';
  b.textContent = '恢復成原本的常用語';
  b.addEventListener('click', async () => {
    const ok = await confirmAction('恢復成原本的常用語？', '你新增或修改的句子都會不見，原本內建的句子會回來。', '恢復');
    if (!ok) return;
    phrases = DEFAULT_PHRASES.map((p) => ({ ...p }));
    savePhrases();
    renderFilter();
    renderPhrases();
    renderRestore();
    toast('已恢復原本的常用語');
  });
  li.append(b);
  list.append(li);
}

// Add phrase dialog
let addCat = 'calm';

function renderCatPick() {
  const wrap = $('addCat');
  wrap.innerHTML = '';
  for (const c of CATEGORIES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip chip-stock stock-${c.stock}`;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(c.id === addCat));
    b.innerHTML = `${icon(catIcon[c.id] ?? 'hand', 20)}<span>${c.label}</span>`;
    b.addEventListener('click', () => {
      addCat = c.id;
      renderCatPick();
    });
    wrap.append(b);
  }
}

$('phraseAdd').addEventListener('click', () => {
  renderCatPick();
  const t = $<HTMLTextAreaElement>('addText');
  t.value = '';
  $<HTMLDialogElement>('addDialog').showModal();
  t.focus();
});

$('addForm').addEventListener('submit', (e) => {
  const t = $<HTMLTextAreaElement>('addText');
  const text = t.value.trim();
  if (!text) {
    e.preventDefault();
    t.focus();
    return;
  }
  phrases.unshift({ id: uid(), text, cat: addCat, icon: catIcon[addCat] ?? 'hand', custom: true });
  savePhrases();
  filter = 'all';
  renderFilter();
  renderPhrases();
  renderRestore();
  toast('已加入常用語');
});

/* ==========================================================================
   Tabs
   ========================================================================== */

const tabs = document.querySelectorAll<HTMLButtonElement>('.tab');

function switchTab(id: string) {
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
  document.querySelectorAll<HTMLElement>('.panel').forEach((p) => (p.hidden = p.id !== `panel-${id}`));
  if (id === 'draw') requestAnimationFrame(resizeCanvas);
  if (id === 'speak') requestAnimationFrame(() => setBoard(boardText.textContent ?? '', boardText.classList.contains('is-interim')));
}

tabs.forEach((t, i) => {
  t.addEventListener('click', () => {
    switchTab(t.dataset.tab!);
    buzz();
  });
  // Arrow keys move between tabs, as screen-reader users expect.
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    switchTab(next.dataset.tab!);
  });
});

/* ==========================================================================
   Settings
   ========================================================================== */

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'white-black' ? '#ffffff' : '#0b0b0a');
  document.querySelectorAll('[data-theme-pick]').forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute('data-theme-pick') === settings.theme)));
  redraw();
}

function renderSettings() {
  applyTheme();
  document.querySelectorAll('[data-rate]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.getAttribute('data-rate')) === settings.rate)));
  $<HTMLInputElement>('autoSpeak').checked = settings.autoSpeak;
  $<HTMLInputElement>('haptics').checked = settings.haptics;
  updateSpeechNote();
}

function updateSpeechNote() {
  const note = document.getElementById('speechNote');
  if (!note) return;
  const parts: string[] = [];
  parts.push(SpeechRec ? '聽寫：可以用（需要網路）。' : '聽寫：這個瀏覽器不支援，請用鍵盤上的麥克風。');
  if (!('speechSynthesis' in window)) parts.push('唸出來：這個瀏覽器不支援。');
  else parts.push(voice ? `唸出來：使用「${voice.name}」。` : '唸出來：找不到中文語音，請在手機設定裡下載中文語音。');
  note.textContent = parts.join('');
}

$('openSettings').addEventListener('click', () => {
  renderSettings();
  $<HTMLDialogElement>('settingsDialog').showModal();
});

document.querySelectorAll<HTMLButtonElement>('[data-theme-pick]').forEach((b) =>
  b.addEventListener('click', () => {
    settings.theme = b.dataset.themePick as Theme;
    saveSettings();
    applyTheme();
    buzz();
  }),
);

document.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((b) =>
  b.addEventListener('click', () => {
    settings.rate = Number(b.dataset.rate);
    saveSettings();
    renderSettings();
    speak('這是唸出來的速度');
  }),
);

$('autoSpeak').addEventListener('change', (e) => {
  settings.autoSpeak = (e.target as HTMLInputElement).checked;
  saveSettings();
});

$('haptics').addEventListener('change', (e) => {
  settings.haptics = (e.target as HTMLInputElement).checked;
  saveSettings();
});

/* ==========================================================================
   End visit: wipe patient content, with a short undo window
   ========================================================================== */

$('endVisit').addEventListener('click', async () => {
  const ok = await confirmAction(
    '結束這次家訪？',
    '會清除畫面上的字、對話紀錄、長輩的回應和手寫內容。常用語和設定會保留。',
    '結束並清除',
  );
  if (!ok) return;
  const snap = { board: visit.board, log: [...visit.log], strokes, picked: new Map(picked) };
  if (wantListening) $('dictateBtn').click();
  speechSynthesis?.cancel();
  visit.board = '';
  visit.log = [];
  saveVisit();
  strokes = [];
  redraw();
  clearPicked();
  setBoard('');
  typeInput.value = '';
  renderLogCount();
  switchTab('speak');
  buzz(40);
  toast(
    '已清除這次家訪的內容',
    () => {
      visit.board = snap.board;
      visit.log = snap.log;
      saveVisit();
      strokes = snap.strokes;
      redraw();
      snap.picked.forEach((label, id) => {
        picked.set(id, label);
        document.querySelector(`[data-region="${id}"]`)?.setAttribute('aria-checked', 'true');
      });
      renderPicked();
      setBoard(snap.board);
      renderLogCount();
    },
    8000,
  );
});

/* ==========================================================================
   Boot
   ========================================================================== */

renderSettings();
renderFilter();
renderPhrases();
renderLogCount();
setBoard(visit.board);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const base = document.body.dataset.base ?? '/';
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {});
  });
}
