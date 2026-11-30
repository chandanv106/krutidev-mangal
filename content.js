/*
 * Runs inside web pages.
 *  - On a site that is turned ON: Kruti Dev typing becomes Unicode as you type,
 *    Kruti Dev pastes are converted, and a small bar above the box offers
 *    "convert this box" and "AI check".
 *  - On any site: answers the right-click menu (convert / replace the selection).
 */
(() => {
  if (window.__kdMangalLoaded) return;
  window.__kdMangalLoaded = true;

  const KD = window.KrutiDev;
  const settings = { typing: true, paste: "auto", aiAfterPaste: false, sites: [] };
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
    if (!enabled) hideBar();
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
  const typingActive = (el) => enabled && settings.typing && isTextField(el);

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
      toggleTyping();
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

  document.addEventListener("mousedown", () => { word = null; }, true);

  function toggleTyping() {
    settings.typing = !settings.typing;
    word = null;
    chrome.storage.local.set({ typing: settings.typing });
    updateBar();
    toast(settings.typing ? "कृतिदेव टाइपिंग चालू (Alt+K से बंद करें)" : "English टाइपिंग (Alt+K से हिंदी)");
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
    else if (settings.paste === "always" ? !/[ऀ-ॿ]/.test(plain) : KD.looksLikeKruti(plain)) out = KD.toUnicode(plain);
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
  let host, shadow, bar, toastBox, toastTimer, barField;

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
      </style>
      <div class="bar">
        <button class="mode" title="Alt+K"></button>
        <button class="convert" title="इस बॉक्स का पूरा कृतिदेव टेक्स्ट मंगल में बदलें">⟳ पूरा बदलें</button>
        <button class="ai" title="AI से गलतियाँ जाँचें">✨ AI जाँच</button>
      </div>
      <div class="toast"><span class="msg"></span></div>`;
    (document.body || document.documentElement).appendChild(host);

    bar = shadow.querySelector(".bar");
    toastBox = shadow.querySelector(".toast");
    // keep focus in the page's box when the bar is clicked
    bar.addEventListener("mousedown", (e) => e.preventDefault());
    shadow.querySelector(".mode").addEventListener("click", () => toggleTyping());
    shadow.querySelector(".convert").addEventListener("click", () => {
      if (!barField) return;
      word = null;
      const before = getFieldText(barField);
      const after = KD.toUnicodeMixed(before);
      if (after === before) return toast("बदलने के लिए कृतिदेव टेक्स्ट नहीं मिला");
      setFieldText(barField, after);
      toast("पूरा बॉक्स मंगल में बदला गया", [{ label: "✨ AI जाँच", run: () => aiCheck(barField) }]);
    });
    shadow.querySelector(".ai").addEventListener("click", () => barField && aiCheck(barField));
    return shadow;
  }

  function updateBar() {
    if (!bar || !barField) return;
    const mode = shadow.querySelector(".mode");
    const canType = isTextField(barField);
    mode.style.display = canType ? "" : "none";
    mode.textContent = settings.typing ? "⌨ हिंदी (कृतिदेव)" : "⌨ English";
    mode.classList.toggle("on", settings.typing);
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
  document.addEventListener("focusout", () => {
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
