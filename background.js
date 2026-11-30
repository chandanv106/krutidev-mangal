importScripts("ai.js", "words.js");

const MENUS = [
  { id: "kd", title: "कृतिदेव → मंगल (Kruti Dev → Mangal)", contexts: ["selection", "editable"] },
  { id: "hinglish", title: "Hinglish → हिंदी", contexts: ["selection"] },
  { id: "english", title: "English → हिंदी अनुवाद (AI)", contexts: ["selection"] },
  { id: "correct", title: "✨ AI से गलतियाँ ठीक करें", contexts: ["selection"] },
];

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll();
  for (const m of MENUS) chrome.contextMenus.create(m);
  await restoreSiteScripts();
});
chrome.runtime.onStartup.addListener(restoreSiteScripts);

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || tab.id < 0) return;
  const frameId = info.frameId || 0;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [frameId] },
      files: ["converter.js", "translit.js", "content.js"],
    });
  } catch (_) {
    return; // chrome:// pages, the Web Store and PDFs cannot be changed
  }
  const send = (msg) => chrome.tabs.sendMessage(tab.id, msg, { frameId });

  if (info.menuItemId === "kd") return send({ type: "kd-selection" });

  const { text } = (await send({ type: "get-selection" })) || {};
  if (!text) return send({ type: "toast", text: "पहले टेक्स्ट चुनें (select करें)" });
  send({ type: "toast", text: "बदल रहा है…", ms: 60000 });
  try {
    const result = info.menuItemId === "hinglish" ? await hinglishText(text) : await askAI(info.menuItemId, text);
    send({ type: "put-result", text: result });
  } catch (err) {
    send({ type: "toast", text: "AI: " + err.message, ms: 8000 });
  }
});

// Google Input Tools: the same Hinglish -> Hindi engine as Gmail's Hindi typing
async function googleTranslit(text) {
  const url = "https://inputtools.google.com/request?itc=hi-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8&app=demopage&text="
    + encodeURIComponent(text);
  const r = await fetch(url);
  const j = await r.json();
  if (j[0] !== "SUCCESS" || !j[1] || !j[1][0]) throw new Error("transliteration failed");
  return j[1][0][1];
}

/**
 * Suggestions for one Hinglish word, best first:
 *   1. the word the user picked last time for this spelling
 *   2. the registry word list (words.js)
 *   3. Google, plus the क्ष spelling for words said with "chh" (chetrafal -> क्षेत्रफल)
 */
async function transliterate(text) {
  const key = text.trim().toLowerCase();
  const { learned = {} } = await chrome.storage.local.get("learned");
  const first = [learned[key], RegistryWords[key]].filter(Boolean);
  let google = [];
  try {
    google = await googleTranslit(text);
  } catch (err) {
    if (!first.length) throw err;
  }
  if (/^chh?[ae]/.test(key)) {
    const alt = await googleTranslit(key.replace(/^chh?/, "ksh")).catch(() => []);
    if (alt[0]) google.splice(1, 0, alt[0]);
  }
  return [...new Set([...first, ...google])].slice(0, 6);
}

/** Remember the suggestion the user picked, so it comes first next time. */
async function learnWord(raw, word) {
  const key = raw.trim().toLowerCase();
  const { learned = {} } = await chrome.storage.local.get("learned");
  delete learned[key];
  learned[key] = word;
  const keys = Object.keys(learned);
  for (const k of keys.slice(0, Math.max(0, keys.length - 1000))) delete learned[k];   // keep the newest 1000
  await chrome.storage.local.set({ learned });
}

async function hinglishText(text) {
  const words = [...new Set(text.match(/[A-Za-z]+/g) || [])];
  const map = new Map();
  try {
    await Promise.all(words.map(async (w) => map.set(w, (await transliterate(w))[0])));
  } catch (_) {
    return askAI("hinglish", text);   // Google unreachable: let the AI do it
  }
  return text.replace(/[A-Za-z]+/g, (w) => map.get(w) || w);
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "learn") {
    learnWord(msg.raw, msg.word).then(() => reply({ ok: true }), () => reply({ ok: false }));
    return true;
  }
  if (msg.type === "translit") {
    transliterate(msg.text).then((cands) => reply({ cands }), (err) => reply({ error: err.message }));
    return true;
  }
  if (msg.type === "ai") {
    askAI(msg.mode, msg.text).then((text) => reply({ text }), (err) => reply({ error: err.message }));
    return true;
  }
  if (msg.type === "ai-test") {
    chrome.storage.local.remove("geminiAuto")
      .then(() => askAI("correct", "मेरा नाम राम कुमार है।"))
      .then((text) => chrome.storage.local.get("geminiAuto").then(({ geminiAuto }) => reply({ text, model: geminiAuto })),
            (err) => reply({ error: err.message }));
    return true;
  }
});

// ---------------------------------------------------- sites turned ON
const scriptId = (origin) => "site-" + origin.replace(/[^a-z0-9]/gi, "_");

async function registerSite(origin) {
  const id = scriptId(origin);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (existing.length) {
    // an older version may have registered a shorter file list
    await chrome.scripting.updateContentScripts([{ id, js: ["converter.js", "translit.js", "content.js"] }]);
    return;
  }
  await chrome.scripting.registerContentScripts([{
    id,
    matches: [origin + "/*"],
    js: ["converter.js", "translit.js", "content.js"],
    allFrames: true,
    runAt: "document_idle",
    persistAcrossSessions: true,
  }]);
}

async function restoreSiteScripts() {
  const { sites = [] } = await chrome.storage.local.get("sites");
  for (const origin of sites) {
    if (await chrome.permissions.contains({ origins: [origin + "/*"] })) await registerSite(origin).catch(() => {});
  }
}

// The popup asks us to do the registration so it finishes even if the popup closes
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "site-on") {
    (async () => {
      const { sites = [] } = await chrome.storage.local.get("sites");
      if (!sites.includes(msg.origin)) sites.push(msg.origin);
      await chrome.storage.local.set({ sites });
      await registerSite(msg.origin);
      if (msg.tabId != null) {
        await chrome.scripting.executeScript({ target: { tabId: msg.tabId, allFrames: true }, files: ["converter.js", "translit.js", "content.js"] }).catch(() => {});
      }
    })().then(() => reply({ ok: true }), (err) => reply({ error: err.message }));
    return true;
  }
  if (msg.type === "site-off") {
    (async () => {
      const { sites = [] } = await chrome.storage.local.get("sites");
      await chrome.storage.local.set({ sites: sites.filter((s) => s !== msg.origin) });
      await chrome.scripting.unregisterContentScripts({ ids: [scriptId(msg.origin)] }).catch(() => {});
    })().then(() => reply({ ok: true }), (err) => reply({ error: err.message }));
    return true;
  }
});
