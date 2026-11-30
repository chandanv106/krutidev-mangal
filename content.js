/*
 * Runs inside web pages.
 *  - On a site that is turned ON, three typing modes:
 *      kruti    - Kruti Dev keys become Unicode Hindi as you type
 *      hinglish - "ram kumar" + Space becomes "राम कुमार" (suggestion box like Google Input Tools)
 *      english  - nothing is changed
 *    Kruti Dev pastes are converted, and a small bar above the box offers
 *    the mode switch, "convert this box" and "AI check".
 *  - On any site: answers the right-click menu (convert / replace the selection).
 */
(() => {
  if (window.__kdMangalLoaded) return;
  window.__kdMangalLoaded = true;

  const KD = window.KrutiDev;
  const settings = { mode: "kruti", paste: "auto", aiAfterPaste: false, sites: [] };
  const MODES = ["kruti", "hinglish", "english"];
  const MODE_NAMES = { kruti: "कृतिदेव", hinglish: "Hinglish", english: "English" };
  let enabled = false;
  let busy = false;      // true while we write into a box ourselves
  let word = null;       // the Kruti Dev word being typed: { el, start, raw, len }

  chrome.storage.local.get(settings, (s) => {
    Object.assign(settings, s);
    enabled = settings.sites.includes(location.origin);
  });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [k, v] of Object.entries(changes)) if (k in settings) settings[k] = v.newValue;
    enabled = settings.sites.includes(location.origin);
    if (!enabled) { hideBar(); closeComp(); }
    else updateBar();
  });

  // ---------------------------------------------------------------- fields
  const TEXT_INPUT_TYPES = /^(text|search|url|tel)$/i;

  function isTextField(el) {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.tagName === "TEXTAREA") return true;
    return el.tagName === "INPUT" && TEXT_INPUT_TYPES.test(el.type);
  }
  const isRichField = (el) => !!(el && el.isContentEditable);
  const isField = (el) => isTextField(el) || isRichField(el);

  function deepActive() {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    return el;
  }
  const eventTarget = (e) => (e.composedPath ? e.composedPath()[0] : e.target);

  /** Replace characters start..end of an input/textarea, keeping Ctrl+Z and site events working. */
  function replaceRange(el, start, end, text) {
    el.focus();
    el.setSelectionRange(start, end);
    busy = true;
    let ok = false;
    try {
      ok = text === "" ? (start === end ? true : document.execCommand("delete"))
                       : document.execCommand("insertText", false, text);
    } catch (_) { ok = false; }
    busy = false;
    if (!ok) {
      el.setRangeText(text, start, end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function insertAtSelection(el, text) {
    if (isTextField(el)) {
      if (el.tagName === "INPUT") text = text.replace(/\s*\n\s*/g, " ");
      const start = el.selectionStart;
      replaceRange(el, start, el.selectionEnd, text);
      return { start, end: start + text.length };
    }
    busy = true;
    document.execCommand("insertText", false, text);
    busy = false;
    return null;
  }

  const getFieldText = (el) => (isTextField(el) ? el.value : el.innerText);

  function setFieldText(el, text) {
    if (isTextField(el)) return replaceRange(el, 0, el.value.length, text);
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    busy = true;
    document.execCommand("insertText", false, text);
    busy = false;
  }

  // ------------------------------------------------------- live typing
  const typingActive = (el) => enabled && settings.mode === "kruti" && isTextField(el);

  function typeChars(el, chars) {
    const caret = el.selectionStart === el.selectionEnd ? el.selectionStart : -1;
    if (!word || word.el !== el || caret !== word.start + word.len) {
      if (el.selectionStart !== el.selectionEnd) replaceRange(el, el.selectionStart, el.selectionEnd, "");
      word = { el, start: el.selectionStart, raw: "", len: 0 };
    }
    word.raw += chars;
    renderWord();
  }

  function renderWord() {
    const text = KD.toUnicode(word.raw);
    replaceRange(word.el, word.start, word.start + word.len, text);
    word.len = text.length;
  }

  function backspace(el) {
    const caret = el.selectionStart === el.selectionEnd ? el.selectionStart : -1;
    if (!word || word.el !== el || caret !== word.start + word.len || !word.raw) return false;
    word.raw = word.raw.slice(0, -1);
    renderWord();
    if (!word.raw) word = null;
    return true;
  }

  // keydown (capture, on window) runs before the site's own key handlers, so a
  // site that blocks English letters cannot stop Kruti Dev keys from arriving.
  window.addEventListener("keydown", (e) => {
    if (!enabled || e.isComposing) return;
    const el = eventTarget(e);
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "k" || e.key === "K") && isTextField(el)) {
      e.preventDefault();
      cycleMode();
      return;
    }
    if (hinglishActive(el)) {
      if (hinglishKey(e, el)) e.preventDefault();
      return;
    }
    if (!typingActive(el)) return;
    if (e.ctrlKey || e.metaKey) { word = null; return; }
    if (e.altKey) return;                       // Alt-codes arrive later through beforeinput
    if (e.key === "Backspace") {
      if (backspace(el)) e.preventDefault();
      return;
    }
    if (e.key.length === 1) {
      if (e.key === " ") { word = null; return; }
      e.preventDefault();
      typeChars(el, e.key);
      return;
    }
    if (e.key !== "Shift" && e.key !== "CapsLock") word = null;   // arrows, Enter, Tab, Delete...
  }, true);

  // Anything typed another way (Alt+0216 style codes, on-screen keyboard)
  document.addEventListener("beforeinput", (e) => {
    if (busy) return;
    const el = eventTarget(e);
    if (hinglishActive(el) && e.inputType === "insertText" && e.data) {
      // text that arrived without key presses (on-screen keyboard, autofill)
      e.preventDefault();
      for (const ch of e.data) {
        if (/[a-zA-Z]/.test(ch)) {
          if (!comp || comp.el !== el) { if (comp) commitComp(""); comp = { el, raw: "", sel: 0, cands: [] }; }
          comp.raw += ch;
        } else if (comp) {
          commitComp(ch);
        } else {
          queueInsert(el, ch);
        }
      }
      if (comp) refreshComp();
      return;
    }
    if (!typingActive(el)) return;
    if (e.inputType === "insertText" && e.data && !/^\s+$/.test(e.data)) {
      e.preventDefault();
      // Several characters at once (on-screen keyboard, autofill): spaces end words
      for (const part of e.data.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          word = null;
          replaceRange(el, el.selectionStart, el.selectionEnd, part);
        } else {
          typeChars(el, part);
        }
      }
    } else {
      word = null;
    }
  }, true);

  document.addEventListener("mousedown", (e) => {
    word = null;
    if (comp && !(host && e.composedPath().includes(host))) commitComp("");
  }, true);

  function setMode(mode) {
    if (comp) commitComp("");
    settings.mode = mode;
    word = null;
    chrome.storage.local.set({ mode });
    updateBar();
  }

  function cycleMode() {
    const next = MODES[(MODES.indexOf(settings.mode) + 1) % MODES.length];
    setMode(next);
    toast(`टाइपिंग: ${MODE_NAMES[next]}  (Alt+K से बदलें)`);
  }

  // ------------------------------------------------------ Hinglish typing
  // Letters collect in a small box under the field (so sites that block English
  // letters cannot interfere); Space puts the chosen Hindi word into the field.
  const hinglishActive = (el) => enabled && settings.mode === "hinglish" && isTextField(el);
  const suggestCache = new Map();
  let comp = null;          // { el, raw, sel, cands }
  let insertQueue = Promise.resolve();
  let suggestTimer = null;

  function hinglishKey(e, el) {
    if (e.ctrlKey || e.metaKey || e.altKey) { if (comp) commitComp(""); return false; }
    const k = e.key;
    if (/^[a-zA-Z]$/.test(k)) {
      if (!comp || comp.el !== el) { if (comp) commitComp(""); comp = { el, raw: "", sel: 0, cands: [] }; }
      comp.raw += k;
      comp.sel = 0;
      refreshComp();
      return true;
    }
    if (!comp) {
      if (k === "|") { queueInsert(el, "।"); return true; }
      return false;
    }
    switch (k) {
      case "Backspace":
        comp.raw = comp.raw.slice(0, -1);
        comp.sel = 0;
        if (comp.raw) refreshComp(); else closeComp();
        return true;
      case "Escape": {             // keep it in English letters
        const c = comp;
        closeComp();
        queueInsert(c.el, c.raw);
        return true;
      }
      case "ArrowDown": case "ArrowUp": {
        const n = comp.cands.length;
        if (n) comp.sel = (comp.sel + (k === "ArrowDown" ? 1 : n - 1)) % n;
        renderComp();
        return true;
      }
      case " ": commitComp(" "); return true;
      case "Enter": commitComp(""); return true;
      case "Tab": commitComp(""); return false;
      default:
        if (k.length === 1) { commitComp(k === "|" ? "।" : k); return true; }
        if (k !== "Shift" && k !== "CapsLock") commitComp("");
        return false;
    }
  }

  async function suggestions(raw) {
    const key = raw.toLowerCase();
    if (suggestCache.has(key)) return suggestCache.get(key);
    let cands = null;
    try {
      const res = await chrome.runtime.sendMessage({ type: "translit", text: raw });
      if (res && res.cands && res.cands.length) cands = res.cands;
    } catch (_) {}
    const list = cands ? [...cands] : [Translit.toHindi(raw)];
    if (!list.includes(raw)) list.push(raw);          // last choice: keep the English letters
    if (cands) suggestCache.set(key, list);
    return list;
  }

  function refreshComp() {
    const c = comp;
    c.cands = suggestCache.get(c.raw.toLowerCase()) || [];
    renderComp();
    clearTimeout(suggestTimer);
    if (c.cands.length) return;
    suggestTimer = setTimeout(async () => {
      const raw = c.raw;
      const list = await suggestions(raw);
      if (comp === c && c.raw === raw) { c.cands = list; renderComp(); }
    }, 60);
  }

  function commitComp(after) {
    const c = comp;
    if (!c) return;
    closeComp();
    const ready = c.cands.length ? Promise.resolve(c.cands[c.sel] ?? c.cands[0]) : suggestions(c.raw).then((l) => l[0]);
    const timed = Promise.race([ready, new Promise((r) => setTimeout(() => r(Translit.toHindi(c.raw)), 2500))]);
    queueInsert(c.el, timed.then((text) => text + after));
  }

  /** Insert in order, even when an earlier word is still waiting for its suggestion. */
  function queueInsert(el, textOrPromise) {
    insertQueue = insertQueue.then(async () => {
      const text = await textOrPromise;
      if (!text) return;
      if (deepActive() === el) {
        replaceRange(el, el.selectionStart, el.selectionEnd, text);
      } else {
        el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }).catch(() => {});
  }

  /** Hinglish words in a whole text -> Hindi, leaving Hindi, numbers and punctuation alone. */
  async function hinglishText(text) {
    const words = [...new Set(text.match(/[A-Za-z]+/g) || [])];
    const map = new Map();
    for (let i = 0; i < words.length; i += 6) {
      await Promise.all(words.slice(i, i + 6).map(async (w) => map.set(w, (await suggestions(w))[0])));
    }
    return text.replace(/[A-Za-z]+/g, (w) => map.get(w) || w);
  }

  // ------------------------------------------------------------- paste
  const KRUTI_FONT = /kruti|devlys/i;

  /** Word/Excel copies carry the font name; convert only the runs typed in Kruti Dev. */
  function convertHtml(html, plain) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join(" ");
    const def = css.match(/(?:p\.MsoNormal|body|\bp|div\.MsoNormal|td)[^{}]*\{[^}]*?font-family:\s*([^;}]+)/i);
    const defaultFont = def ? def[1] : "";
    const fallbackKruti = KD.looksLikeKruti(plain);
    const BLOCK = /^(P|DIV|LI|TR|H[1-6]|TABLE|UL|OL|BLOCKQUOTE|SECTION)$/;
    let out = "";

    const fontOf = (node) => {
      for (let n = node.parentElement; n; n = n.parentElement) {
        if (n.style && n.style.fontFamily) return n.style.fontFamily;
        const face = n.getAttribute && n.getAttribute("face");
        if (face) return face;
      }
      return defaultFont;
    };

    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          const t = child.nodeValue.replace(/ /g, " ").replace(/[\r\n\t ]+/g, " ");
          if (!t.trim() && /\n$|^$/.test(out)) continue;
          const font = fontOf(child);
          const kruti = font ? KRUTI_FONT.test(font) : fallbackKruti;
          out += kruti ? KD.toUnicode(t) : t;
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const tag = child.tagName;
          if (tag === "STYLE" || tag === "SCRIPT" || tag === "HEAD" || tag === "TITLE") continue;
          if (tag === "BR") { out += "\n"; continue; }
          const block = BLOCK.test(tag);
          if (block && out && !out.endsWith("\n")) out += "\n";
          walk(child);
          if (tag === "TD" || tag === "TH") out += "\t";
          if (block && !out.endsWith("\n")) out += "\n";
        }
      }
    };
    walk(doc.body || doc.documentElement);
    return out.replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\n{2,}/g, "\n").trim();
  }

  document.addEventListener("paste", (e) => {
    if (!enabled || settings.paste === "never") return;
    const el = deepActive();
    if (!isField(el)) return;
    const html = e.clipboardData.getData("text/html");
    const plain = e.clipboardData.getData("text/plain");
    let out = null;
    if (html && KRUTI_FONT.test(html)) out = convertHtml(html, plain);
    else if (KD.looksLikeKruti(plain) || (settings.paste === "always" && settings.mode === "kruti" && !/[\u0900-\u097F]/.test(plain))) out = KD.toUnicode(plain);
    else if (settings.mode === "hinglish" && isTextField(el) && /[A-Za-z]/.test(plain)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (comp) commitComp("");
      const start = el.selectionStart;
      const end = el.selectionEnd;
      toast("Hinglish → हिंदी बदल रहा है…", [], 30000);
      hinglishText(plain).then((hindi) => {
        if (el.tagName === "INPUT") hindi = hindi.replace(/\s*\n\s*/g, " ");
        replaceRange(el, start, end, hindi);
        toast("Hinglish से हिंदी (मंगल) में बदला गया", [
          { label: "वापस करें (Undo)", run: () => { if (el.value.slice(start, start + hindi.length) === hindi) replaceRange(el, start, start + hindi.length, plain); } },
          { label: "✨ AI जाँच", run: () => aiCheck(el) },
        ]);
      });
      return;
    }
    if (out == null || out === plain) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    word = null;
    const range = insertAtSelection(el, out);
    const actions = [];
    if (range) {
      actions.push({
        label: "वापस करें (Undo)",
        run: () => {
          if (el.value.slice(range.start, range.end) === out) replaceRange(el, range.start, range.end, plain);
        },
      });
    }
    actions.push({ label: "✨ AI जाँच", run: () => aiCheck(el) });
    toast("कृतिदेव से मंगल (Unicode) में बदला गया", actions);
    if (settings.aiAfterPaste) aiCheck(el);
  }, true);

  // ---------------------------------------------------------- AI check
  async function aiCheck(el) {
    const text = getFieldText(el);
    if (!text.trim()) return toast("बॉक्स खाली है");
    toast("AI जाँच रहा है…", [], 60000);
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "ai", mode: "correct", text });
    } catch (err) {
      res = { error: "Extension reload हुआ है — पेज refresh करें" };
    }
    if (!res || res.error) return toast("AI: " + ((res && res.error) || "कोई जवाब नहीं"), [], 8000);
    if (res.text.trim() === text.trim()) return toast("✓ कोई गलती नहीं मिली");
    showReview(el, text, res.text);
  }

  /** Word-level diff so the user sees exactly what the AI wants to change. */
  function diffWords(a, b) {
    const A = a.split(/(\s+)/);
    const B = b.split(/(\s+)/);
    if (A.length * B.length > 4e6) return [{ type: "del", text: a }, { type: "add", text: b }];
    const dp = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
    for (let i = A.length - 1; i >= 0; i--)
      for (let j = B.length - 1; j >= 0; j--)
        dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const ops = [];
    let i = 0, j = 0;
    while (i < A.length && j < B.length) {
      if (A[i] === B[j]) { ops.push({ type: "same", text: A[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ type: "del", text: A[i++] });
      else ops.push({ type: "add", text: B[j++] });
    }
    while (i < A.length) ops.push({ type: "del", text: A[i++] });
    while (j < B.length) ops.push({ type: "add", text: B[j++] });
    return ops;
  }

  // ---------------------------------------------------------------- UI
  let host, shadow, bar, toastBox, toastTimer, barField, compBox;

  function renderComp() {
    ui();
    const c = comp;
    if (!c) return;
    compBox.innerHTML = "";
    const raw = document.createElement("div");
    raw.className = "raw";
    raw.textContent = c.raw;
    compBox.appendChild(raw);
    if (!c.cands.length) {
      const wait = document.createElement("div");
      wait.className = "c";
      wait.textContent = "…";
      compBox.appendChild(wait);
    }
    c.cands.forEach((text, i) => {
      const row = document.createElement("div");
      row.className = "c" + (i === c.sel ? " sel" : "") + (text === c.raw ? " en" : "");
      row.textContent = text === c.raw ? `${text} (English)` : text;
      row.addEventListener("click", () => { c.sel = i; commitComp(" "); });
      compBox.appendChild(row);
    });
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = "Space = लगाएँ · ↑↓ = दूसरा शब्द · Esc = English";
    compBox.appendChild(hint);

    compBox.style.display = "block";
    const r = c.el.getBoundingClientRect();
    const h = compBox.offsetHeight;
    const top = r.bottom + 4 + h <= innerHeight ? r.bottom + 4 : Math.max(0, r.top - h - 40);
    compBox.style.top = `${top}px`;
    compBox.style.left = `${Math.max(4, Math.min(r.left, innerWidth - compBox.offsetWidth - 4))}px`;
  }

  function closeComp() {
    comp = null;
    clearTimeout(suggestTimer);
    if (compBox) compBox.style.display = "none";
  }

  function ui() {
    if (shadow) return shadow;
    host = document.createElement("kd-mangal-ui");
    host.style.cssText = "all:initial;position:fixed;top:0;left:0;z-index:2147483647;";
    shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: Mangal, "Nirmala UI", "Noto Sans Devanagari", system-ui, sans-serif; }
        .bar { position: fixed; display: none; gap: 4px; padding: 3px; background: #1f2937; border-radius: 8px;
               box-shadow: 0 4px 14px rgba(0,0,0,.25); }
        .bar button, .toast button, .review button { border: 0; border-radius: 6px; padding: 5px 9px; font-size: 13px;
               cursor: pointer; background: #374151; color: #fff; white-space: nowrap; }
        .bar button:hover, .toast button:hover { background: #4b5563; }
        .bar .on { background: #ea580c; } .bar .on:hover { background: #c2410c; }
        .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); display: none; align-items: center;
                 gap: 10px; max-width: 90vw; padding: 10px 14px; background: #111827; color: #fff; border-radius: 10px;
                 font-size: 14px; box-shadow: 0 6px 20px rgba(0,0,0,.3); }
        .toast .msg { white-space: pre-wrap; }
        .shade { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; }
        .review { width: min(720px, 94vw); max-height: 84vh; display: flex; flex-direction: column; background: #fff;
                  color: #111; border-radius: 12px; overflow: hidden; }
        .review h3 { margin: 0; padding: 14px 18px; font-size: 17px; border-bottom: 1px solid #e5e7eb; }
        .review .note { padding: 8px 18px 0; font-size: 13px; color: #6b7280; }
        .review .text { padding: 12px 18px; overflow: auto; font-size: 18px; line-height: 1.8; white-space: pre-wrap; }
        .review del { background: #fee2e2; color: #991b1b; margin-right: 4px; }
        .review ins { background: #dcfce7; color: #166534; text-decoration: none; font-weight: 600; }
        .review .actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px; border-top: 1px solid #e5e7eb; }
        .review .apply { background: #16a34a; } .review .cancel { background: #6b7280; }
        .comp { position: fixed; display: none; min-width: 180px; background: #fff; color: #111; border: 1px solid #d1d5db;
                border-radius: 8px; box-shadow: 0 6px 18px rgba(0,0,0,.18); overflow: hidden; }
        .comp .raw { padding: 4px 10px; font-size: 13px; color: #6b7280; background: #f3f4f6; font-family: system-ui, sans-serif; }
        .comp .c { padding: 5px 10px; font-size: 18px; cursor: pointer; }
        .comp .c.sel { background: #ffedd5; color: #9a3412; font-weight: 600; }
        .comp .c.en { font-size: 14px; color: #6b7280; font-family: system-ui, sans-serif; }
        .comp .hint { padding: 3px 10px; font-size: 11px; color: #9ca3af; border-top: 1px solid #f3f4f6; }
      </style>
      <div class="bar">
        <button class="mode" data-mode="kruti" title="कृतिदेव कीबोर्ड से टाइप करें (Alt+K)">कृतिदेव</button>
        <button class="mode" data-mode="hinglish" title="ram kumar लिखें → राम कुमार (Alt+K)">Hinglish</button>
        <button class="mode" data-mode="english" title="कुछ न बदलें (Alt+K)">English</button>
        <button class="convert" title="इस बॉक्स का पूरा कृतिदेव टेक्स्ट मंगल में बदलें">⟳ पूरा बदलें</button>
        <button class="ai" title="AI से गलतियाँ जाँचें">✨ AI जाँच</button>
      </div>
      <div class="toast"><span class="msg"></span></div>
      <div class="comp"></div>`;
    (document.body || document.documentElement).appendChild(host);

    bar = shadow.querySelector(".bar");
    toastBox = shadow.querySelector(".toast");
    compBox = shadow.querySelector(".comp");
    compBox.addEventListener("mousedown", (e) => e.preventDefault());
    // keep focus in the page's box when the bar is clicked
    bar.addEventListener("mousedown", (e) => e.preventDefault());
    for (const b of shadow.querySelectorAll(".mode")) b.addEventListener("click", () => setMode(b.dataset.mode));
    shadow.querySelector(".convert").addEventListener("click", () => {
      if (!barField) return;
      word = null;
      const field = barField;
      const before = getFieldText(field);
      const done = (after, what) => {
        if (after === before) return toast(`बदलने के लिए ${what} टेक्स्ट नहीं मिला`);
        setFieldText(field, after);
        toast("पूरा बॉक्स मंगल में बदला गया", [{ label: "✨ AI जाँच", run: () => aiCheck(field) }]);
      };
      if (settings.mode === "hinglish") {
        toast("Hinglish → हिंदी बदल रहा है…", [], 30000);
        hinglishText(before).then((after) => done(after, "Hinglish"));
      } else {
        done(KD.toUnicodeMixed(before), "कृतिदेव");
      }
    });
    shadow.querySelector(".ai").addEventListener("click", () => barField && aiCheck(barField));
    return shadow;
  }

  function updateBar() {
    if (!bar || !barField) return;
    const canType = isTextField(barField);
    for (const b of shadow.querySelectorAll(".mode")) {
      b.style.display = canType ? "" : "none";
      b.classList.toggle("on", b.dataset.mode === settings.mode);
    }
    placeBar();
  }

  function placeBar() {
    if (!bar || !barField || bar.style.display === "none") return;
    const r = barField.getBoundingClientRect();
    if (!r.width && !r.height) return hideBar();
    const h = 34;
    const w = bar.offsetWidth || 260;
    const top = r.top - h - 4 >= 0 ? r.top - h - 4 : r.bottom + 4;
    bar.style.top = `${Math.max(0, Math.min(top, innerHeight - h))}px`;
    bar.style.left = `${Math.max(4, Math.min(r.right - w, innerWidth - w - 4))}px`;
  }

  function showBar(el) {
    ui();
    barField = el;
    bar.style.display = "flex";
    updateBar();
  }
  function hideBar() { if (bar) bar.style.display = "none"; barField = null; }

  document.addEventListener("focusin", (e) => {
    const el = eventTarget(e);
    if (enabled && isField(el)) showBar(el);
  }, true);
  document.addEventListener("focusout", (e) => {
    if (comp && comp.el === eventTarget(e)) commitComp("");
    setTimeout(() => { if (!isField(deepActive())) hideBar(); }, 150);
  }, true);
  window.addEventListener("scroll", placeBar, true);
  window.addEventListener("resize", placeBar);

  function toast(message, actions = [], ms = 4500) {
    ui();
    clearTimeout(toastTimer);
    toastBox.innerHTML = '<span class="msg"></span>';
    toastBox.querySelector(".msg").textContent = message;
    for (const a of actions) {
      const b = document.createElement("button");
      b.textContent = a.label;
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => { toastBox.style.display = "none"; a.run(); });
      toastBox.appendChild(b);
    }
    toastBox.style.display = "flex";
    toastTimer = setTimeout(() => { toastBox.style.display = "none"; }, actions.length ? Math.max(ms, 8000) : ms);
  }

  function showReview(el, original, corrected) {
    ui();
    toastBox.style.display = "none";
    const shade = document.createElement("div");
    shade.className = "shade";
    shade.innerHTML = `
      <div class="review">
        <h3>AI के सुझाए बदलाव</h3>
        <div class="note">लाल = हटेगा, हरा = जुड़ेगा। नाम, नंबर और तारीख ध्यान से देखें, फिर लागू करें।</div>
        <div class="text"></div>
        <div class="actions">
          <button class="cancel">✗ रद्द करें</button>
          <button class="apply">✓ बदलाव लागू करें</button>
        </div>
      </div>`;
    const box = shade.querySelector(".text");
    for (const op of diffWords(original, corrected)) {
      if (op.type === "same") box.appendChild(document.createTextNode(op.text));
      else {
        const n = document.createElement(op.type === "del" ? "del" : "ins");
        n.textContent = op.text;
        box.appendChild(n);
      }
    }
    const close = () => shade.remove();
    shade.querySelector(".cancel").addEventListener("click", close);
    shade.addEventListener("click", (e) => { if (e.target === shade) close(); });
    shade.querySelector(".apply").addEventListener("click", () => {
      close();
      if (getFieldText(el) !== original) return toast("बॉक्स बदल गया है — दोबारा AI जाँच करें");
      word = null;
      setFieldText(el, corrected);
      toast("✓ AI के बदलाव लागू हुए (Ctrl+Z से वापस)");
    });
    shadow.appendChild(shade);
  }

  // ------------------------------------------------- right-click menu
  function selectionInfo() {
    const el = deepActive();
    if (isTextField(el) && el.selectionStart !== el.selectionEnd) {
      return { el, text: el.value.slice(el.selectionStart, el.selectionEnd) };
    }
    const text = String(window.getSelection() || "");
    if (text) return { el: isRichField(el) ? el : null, text };
    if (isField(el)) return { el, text: getFieldText(el), whole: true };
    return { el: null, text: "" };
  }

  function putResult(info, result) {
    if (info.el && info.whole) { setFieldText(info.el, result); return toast("✓ बदल दिया गया"); }
    if (info.el) { insertAtSelection(info.el, result); return toast("✓ बदल दिया गया"); }
    copyText(result);
    toast(`कॉपी हो गया — जहाँ चाहिए वहाँ Ctrl+V करें:\n${result.slice(0, 300)}`, [], 9000);
  }

  function copyText(text) {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.cssText = "position:fixed;opacity:0;";
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === "kd-selection") {
      const info = selectionInfo();
      if (!info.text) return toast("पहले टेक्स्ट चुनें (select करें)");
      putResult(info, KD.toUnicodeMixed(info.text));
    } else if (msg.type === "get-selection") {
      window.__kdPending = selectionInfo();
      reply({ text: window.__kdPending.text });
    } else if (msg.type === "put-result") {
      const info = window.__kdPending;
      window.__kdPending = null;
      if (info) {
        if (info.el) info.el.focus();
        putResult(info, msg.text);
      }
    } else if (msg.type === "toast") {
      toast(msg.text, [], msg.ms || 4500);
    }
  });
})();
