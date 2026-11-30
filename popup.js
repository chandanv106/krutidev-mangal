const $ = (id) => document.getElementById(id);
let tab = null;
let origin = null;

/** Segmented control helpers: <div class="seg"><button data-value=…> */
function segSet(id, value) {
  for (const b of $(id).querySelectorAll("button")) b.classList.toggle("on", b.dataset.value === value);
}
const segGet = (id) => ($(id).querySelector("button.on") || {}).dataset?.value;
function segOnChange(id, fn) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    segSet(id, b.dataset.value);
    fn(b.dataset.value);
  });
}

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) origin = url.origin;
  } catch (_) {}

  const s = await chrome.storage.local.get({
    sites: [], mode: "kruti", paste: "auto", aiAfterPaste: false, convMode: "kd", aiFix: false,
  });
  segSet("mode", s.mode);
  segSet("paste", s.paste);
  segSet("convMode", s.convMode);
  $("aiAfterPaste").checked = s.aiAfterPaste;
  $("aiFix").checked = s.aiFix;
  showSite(s.sites);
}

function showSite(sites) {
  const sw = $("siteSwitch");
  const status = $("status");
  if (!origin) {
    $("site").textContent = "यह पेज नहीं बदला जा सकता";
    status.textContent = "Chrome के अपने पेज पर काम नहीं करता";
    status.className = "pill hi";
    sw.checked = false;
    sw.disabled = true;
    return;
  }
  const on = sites.includes(origin);
  $("site").textContent = new URL(origin).host;
  status.textContent = on ? "चालू — टाइप या पेस्ट करें" : "बंद";
  status.className = "pill hi" + (on ? " on" : "");
  sw.checked = on;
}

$("siteSwitch").addEventListener("change", async () => {
  const sw = $("siteSwitch");
  if (sw.checked) {
    // Chrome asks once to allow this one website
    const granted = await chrome.permissions.request({ origins: [origin + "/*"] });
    if (!granted) { sw.checked = false; return; }
    const res = await chrome.runtime.sendMessage({ type: "site-on", origin, tabId: tab.id });
    if (res && res.error) { $("status").textContent = res.error; return; }
  } else {
    await chrome.runtime.sendMessage({ type: "site-off", origin });
  }
  const { sites = [] } = await chrome.storage.local.get("sites");
  showSite(sites);
});

segOnChange("mode", (mode) => chrome.storage.local.set({ mode }));
segOnChange("paste", (paste) => chrome.storage.local.set({ paste }));
segOnChange("convMode", (convMode) => chrome.storage.local.set({ convMode }));
$("aiAfterPaste").addEventListener("change", () => chrome.storage.local.set({ aiAfterPaste: $("aiAfterPaste").checked }));
$("aiFix").addEventListener("change", () => chrome.storage.local.set({ aiFix: $("aiFix").checked }));

function say(text, kind = "") {
  $("goMsg").textContent = text;
  $("goMsg").className = "msg" + (kind ? " " + kind : "");
}

$("go").addEventListener("click", async () => {
  const text = $("in").value;
  if (!text.trim()) return say("ऊपर वाले बॉक्स में टेक्स्ट डालें", "err");
  const mode = segGet("convMode");
  const go = $("go");
  go.disabled = true;
  let result = mode === "kd" ? KrutiDev.toUnicodeMixed(text) : null;
  $("out").value = result || "";

  const ai = async (m, t) => {
    const res = await chrome.runtime.sendMessage({ type: "ai", mode: m, text: t });
    if (res.error) throw new Error(res.error);
    return res.text;
  };
  try {
    if (mode === "hinglish") {
      say("बदल रहा है…");
      result = await hinglishToHindi(text);
      $("out").value = result;
    } else if (mode === "english") {
      say("AI अनुवाद कर रहा है…");
      result = await ai("english", text);
      $("out").value = result;
    }
    if ($("aiFix").checked) {
      say("AI गलतियाँ जाँच रहा है…");
      const fixed = await ai("correct", result);
      $("out").value = fixed;
      say(fixed.trim() === result.trim() ? "✓ कोई गलती नहीं मिली" : "✓ AI ने गलतियाँ ठीक कीं — नाम और नंबर एक बार देख लें", "ok");
    } else {
      say("✓ हो गया — कॉपी करके कहीं भी पेस्ट करें", "ok");
    }
  } catch (err) {
    say("AI: " + err.message + (mode !== "english" ? " (बिना AI वाला नतीजा नीचे है)" : ""), "err");
  } finally {
    go.disabled = false;
  }
});

async function hinglishToHindi(text) {
  const words = [...new Set(text.match(/[A-Za-z]+/g) || [])];
  const map = new Map();
  await Promise.all(words.map(async (w) => {
    const res = await chrome.runtime.sendMessage({ type: "translit", text: w }).catch(() => null);
    map.set(w, res && res.cands && res.cands[0] ? res.cands[0] : Translit.toHindi(w));
  }));
  return text.replace(/[A-Za-z]+/g, (w) => map.get(w));
}

$("copy").addEventListener("click", async () => {
  if (!$("out").value) return;
  await navigator.clipboard.writeText($("out").value);
  $("copy").textContent = "✓ कॉपी हुआ";
  setTimeout(() => { $("copy").textContent = "कॉपी करें"; }, 1500);
});

$("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

$("credit").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: e.currentTarget.href });
});

init();
