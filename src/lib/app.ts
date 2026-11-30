import { icon } from './icons';
import { CATEGORIES, CONDITIONS, CORE_NEEDS, DEFAULT_PHRASES, ENABLE_ELDERS, NEEDS, PAIN_FACES, type Condition, categoryById, painLabel, type Phrase, type Stock } from './data';

/* ==========================================================================
   Storage
   Patient content (board text, log) lives under VISIT and is wiped by 結束家訪.
   Settings and the phrase library are not patient data and survive visits.
   ========================================================================== */

const KEYS = {
  settings: 'ctb.settings.v1',
  elders: 'ctb.elders.v1',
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
  rate: number;
  autoSpeak: boolean;
  haptics: boolean;
  /** Wipe visit content after this many idle hours; 0 turns it off. */
  autoClearHours: number;
  /** Board text size in px chosen with A−/A+; null fills the board automatically. */
  boardSize: number | null;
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
  /** Last time anything about this visit changed (ms). Drives auto-clear. */
  last?: number;
  /** The elder profile this visit is for, if one was chosen. */
  elder?: string;
}

/**
 * How to communicate with one elder. Holds a short name only (no full name,
 * ID or address) and never any visit content.
 */
interface Elder {
  id: string;
  name: string;
  note: string;
  cond: Condition[];
  theme?: Theme;
  rate?: number;
  autoSpeak?: boolean;
  boardSize?: number | null;
  startTab: 'speak' | 'respond';
  big: boolean;
  /** Need-card ids to show; null shows all. */
  needs: string[] | null;
}

const settings: Settings = load(KEYS.settings, {
  theme: 'black-yellow',
  rate: 0.9,
  autoSpeak: true,
  haptics: true,
  autoClearHours: 4,
  boardSize: null,
} as Settings);

const visit: Visit = load(KEYS.visit, { board: '', log: [] } as Visit);
let phrases: Phrase[] = loadArray<Phrase>(KEYS.phrases) ?? DEFAULT_PHRASES.map((p) => ({ ...p }));

const saveSettings = () => save(KEYS.settings, settings);
const saveVisit = () => {
  visit.last = Date.now();
  save(KEYS.visit, visit);
};
const savePhrases = () => save(KEYS.phrases, phrases);

// Wording fixes to default phrases. Saved lists keep old text, so update it in
// place unless the visitor already edited that phrase themselves.
const PHRASE_FIXES: Record<string, [from: string, to: string]> = {
  p5: ['慢慢說，我看得懂', '慢慢說，我聽得懂'],
};
if (phrases.some((p) => PHRASE_FIXES[p.id]?.[0] === p.text)) {
  phrases = phrases.map((p) => (PHRASE_FIXES[p.id]?.[0] === p.text ? { ...p, text: PHRASE_FIXES[p.id][1] } : p));
  savePhrases();
}
let elders: Elder[] = loadArray<Elder>(KEYS.elders) ?? [];
const saveElders = () => save(KEYS.elders, elders);
const activeElder = () => (ENABLE_ELDERS ? (elders.find((e) => e.id === visit.elder) ?? null) : null);

type PrefKey = 'theme' | 'rate' | 'autoSpeak' | 'boardSize';
/** Communication preferences come from the active elder's profile, else the device settings. */
function pref<K extends PrefKey>(k: K): Settings[K] {
  const e = activeElder();
  const v = e?.[k];
  return (v === undefined ? settings[k] : v) as Settings[K];
}
function setPref<K extends PrefKey>(k: K, v: Settings[K]) {
  const e = activeElder();
  if (e) {
    (e as any)[k] = v;
    saveElders();
  } else {
    settings[k] = v;
    saveSettings();
  }
}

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
  u.rate = pref('rate');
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
  renderExportState();
  $<HTMLDialogElement>('logSheet').showModal();
});

/* ---------- Export ---------- */

function logAsText() {
  const first = visit.log[0]?.t ?? Date.now();
  const date = new Date(first).toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const lines = visit.log.map((e) => {
    const who = e.who === 'elder' ? '長輩' : '家訪員';
    return `${timeLabel(e.t)} ${who}：${e.text.replace(/\n+/g, ' ')}`;
  });
  return [`長輩溝通板 家訪紀錄`, `日期：${date}`, '', ...lines].join('\n');
}

