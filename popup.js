const $ = (id) => document.getElementById(id);
let tab = null;
let origin = null;

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) origin = url.origin;
  } catch (_) {}

  const s = await chrome.storage.local.get({ sites: [], typing: true, paste: "auto", aiAfterPaste: false });
  $("typing").checked = s.typing;
  $("paste").value = s.paste;
  $("aiAfterPaste").checked = s.aiAfterPaste;
  showSite(s.sites);
}

function showSite(sites) {
  if (!origin) {
    $("site").textContent = "यह पेज नहीं बदला जा सकता";
    $("status").textContent = "";
    $("toggleSite").disabled = true;
    return;
  }
  const on = sites.includes(origin);
  $("site").textContent = new URL(origin).host;
  $("status").textContent = on ? "✓ चालू है — टाइप या पेस्ट करें, अपने आप बदलेगा" : "बंद है";
  $("status").className = "status " + (on ? "on" : "off");
  $("toggleSite").textContent = on ? "इस वेबसाइट पर बंद करें" : "इस वेबसाइट पर चालू करें";
  $("toggleSite").className = on ? "grey" : "";
  $("toggleSite").dataset.on = on ? "1" : "";
}

$("toggleSite").addEventListener("click", async () => {
  const on = !!$("toggleSite").dataset.on;
  if (on) {
    await chrome.runtime.sendMessage({ type: "site-off", origin });
  } else {
    // Chrome asks the user once to allow this one website
    const granted = await chrome.permissions.request({ origins: [origin + "/*"] });
    if (!granted) return;
    const res = await chrome.runtime.sendMessage({ type: "site-on", origin, tabId: tab.id });
    if (res && res.error) { $("status").textContent = res.error; return; }
  }
  const { sites = [] } = await chrome.storage.local.get("sites");
  showSite(sites);
});

for (const id of ["typing", "aiAfterPaste"]) {
  $(id).addEventListener("change", () => chrome.storage.local.set({ [id]: $(id).checked }));
}
$("paste").addEventListener("change", () => chrome.storage.local.set({ paste: $("paste").value }));

$("go").addEventListener("click", async () => {
  const text = $("in").value;
  if (!text.trim()) return;
  const mode = $("mode").value;
  const msg = $("goMsg");
  msg.className = "msg";
  let result = mode === "kd" ? KrutiDev.toUnicodeMixed(text) : null;
  $("out").value = result || "";

  const ai = async (m, t) => {
    const res = await chrome.runtime.sendMessage({ type: "ai", mode: m, text: t });
    if (res.error) throw new Error(res.error);
    return res.text;
  };
  try {
    if (mode !== "kd") {
      msg.textContent = "AI काम कर रहा है…";
      result = await ai(mode, text);
      $("out").value = result;
    }
    if ($("aiFix").checked) {
      msg.textContent = "AI गलतियाँ जाँच रहा है…";
      const fixed = await ai("correct", result);
      $("out").value = fixed;
      msg.textContent = fixed.trim() === result.trim() ? "✓ कोई गलती नहीं मिली" : "✓ AI ने गलतियाँ ठीक कीं — नाम/नंबर एक बार देख लें";
    } else {
      msg.textContent = "✓ हो गया";
    }
  } catch (err) {
    msg.className = "msg err";
    msg.textContent = "AI: " + err.message + (mode === "kd" ? " (बिना AI वाला नतीजा नीचे है)" : "");
  }
});

$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText($("out").value);
  $("copyMsg").textContent = "✓ कॉपी हो गया";
});

$("openOptions").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

init();
