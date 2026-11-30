importScripts("ai.js");

const MENUS = [
  { id: "kd", title: "कृतिदेव → मंगल (Kruti Dev → Mangal)", contexts: ["selection", "editable"] },
  { id: "hinglish", title: "Hinglish → हिंदी (AI)", contexts: ["selection"] },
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
      files: ["converter.js", "content.js"],
    });
  } catch (_) {
    return; // chrome:// pages, the Web Store and PDFs cannot be changed
  }
  const send = (msg) => chrome.tabs.sendMessage(tab.id, msg, { frameId });

  if (info.menuItemId === "kd") return send({ type: "kd-selection" });

  const { text } = (await send({ type: "get-selection" })) || {};
  if (!text) return send({ type: "toast", text: "पहले टेक्स्ट चुनें (select करें)" });
  send({ type: "toast", text: "AI काम कर रहा है…", ms: 60000 });
  try {
    const result = await askAI(info.menuItemId, text);
    send({ type: "put-result", text: result });
  } catch (err) {
    send({ type: "toast", text: "AI: " + err.message, ms: 8000 });
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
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
  if (existing.length) return;
  await chrome.scripting.registerContentScripts([{
    id,
    matches: [origin + "/*"],
    js: ["converter.js", "content.js"],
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
        await chrome.scripting.executeScript({ target: { tabId: msg.tabId, allFrames: true }, files: ["converter.js", "content.js"] }).catch(() => {});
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