function fileName() {
  const d = new Date(visit.log[0]?.t ?? Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `家訪紀錄-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.txt`;
}

function renderExportState() {
  const empty = visit.log.length === 0;
  document.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((b) => (b.disabled = empty));
  $('exportShare').hidden = typeof navigator.share !== 'function';
  $('exportActions').hidden = empty;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers or non-secure pages: fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

$('exportCopy').addEventListener('click', async () => {
  const ok = await copyText(logAsText());
  toast(ok ? '已複製紀錄，可以貼到家訪紀錄或訊息裡' : '沒辦法複製，請改用「存成檔案」');
  buzz();
});

$('exportShare').addEventListener('click', async () => {
  try {
    await navigator.share({ title: '家訪紀錄', text: logAsText() });
  } catch {
    /* the user cancelled the share sheet */
  }
});

$('exportFile').addEventListener('click', () => {
  const blob = new Blob([logAsText()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName();
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('已存成文字檔');
  buzz();
});

/* ==========================================================================
   Board (說給他看)
   ========================================================================== */

/** The board always fills its space: text grows to the largest size that fits, up to this cap. */
const BOARD_MAX = 240;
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
  if (!empty) sizeBoard();
}

/**
 * Sizes the board text. In automatic mode it is the largest size that fits.
 * A−/A+ switch to a fixed size; if that is taller than the board, it scrolls.
 */
function sizeBoard() {
  const manual = pref('boardSize');
  if (manual) {
    boardText.style.whiteSpace = '';
    boardText.style.fontSize = `${manual}px`;
  } else if (boardText.textContent) {
    fitText(boardText, boardFit, BOARD_MAX);
  }
  const auto = $('sizeAuto');
  auto.textContent = manual ? `${manual}` : '自動';
  auto.classList.toggle('is-manual', Boolean(manual));
  auto.setAttribute('aria-label', manual ? `字體大小 ${manual}，按一下恢復自動填滿` : '字體大小：自動填滿');
  $<HTMLButtonElement>('sizeUp').disabled = Boolean(manual && manual >= SIZE_MAX);
  $<HTMLButtonElement>('sizeDown').disabled = Boolean(manual && manual <= SIZE_MIN);
}

const SIZE_MIN = 32;
const SIZE_MAX = 320;
const SIZE_STEP = 16;

function stepSize(dir: 1 | -1) {
  // Start from what is on screen now, so the first tap is always a visible change.
  const current = pref('boardSize') ?? (parseFloat(getComputedStyle(boardText).fontSize) || 96);
  const next = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(current / SIZE_STEP) * SIZE_STEP + dir * SIZE_STEP));
  setPref('boardSize', next);
  sizeBoard();
  boardFit.scrollTop = 0;
  buzz();
}

$('sizeUp').addEventListener('click', () => stepSize(1));
$('sizeDown').addEventListener('click', () => stepSize(-1));
$('sizeAuto').addEventListener('click', () => {
  if (!pref('boardSize')) return;
  setPref('boardSize', null);
  sizeBoard();
  toast('字體大小恢復成自動填滿');
  buzz();
});

new ResizeObserver(() => {
  if (boardText.textContent) sizeBoard();
}).observe(boardFit);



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
  holdUp({ text, who: '', stock: null });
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
  $('boardStatus').hidden = !on;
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
  $('holdupWho').hidden = !o.who;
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

$('holdupClose').addEventListener('click', () => {
  buzz();
  putDown();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !holdup.hidden) putDown();
});

/* ==========================================================================
   Elder responses
   ========================================================================== */

function elderSays(text: string, stock: Stock | string, iconSvg?: string, logText = text) {
  addLog('elder', logText);
  holdUp({ text, who: '長輩說', stock, iconSvg });
  if (pref('autoSpeak')) speak(text);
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
  if (!$('toast').hidden) hideToast(); // writing again means the undo offer is no longer wanted
  current = { size: brush, pts: [pt(e)] };
  strokes.push(current);
  redraw();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePointer || !current) return;
  const coalesced: PointerEvent[] | undefined = (e as any).getCoalescedEvents?.();
  const events = coalesced?.length ? coalesced : [e];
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
  toast(
    '已清除手寫',
    () => {
      strokes = before;
      redraw();
    },
    2500,
  );
});

