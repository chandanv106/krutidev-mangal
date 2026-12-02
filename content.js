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

  // ------------------------------------------------------- site rules
  // e-Nibandhan (Bihar registry) rejects these symbols and these words anywhere in
  // the text ("List of Unsupported Characters" on the Deed Recital page).
  const SITE_RULES = [{
    match: /(^|\.)enibandhan\.bihar\.gov\.in$/i,
    name: "e-Nibandhan",
    chars: "?!$^~`",
    words: ("onafterprint onafterscriptexecute onanimationcancel onanimationend onanimationiteration onanimationstart " +
      "onauxclick onbeforeactivate onbeforecopy onbeforecut onbeforedeactivate onbeforepaste onbeforeprint " +
      "onbeforescriptexecute onbeforeunload onbegin onblur onbounce oncanplay oncanplaythrough onchange onclick " +
      "onclose oncontextmenu oncopy oncuechange oncut ondblclick ondeactivate ondrag ondragend ondragenter " +
      "ondragleave ondragover ondragstart ondrop ondurationchange onend onended onerror onfinish onfocus onfocusin " +
      "onfocusout onfullscreenchange onhashchange oninput oninvalid onkeydown onkeypress onkeyup onload onloadeddata " +
      "onloadedmetadata onloadend onloadstart onmessage onmousedown onmouseenter onmouseleave onmousemove onmouseout " +
      "onmouseover onmouseup onmousewheel onmozfullscreenchange onpagehide onpageshow onpaste onpause onplay " +
      "onplaying onpointerdown onpointerenter onpointerleave onpointermove onpointerout onpointerover " +
      "onpointerrawupdate onpointerup onpopstate onprogress onreadystatechange onrepeat onreset onresize onscroll " +
      "onsearch onseeked onseeking onselect onselectionchange onselectstart onshow onstart onsubmit ontimeupdate " +
      "ontoggle ontouchend ontouchmove ontouchstart ontransitioncancel ontransitionend ontransitionrun " +
      "ontransitionstart onunhandledrejection onunload onvolumechange onwaiting onwebkitanimationend " +
      "onwebkitanimationiteration onwebkitanimationstart onwebkittransitionend onwheel eval console throw " +
      "javascript onactivate").split(" "),
  }];
  // (tests set __lipisetuTestHost on a local page; real pages can't reach the extension's world)
  const siteHost = window.__lipisetuTestHost || location.hostname;
  const siteRule = SITE_RULES.find((r) => r.match.test(siteHost)) || null;
  const blockedCharRe = siteRule ? new RegExp("[" + siteRule.chars.replace(/[\\\]^-]/g, "\\$&") + "]", "g") : null;
  let lastCharWarning = 0;

  /** Drop the symbols this website refuses, and say so (at most every 8 seconds). */
  function siteSafe(text) {
    if (!blockedCharRe || !text) return text;
    const clean = text.replace(blockedCharRe, "");
    if (clean !== text && Date.now() - lastCharWarning > 8000) {
      lastCharWarning = Date.now();
      setTimeout(() => toast(`${siteRule.name} ये चिन्ह नहीं लेता, इसलिए हटा दिए:  ${siteRule.chars.split("").join("  ")}`, [], 6000), 0);
    }
    return clean;
  }

  /** Blocked words the site may refuse (it matches them inside longer words too, e.g. "evaluation"). */
  function blockedWordsIn(text) {
    if (!siteRule || !text) return [];
    const lower = text.toLowerCase();
    const found = [];
    for (const w of siteRule.words) {
      const i = lower.indexOf(w);
      if (i < 0) continue;
      const whole = (text.slice(0, i).match(/[A-Za-z]*$/)[0] + text.slice(i).match(/^[A-Za-z]*/)[0]);
      found.push(whole.toLowerCase() === w ? w : `${w} ("${whole}" में)`);
    }
    return [...new Set(found)];
  }

  function warnBlockedWords(el) {
    const found = blockedWordsIn(getFieldText(el));
    if (found.length) toast(`⚠ ${siteRule.name} ये शब्द नहीं लेता, बदल दें:\n${found.join(", ")}`, [], 10000);
  }

  // ---------------------------------------------------------------- fields
  const TEXT_INPUT_TYPES = /^(text|search|url|tel)$/i;

  function isTextField(el) {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.tagName === "TEXTAREA") return true;
    return el.tagName === "INPUT" && TEXT_INPUT_TYPES.test(el.type);
  }
  const isRichField = (el) => !!(el && el.isContentEditable);
  const isField = (el) => isTextField(el) || isRichField(el);

  /** The box an event belongs to: an input/textarea, or the root of a rich editor (Quill, CKEditor...). */
  function fieldOf(node) {
    let el = node && node.nodeType === 3 ? node.parentElement : node;
    if (isTextField(el)) return el;
    if (!el || !el.isContentEditable) return el;
    while (el.parentElement && el.parentElement.isContentEditable) el = el.parentElement;
    return el;
  }

  function textNodesIn(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const out = [];
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }

  /** In a rich editor: the n characters just before the caret, and a Range covering them. */
  function richBefore(el, n) {
    const sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return null;
    const caret = sel.getRangeAt(0);
    if (!el.contains(caret.startContainer)) return null;
    const nodes = textNodesIn(el);
    let idx;
    let offset;
    if (caret.startContainer.nodeType === 3) {
      idx = nodes.indexOf(caret.startContainer);
      offset = caret.startOffset;
    } else {
      idx = -1;
      for (let i = nodes.length - 1; i >= 0; i--) {
        if (caret.comparePoint(nodes[i], nodes[i].length) <= 0) { idx = i; offset = nodes[i].length; break; }
      }
    }
    const range = caret.cloneRange();
    if (idx < 0 || n === 0) return { text: "", range };
    let text = "";
    let need = n;
    for (let i = idx; i >= 0 && need > 0; i--) {
      const node = nodes[i];
      const end = i === idx ? offset : node.length;
      const take = Math.min(need, end);
      text = node.data.slice(end - take, end) + text;
      range.setStart(node, end - take);
      need -= take;
    }
    return { text, range };
  }

  /** The n characters before the caret, or null when text is selected. */
  function textBefore(el, n) {
    if (isTextField(el)) {
      if (el.selectionStart !== el.selectionEnd) return null;
      return el.value.slice(Math.max(0, el.selectionStart - n), el.selectionStart);
    }
    const b = richBefore(el, n);
    return b ? b.text : null;
  }

  /** Replace the n characters before the caret with text. */
  function replaceBefore(el, n, text) {
    // A lone matra (ि typed first in Kruti Dev) joins the space before it into one
    // on-screen letter, and browsers will not select half of it. Replace the letter
    // before it too, writing it back unchanged.
    const before = n ? textBefore(el, n + 4) : null;
    if (before && before.length > n) {
      let lead = 0;
      while (lead < before.length - n && /^\p{M}/u.test(before.slice(before.length - n - lead))) lead++;
      if (lead) {
        text = before.slice(before.length - n - lead, before.length - n) + text;
        n += lead;
      }
    }
    if (isTextField(el)) {
      const c = el.selectionStart;
      return replaceRange(el, c - n, c, text);
    }
    const b = richBefore(el, n);
    if (!b) return;
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(b.range);
    busy = true;
    try {
      if (text) document.execCommand("insertText", false, text);
      else if (n) document.execCommand("delete");
    } finally { busy = false; }
  }

  function deleteSelection(el) {
    if (isTextField(el)) {
      if (el.selectionStart !== el.selectionEnd) replaceRange(el, el.selectionStart, el.selectionEnd, "");
      return;
    }
    const sel = window.getSelection();
    if (sel.rangeCount && !sel.isCollapsed) {
      busy = true;
      try { document.execCommand("delete"); } finally { busy = false; }
    }
  }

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
    text = siteSafe(text);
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
    text = siteSafe(text);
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
  const typingActive = (el) => enabled && settings.mode === "kruti" && isField(el);

  // The word being typed is still "live" while the text just before the caret
  // is exactly what we last wrote for it.
  const wordIsLive = (el) => word && word.el === el && word.rendered && textBefore(el, word.rendered.length) === word.rendered;

  function typeChars(el, chars) {
    if (!wordIsLive(el)) {
      deleteSelection(el);
      word = { el, raw: "", rendered: "" };
    }
    word.raw += chars;
    renderWord();
  }

  function renderWord() {
    const text = siteSafe(KD.toUnicode(word.raw));
    replaceBefore(word.el, word.rendered.length, text);
    word.rendered = text;
  }

  function backspace(el) {
    if (!word || !word.raw || !wordIsLive(el)) return false;
    word.raw = word.raw.slice(0, -1);
    renderWord();
    if (!word.raw) word = null;
    return true;
  }

  // keydown (capture, on window) runs before the site's own key handlers, so a
  // site that blocks English letters cannot stop Kruti Dev keys from arriving.
  window.addEventListener("keydown", (e) => {
    if (!enabled || e.isComposing) return;
    const el = fieldOf(eventTarget(e));
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "k" || e.key === "K") && isField(el)) {
      e.preventDefault();
      cycleMode();
      return;
    }
    // In Kruti Dev mode ~ ^ ` are letter keys (् ‘ ृ) and get converted; elsewhere they would
    // reach the box as they are, which this site refuses.
    if (blockedCharRe && isField(el) && e.key.length === 1 && siteRule.chars.includes(e.key) &&
        !e.ctrlKey && !e.metaKey && !typingActive(el)) {
      e.preventDefault();
      if (comp) commitComp("");
      siteSafe(e.key);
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
    const el = fieldOf(eventTarget(e));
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
          deleteSelection(el);
          replaceBefore(el, 0, part);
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
  const hinglishActive = (el) => enabled && settings.mode === "hinglish" && isField(el);
  const suggestCache = new Map();
  let comp = null;          // { el, raw, sel, cands }
  let insertQueue = Promise.resolve();
  let savedRange = null;    // caret of a rich editor, for words finished after it lost focus

  function rememberCaret(el) {
    if (isTextField(el)) return;
    const sel = window.getSelection();
    if (sel.rangeCount && el.contains(sel.getRangeAt(0).startContainer)) savedRange = { el, range: sel.getRangeAt(0).cloneRange() };
  }
  let suggestTimer = null;

  function hinglishKey(e, el) {
    if (e.ctrlKey || e.metaKey || e.altKey) { if (comp) commitComp(""); return false; }
    const k = e.key;
    if (/^[a-zA-Z]$/.test(k)) {
      if (!comp || comp.el !== el) { if (comp) commitComp(""); comp = { el, raw: "", sel: 0, cands: [] }; rememberCaret(el); }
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

  /** The user picked something other than the first suggestion: put it first from now on. */
  function learn(raw, chosen) {
    const key = raw.toLowerCase();
    const list = suggestCache.get(key);
    if (list) suggestCache.set(key, [chosen, ...list.filter((x) => x !== chosen)]);
    chrome.runtime.sendMessage({ type: "learn", raw, word: chosen }).catch(() => {});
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
    if (c.sel > 0 && c.cands[c.sel]) learn(c.raw, c.cands[c.sel]);
    const timed = Promise.race([ready, new Promise((r) => setTimeout(() => r(Translit.toHindi(c.raw)), 2500))]);
    queueInsert(c.el, timed.then((text) => text + after));
  }

  /** Insert in order, even when an earlier word is still waiting for its suggestion. */
  function queueInsert(el, textOrPromise) {
    insertQueue = insertQueue.then(async () => {
      const text = siteSafe(await textOrPromise);
      if (!text) return;
      const focused = deepActive() === el || el.contains(deepActive());
      if (isTextField(el)) {
        if (focused) replaceRange(el, el.selectionStart, el.selectionEnd, text);
        else {
          el.setRangeText(text, el.selectionStart, el.selectionEnd, "end");
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } else if (focused) {
        deleteSelection(el);
        replaceBefore(el, 0, text);
      } else if (savedRange && savedRange.el === el) {
        // the editor lost focus before the word was finished: write at the remembered spot
        const node = document.createTextNode(text);
        savedRange.range.insertNode(node);
        savedRange.range.setStartAfter(node);
        savedRange.range.collapse(true);
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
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
  const KRUTI_FONT = /kruti|kunti|devlys/i;

  /** Word/Excel copies carry the font name; convert only the runs typed in Kruti Dev. */
  function convertHtml(html, plain) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join(" ");
    const def = css.match(/(?:p\.MsoNormal|body|\bp|div\.MsoNormal|td)[^{}]*\{[^}]*?font-family:\s*([^;}]+)/i);
    const defaultFont = def ? def[1] : "";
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
          // no font named anywhere: judge this piece of text on its own ("Ward 12" stays English)
          const kruti = font ? KRUTI_FONT.test(font) : KD.looksLikeKruti(t);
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
    const el = fieldOf(deepActive());
    if (!isField(el)) return;
    const html = e.clipboardData.getData("text/html");
    const plain = e.clipboardData.getData("text/plain");
    let out = null;
    if (html && KRUTI_FONT.test(html)) out = convertHtml(html, plain);
    else if (KD.looksLikeKruti(plain) || (settings.paste === "always" && settings.mode === "kruti" && !/[\u0900-\u097F]/.test(plain))) out = KD.toUnicode(plain);
    else if (settings.mode === "hinglish" && isRichField(el) && /[A-Za-z]/.test(plain)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (comp) commitComp("");
      toast("Hinglish → हिंदी बदल रहा है…", [], 30000);
      hinglishText(plain).then((hindi) => {
        insertAtSelection(el, hindi);
        toast("Hinglish से हिंदी (मंगल) में बदला गया (Ctrl+Z से वापस)", [{ label: "✨ AI जाँच", run: () => aiCheck(el) }]);
      });
      return;
    }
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
    if (siteRule) setTimeout(() => warnBlockedWords(el), 4600);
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
    const r = anchorRect(c.el);
    const h = compBox.offsetHeight;
    const top = r.bottom + 6 + h <= innerHeight ? r.bottom + 6 : Math.max(0, r.top - h - 6);
    compBox.style.top = `${top}px`;
    compBox.style.left = `${Math.max(4, Math.min(r.left, innerWidth - compBox.offsetWidth - 4))}px`;
  }

  /** Where the suggestion box hangs from: the cursor in a rich editor, the box itself for inputs. */
  function anchorRect(el) {
    if (!isTextField(el)) {
      const sel = window.getSelection();
      if (sel.rangeCount && el.contains(sel.getRangeAt(0).startContainer)) {
        const range = sel.getRangeAt(0);
        let rect = range.getClientRects()[0] || range.getBoundingClientRect();
        if (!rect || !rect.height) {
          const node = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
          rect = node.getBoundingClientRect();
          return { left: rect.left + 4, top: rect.top, bottom: Math.min(rect.bottom, rect.top + 28) };
        }
        return rect;
      }
    }
    return el.getBoundingClientRect();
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
        * { box-sizing: border-box; font-family: "Nirmala UI", Mangal, "Noto Sans Devanagari", "Segoe UI", system-ui, sans-serif; }
        button { font: inherit; }

        /* ---- floating bar above the focused box ---- */
        .bar { position: fixed; display: none; align-items: center; gap: 6px; padding: 4px 5px 4px 4px;
               background: #1c1917; border-radius: 12px; color: #fff;
               box-shadow: 0 8px 24px rgba(28,25,23,.28), 0 0 0 1px rgba(255,255,255,.06) inset;
               animation: pop .14s ease-out; }
        @keyframes pop { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        .bar .logo { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 7px; flex: none;
                     background: linear-gradient(145deg, #f97316, #c2410c); font-size: 12px; font-weight: 700; }
        .bar .modes { display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: rgba(255,255,255,.08); }
        .bar .sep { width: 1px; height: 18px; background: rgba(255,255,255,.14); }
        .bar button { border: 0; border-radius: 7px; padding: 5px 9px; font-size: 12.5px; font-weight: 600;
                      cursor: pointer; background: transparent; color: #d6d3d1; white-space: nowrap;
                      transition: background .12s, color .12s; }
        .bar button:hover { background: rgba(255,255,255,.1); color: #fff; }
        .bar .modes .on, .bar .modes .on:hover { background: #e8590c; color: #fff; box-shadow: 0 1px 4px rgba(232,89,12,.5); }
        .bar .ai { color: #fdba74; }

        /* ---- toast ---- */
        .toast { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); display: none; align-items: center;
                 gap: 12px; max-width: 90vw; padding: 11px 12px 11px 14px; background: #1c1917; color: #fafaf9;
                 border-radius: 12px; font-size: 14px; box-shadow: 0 10px 30px rgba(28,25,23,.35);
                 border-left: 3px solid #e8590c; animation: pop .16s ease-out; }
        .toast .msg { white-space: pre-wrap; }
        .toast button { border: 0; border-radius: 8px; padding: 6px 11px; font-size: 13px; font-weight: 600; cursor: pointer;
                        background: rgba(255,255,255,.1); color: #fff; white-space: nowrap; }
        .toast button:hover { background: rgba(255,255,255,.18); }

        /* ---- AI review dialog ---- */
        .shade { position: fixed; inset: 0; background: rgba(28,25,23,.5); backdrop-filter: blur(2px);
                 display: flex; align-items: center; justify-content: center; animation: fade .15s; }
        @keyframes fade { from { opacity: 0; } }
        .review { width: min(720px, 94vw); max-height: 84vh; display: flex; flex-direction: column; background: #fbf8f3;
                  color: #1c1917; border-radius: 16px; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,.3);
                  animation: pop .18s ease-out; }
        .review .head { display: flex; align-items: center; gap: 10px; padding: 14px 18px; background: #1c1917; color: #fff; }
        .review .head .logo { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 8px;
                              background: linear-gradient(145deg, #f97316, #c2410c); font-weight: 700; }
        .review h3 { margin: 0; font-size: 16px; font-weight: 700; }
        .review h3 small { display: block; font-size: 11.5px; font-weight: 400; color: #a8a29e; }
        .review .note { margin: 14px 18px 0; padding: 9px 12px; border-radius: 9px; background: #fff1e6;
                        font-size: 13px; color: #9a3412; }
        .review .text { margin: 12px 18px; padding: 14px 16px; overflow: auto; background: #fff; border: 1px solid #ece6dc;
                        border-radius: 12px; font-size: 19px; line-height: 1.9; white-space: pre-wrap; }
        .review del { background: #fde8e8; color: #b91c1c; margin-right: 4px; border-radius: 4px; padding: 0 2px; }
        .review ins { background: #dcf5e3; color: #15803d; text-decoration: none; font-weight: 700; border-radius: 4px; padding: 0 2px; }
        .review .actions { display: flex; justify-content: flex-end; gap: 8px; padding: 4px 18px 16px; }
        .review .actions button { border: 0; border-radius: 10px; padding: 9px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
        .review .apply { background: #15803d; color: #fff; box-shadow: 0 2px 8px rgba(21,128,61,.3); }
        .review .apply:hover { background: #166534; }
        .review .cancel { background: #ebe5dc; color: #1c1917; }
        .review .cancel:hover { background: #e0d8cc; }

        /* ---- Hinglish suggestions ---- */
        .comp { position: fixed; display: none; min-width: 200px; background: #fff; color: #1c1917;
                border: 1px solid #ece6dc; border-radius: 12px; overflow: hidden;
                box-shadow: 0 12px 32px rgba(28,25,23,.18); }
        .comp .raw { display: flex; align-items: center; gap: 6px; padding: 6px 12px; font: 600 12.5px "Segoe UI", system-ui, sans-serif;
                     color: #78716c; background: #fbf8f3; border-bottom: 1px solid #ece6dc; }
        .comp .raw::before { content: "⌨"; color: #e8590c; }
        .comp .c { padding: 6px 12px; font-size: 19px; cursor: pointer; border-left: 3px solid transparent; }
        .comp .c:hover { background: #fbf8f3; }
        .comp .c.sel { background: #fff1e6; color: #c2410c; font-weight: 700; border-left-color: #e8590c; }
        .comp .c.en { font: 13.5px "Segoe UI", system-ui, sans-serif; color: #78716c; }
        .comp .hint { padding: 5px 12px; font-size: 11px; color: #a8a29e; border-top: 1px solid #f5f2ed; background: #fdfcfa; }
      </style>
      <div class="bar">
        <div class="logo" title="LipiSetu">लि</div>
        <div class="modes">
          <button class="mode" data-mode="kruti" title="कृतिदेव कीबोर्ड से टाइप करें (Alt+K)">कृतिदेव</button>
          <button class="mode" data-mode="hinglish" title="ram kumar लिखें → राम कुमार (Alt+K)">Hinglish</button>
          <button class="mode" data-mode="english" title="कुछ न बदलें (Alt+K)">English</button>
        </div>
        <div class="sep"></div>
        <button class="convert" title="इस बॉक्स का पूरा टेक्स्ट मंगल में बदलें">⟳ पूरा बदलें</button>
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
    const canType = isField(barField);
    shadow.querySelector(".modes").style.display = canType ? "" : "none";
    shadow.querySelector(".sep").style.display = canType ? "" : "none";
    for (const b of shadow.querySelectorAll(".mode")) b.classList.toggle("on", b.dataset.mode === settings.mode);
    placeBar();
  }

  function placeBar() {
    if (!bar || !barField || bar.style.display === "none") return;
    const r = barField.getBoundingClientRect();
    if (!r.width && !r.height) return hideBar();
    const h = 36;
    const w = bar.offsetWidth || 330;
    let top;
    if (r.height > 120) {
      // big editor: bottom-right corner inside it (the top usually has the editor's own toolbar)
      top = Math.min(r.bottom, innerHeight) - h - 10;
      if (top < r.top + 4) top = r.top + 4;
    } else {
      top = r.top - h - 4 >= 0 ? r.top - h - 4 : r.bottom + 4;
    }
    bar.style.top = `${Math.max(0, Math.min(top, innerHeight - h))}px`;
    const right = r.height > 120 ? r.right - 10 : r.right;
    bar.style.left = `${Math.max(4, Math.min(right - w, innerWidth - w - 4))}px`;
  }

  function showBar(el) {
    ui();
    barField = el;
    bar.style.display = "flex";
    updateBar();
  }
  function hideBar() { if (bar) bar.style.display = "none"; barField = null; }

  document.addEventListener("focusin", (e) => {
    const el = fieldOf(eventTarget(e));
    if (enabled && isField(el)) showBar(el);
  }, true);
  document.addEventListener("focusout", (e) => {
    const left = fieldOf(eventTarget(e));
    if (comp && comp.el === left) commitComp("");
    if (enabled && siteRule && isField(left)) setTimeout(() => warnBlockedWords(left), 200);
    setTimeout(() => { if (!isField(fieldOf(deepActive()))) hideBar(); }, 150);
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
        <div class="head"><div class="logo">लि</div><h3>AI के सुझाए बदलाव<small>LipiSetu · AI जाँच</small></h3></div>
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
    const el = fieldOf(deepActive());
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