/* Full-screen handwriting: the board covers the header and tab bar. */
let drawFullApi = false;

function setDrawFull(on: boolean) {
  if (document.body.classList.contains('draw-full') === on) return;
  document.body.classList.toggle('draw-full', on);
  $('drawFull').setAttribute('aria-pressed', String(on));
  $('drawFullLabel').textContent = on ? '離開全螢幕' : '全螢幕';
  if (on) {
    drawFullApi = false;
    document.documentElement
      .requestFullscreen?.()
      .then(() => (drawFullApi = true))
      .catch(() => {});
  } else if (drawFullApi && document.fullscreenElement) {
    drawFullApi = false;
    document.exitFullscreen?.().catch(() => {});
  }
  requestAnimationFrame(resizeCanvas);
}

$('drawFull').addEventListener('click', () => {
  buzz();
  setDrawFull(!document.body.classList.contains('draw-full'));
});

// The system back gesture or Esc leaves browser full screen; leave ours with it.
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && drawFullApi) {
    drawFullApi = false;
    setDrawFull(false);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('draw-full')) setDrawFull(false);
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
  const used = new Set(visiblePhrases().map((p) => p.cat));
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
  const shown = visiblePhrases().filter((p) => filter === 'all' || p.cat === filter);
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
    main.innerHTML = `<span class="phrase-icon stock-${cat.stock}">${icon(p.icon, 26)}</span><span class="phrase-text"></span><span class="phrase-cat"></span>`;
    main.querySelector('.phrase-text')!.textContent = p.text;
    const tag = main.querySelector('.phrase-cat')!;
    tag.textContent = p.elder ? `${activeElder()?.name ?? ''}專用` : cat.label;
    if (p.elder) tag.classList.add('is-own');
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

/** Shared phrases plus the active elder's own; other elders' phrases stay hidden. */
function visiblePhrases() {
  const id = activeElder()?.id;
  const own = phrases.filter((p) => p.elder && p.elder === id);
  const shared = phrases.filter((p) => !p.elder);
  return [...own, ...shared];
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
  if (pref('autoSpeak')) speak(p.text);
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
    const ok = await confirmAction('恢復成原本的常用語？', '你新增或修改的共用句子都會不見，原本內建的句子會回來。每位長輩專用的句子會保留。', '恢復');
    if (!ok) return;
    phrases = [...phrases.filter((p) => p.elder), ...DEFAULT_PHRASES.map((p) => ({ ...p }))];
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
  const e = activeElder();
  $('addOwnRow').hidden = !e;
  if (e) {
    $('addOwnName').textContent = e.name;
    $<HTMLInputElement>('addOwn').checked = true;
  }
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
  const own = activeElder() && $<HTMLInputElement>('addOwn').checked ? visit.elder : undefined;
  phrases.unshift({ id: uid(), text, cat: addCat, icon: catIcon[addCat] ?? 'hand', custom: true, elder: own });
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
  if (id !== 'draw') setDrawFull(false);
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
  const theme = pref('theme');
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'white-black' ? '#ffffff' : '#0b0b0a');
  document.querySelectorAll('[data-theme-pick]').forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute('data-theme-pick') === theme)));
  redraw();
}

function renderSettings() {
  applyTheme();
  document.querySelectorAll('[data-rate]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.getAttribute('data-rate')) === pref('rate'))));
  $<HTMLInputElement>('autoSpeak').checked = pref('autoSpeak');
  const e = activeElder();
  $('settingsScope').textContent = e ? `配色、唸出來的速度和自動唸出來，會記在「${e.name}」的資料裡。` : '';
  $('settingsScope').hidden = !e;
  $<HTMLInputElement>('haptics').checked = settings.haptics;
  document.querySelectorAll('[data-autoclear]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.getAttribute('data-autoclear')) === settings.autoClearHours)));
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
    setPref('theme', b.dataset.themePick as Theme);
    applyTheme();
    buzz();
  }),
);

document.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach((b) =>
  b.addEventListener('click', () => {
    setPref('rate', Number(b.dataset.rate));
    renderSettings();
    speak('這是唸出來的速度');
  }),
);

$('autoSpeak').addEventListener('change', (e) => {
  setPref('autoSpeak', (e.target as HTMLInputElement).checked);
});

$('haptics').addEventListener('change', (e) => {
  settings.haptics = (e.target as HTMLInputElement).checked;
  saveSettings();
});

document.querySelectorAll<HTMLButtonElement>('[data-autoclear]').forEach((b) =>
  b.addEventListener('click', () => {
    settings.autoClearHours = Number(b.dataset.autoclear);
    saveSettings();
    renderSettings();
    buzz();
  }),
);

/* ==========================================================================
   End visit: wipe patient content, with a short undo window
   ========================================================================== */

$('endVisit').addEventListener('click', async () => {
  const ok = await confirmAction(
    '結束這次家訪？',
    '會清除畫面上的字、對話紀錄、長輩的回應和手寫內容。長輩的資料、常用語和設定會保留。',
    '結束並清除',
  );
  if (!ok) return;
  const snap = { board: visit.board, log: [...visit.log], strokes, picked: new Map(picked), elder: visit.elder };
  wipeVisit();
  buzz(40);
  toast(
    '已清除這次家訪的內容',
    () => {
      visit.board = snap.board;
      visit.log = snap.log;
      visit.elder = snap.elder;
      saveVisit();
      applyElder();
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
   Elder profiles
   ========================================================================== */

/** Applies the active elder's profile (or the device defaults) to the whole app. */
function applyElder() {
  const e = activeElder();
  // Header: with profiles turned off, the app name takes the picker's place.
  $('elderBtn').hidden = !ENABLE_ELDERS;
  $('brand').classList.toggle('sr-only', ENABLE_ELDERS);
  $('elderName').textContent = e ? e.name : '選擇長輩';
  $('elderBtn').classList.toggle('has-elder', Boolean(e));
  const note = $('elderNote');
  note.textContent = e?.note ? `${e.name}：${e.note}` : '';
  note.hidden = !e?.note;
  // Cards
  const show = e?.needs ? new Set(e.needs) : null;
  document.querySelectorAll<HTMLElement>('[data-need]').forEach((c) => (c.hidden = Boolean(show && !show.has(c.dataset.need!))));
  // The 是不是 wall shows the first six visible needs only.
  let n = 0;
  document.querySelectorAll<HTMLElement>('.needs-wall [data-need]').forEach((c) => {
    if (c.hidden) return;
    if (++n > 6) c.hidden = true;
  });
  document.body.classList.toggle('elder-big', Boolean(e?.big));
  document.body.classList.toggle('elder-simple', Boolean(e?.big || e?.cond.includes('dementia')));
  applyTheme();
  sizeBoard();
  if (!editing) {
    filter = 'all';
  }
  renderFilter();
  renderPhrases();
}

/** Derives the profile's settings from its conditions. Manual tweaks afterwards stay until conditions change. */
function applyConditions(e: Elder) {
  const has = (c: Condition) => e.cond.includes(c);
  e.startTab = has('speech') ? 'respond' : 'speak';
  e.autoSpeak = has('vision') ? true : undefined;
  e.rate = has('vision') ? 0.7 : undefined;
  e.big = has('tremor');
  e.needs = has('dementia') ? [...CORE_NEEDS] : null;
}

function condSummary(e: Elder) {
  return e.cond.map((c) => CONDITIONS.find((x) => x.id === c)?.label).filter(Boolean).join('、');
}

async function startWithElder(id: string | undefined) {
  if (id === visit.elder) {
    $<HTMLDialogElement>('eldersSheet').close();
    return;
  }
  const hadContent = Boolean(visit.board || visit.log.length || strokes.length || picked.size);
  if (hadContent) {
    const ok = await confirmAction('換一位長輩？', '畫面上的字、對話紀錄、長輩的回應和手寫內容會清除。', '換長輩並清除');
    if (!ok) return;
  }
  $<HTMLDialogElement>('eldersSheet').close();
  const keepElder = id;
  wipeVisit();
  visit.elder = keepElder;
  saveVisit();
  applyElder();
  const e = activeElder();
  if (e) {
    switchTab(e.startTab);
    toast(`開始和「${e.name}」家訪`);
  }
  buzz(20);
}

function renderElders() {
  const list = $('elderList');
  list.innerHTML = '';
  $('elderEmpty').hidden = elders.length > 0;
  for (const e of elders) {
    const li = document.createElement('li');
    li.className = 'elder-row';
    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'elder-pick';
    main.setAttribute('aria-current', String(e.id === visit.elder));
    main.innerHTML = '<span class="elder-pick-name"></span><span class="elder-pick-meta"></span>';
    main.querySelector('.elder-pick-name')!.textContent = e.name;
    main.querySelector('.elder-pick-meta')!.textContent = [condSummary(e), e.note].filter(Boolean).join('・') || '沒有填狀況';
    main.addEventListener('click', () => startWithElder(e.id));
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn btn-icon elder-edit';
    edit.innerHTML = icon('pencil', 22);
    edit.setAttribute('aria-label', `編輯「${e.name}」`);
    edit.addEventListener('click', () => openEditor(e.id));
    li.append(main, edit);
    list.append(li);
  }
  $('elderNone').hidden = !visit.elder;
}

$('elderBtn').addEventListener('click', () => {
  renderElders();
  $<HTMLDialogElement>('eldersSheet').showModal();
});
$('elderNone').addEventListener('click', () => startWithElder(undefined));
$('elderAdd').addEventListener('click', () => openEditor(null));

/* ---------- Editor ---------- */

let draft: Elder | null = null;
let draftIsNew = false;

function blankElder(): Elder {
  return { id: uid(), name: '', note: '', cond: [], startTab: 'speak', big: false, needs: null };
}

function openEditor(id: string | null) {
  const found = id ? elders.find((e) => e.id === id) : null;
  draftIsNew = !found;
  draft = found ? JSON.parse(JSON.stringify(found)) : blankElder();
  $('editorTitle').textContent = draftIsNew ? '新增長輩' : '編輯長輩資料';
  $<HTMLInputElement>('edName').value = draft!.name;
  $<HTMLInputElement>('edNote').value = draft!.note;
  $('edDelete').hidden = draftIsNew;
  renderEditor();
  $<HTMLDialogElement>('editorSheet').showModal();
  if (draftIsNew) $('edName').focus();
}

function renderEditor() {
  if (!draft) return;
  const d = draft;
  // Conditions
  const cw = $('edConds');
  cw.innerHTML = '';
  for (const c of CONDITIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cond';
    b.setAttribute('aria-pressed', String(d.cond.includes(c.id)));
    b.innerHTML = `<span class="cond-box">${icon('check', 20, 3)}</span><span class="cond-label"></span><span class="cond-effect"></span>`;
    b.querySelector('.cond-label')!.textContent = c.label;
    b.querySelector('.cond-effect')!.textContent = c.effect;
    b.addEventListener('click', () => {
      d.cond = d.cond.includes(c.id) ? d.cond.filter((x) => x !== c.id) : [...d.cond, c.id];
      applyConditions(d);
      renderEditor();
      buzz();
    });
    cw.append(b);
  }
  // Fine-tuning
  const set = (sel: string, attr: string, val: string) =>
    document.querySelectorAll(`#editorSheet [${sel}]`).forEach((x) => x.setAttribute('aria-checked', String(x.getAttribute(attr) === val)));
  set('data-ed-start', 'data-ed-start', d.startTab);
  set('data-ed-speak', 'data-ed-speak', d.autoSpeak === undefined ? 'default' : String(d.autoSpeak));
  set('data-ed-big', 'data-ed-big', String(d.big));
  // Needs
  const nw = $('edNeeds');
  nw.innerHTML = '';
  for (const n of NEEDS) {
    const on = !d.needs || d.needs.includes(n.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip need-chip';
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `${icon(n.icon, 20)}<span></span>`;
    b.querySelector('span')!.textContent = n.text;
    b.addEventListener('click', () => {
      const cur = d.needs ?? NEEDS.map((x) => x.id);
      const next = cur.includes(n.id) ? cur.filter((x) => x !== n.id) : NEEDS.map((x) => x.id).filter((x) => x === n.id || cur.includes(x));
      d.needs = next.length === NEEDS.length ? null : next;
      if (d.needs && d.needs.length === 0) d.needs = [n.id]; // keep at least one card
      renderEditor();
    });
    nw.append(b);
  }
  $('edNeedCount').textContent = `顯示 ${d.needs ? d.needs.length : NEEDS.length} / ${NEEDS.length} 張`;
}

document.querySelectorAll<HTMLButtonElement>('[data-ed-start]').forEach((b) =>
  b.addEventListener('click', () => {
    if (!draft) return;
    draft.startTab = b.dataset.edStart as Elder['startTab'];
    renderEditor();
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-ed-speak]').forEach((b) =>
  b.addEventListener('click', () => {
    if (!draft) return;
    const v = b.dataset.edSpeak;
    draft.autoSpeak = v === 'default' ? undefined : v === 'true';
    renderEditor();
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-ed-big]').forEach((b) =>
  b.addEventListener('click', () => {
    if (!draft) return;
    draft.big = b.dataset.edBig === 'true';
    renderEditor();
  }),
);

$('edSave').addEventListener('click', () => {
  if (!draft) return;
  const name = $<HTMLInputElement>('edName').value.trim();
  if (!name) {
    $('edName').focus();
    toast('請先填長輩的稱呼');
    return;
  }
  draft.name = name;
  draft.note = $<HTMLInputElement>('edNote').value.trim();
  const i = elders.findIndex((e) => e.id === draft!.id);
  if (i >= 0) elders[i] = draft;
  else elders.unshift(draft);
  saveElders();
  $<HTMLDialogElement>('editorSheet').close();
  const wasNew = draftIsNew;
  const id = draft.id;
  draft = null;
  if (wasNew) {
    startWithElder(id);
  } else {
    applyElder();
    renderElders();
    toast('已儲存長輩資料');
  }
});

$('edDelete').addEventListener('click', async () => {
  if (!draft) return;
  const e = draft;
  const ok = await confirmAction(`刪除「${e.name}」？`, '這位長輩的設定和專用常用語都會刪掉，不能復原。', '刪除');
  if (!ok) return;
  elders = elders.filter((x) => x.id !== e.id);
  phrases = phrases.filter((p) => p.elder !== e.id);
  saveElders();
  savePhrases();
  $<HTMLDialogElement>('editorSheet').close();
  draft = null;
  if (visit.elder === e.id) {
    visit.elder = undefined;
    saveVisit();
  }
  applyElder();
  renderElders();
  toast(`已刪除「${e.name}」`);
});

/** Clears everything about the current patient. Settings and phrases stay. */
function wipeVisit() {
  if (wantListening) $('dictateBtn').click();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  visit.board = '';
  visit.log = [];
  visit.elder = undefined;
  saveVisit();
  strokes = [];
  redraw();
  clearPicked();
  setBoard('');
  typeInput.value = '';
  renderLogCount();
  if (!holdup.hidden) putDown();
  applyElder();
  switchTab('speak');
}

/* ==========================================================================
   Auto-clear: if staff forget 結束家訪, idle visit content is wiped
   ========================================================================== */

function hasVisitContent() {
  return Boolean(visit.board || visit.log.length || strokes.length || picked.size || typeInput.value || visit.elder);
}

function checkAutoClear() {
  const hours = settings.autoClearHours;
  if (!hours || !visit.last || !hasVisitContent()) return;
  if (Date.now() - visit.last < hours * 3600_000) return;
  wipeVisit();
  // No undo here on purpose: the point is that old patient data is gone.
  toast(`超過 ${hours} 小時沒有使用，已自動清除上次家訪的內容`, undefined);
}

// Activity that is not saved to storage still counts as use.
['pointerdown', 'keydown'].forEach((ev) =>
  document.addEventListener(ev, () => {
    if (hasVisitContent()) visit.last = Date.now();
  }, { passive: true }),
);
// Persist the timestamp when the page is hidden, so a closed tab is measured correctly.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (visit.last) save(KEYS.visit, visit);
  } else {
    checkAutoClear();
  }
});
window.setInterval(checkAutoClear, 60_000);

/* ==========================================================================
   Boot
   ========================================================================== */

renderSettings();
renderFilter();
renderPhrases();
renderLogCount();
// Check before restoring the board: restoring saves the visit and would reset its idle clock.
checkAutoClear();
applyElder();
setBoard(visit.board);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const base = document.body.dataset.base ?? '/';
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {});
  });
}
