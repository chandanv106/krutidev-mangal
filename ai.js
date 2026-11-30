/*
 * AI calls (Google Gemini, free key; or Claude). Loaded by background.js only,
 * so the API key never touches the web page.
 */
const PROMPTS = {
  correct: `You proofread Hindi text (Devanagari Unicode) typed for Indian property registration documents (sale deeds, registry, land records). The text was typed in the Kruti Dev font and converted to Unicode, so it can contain conversion glitches.

Fix ONLY:
- conversion glitches: misplaced ि matra, misplaced reph (र्), wrong half letters, broken conjuncts, doubled or stray matras, stray English letters or symbols inside Hindi words
- clear spelling mistakes in common Hindi words (e.g. पुत्र, निवासी, विक्रेता, क्रेता, तहसील, जिला, ग्राम, खसरा, रकबा, हस्ताक्षर, दिनांक)

NEVER change:
- names of people, places, villages, colonies; numbers, dates, amounts, khasra/plot/survey numbers
- English words, punctuation, spacing or line breaks
- the wording: do not translate, rephrase, add or remove anything
If you are not sure a word is wrong, leave it as it is.

Reply with the full corrected text only, nothing else.`,

  hinglish: `Convert this Hinglish (Hindi written in English letters) into Hindi in Devanagari Unicode. Write names in Devanagari too. Keep numbers, dates, IDs, codes and punctuation as they are. Do not translate or rephrase: only change the script. Reply with the converted text only.`,

  english: `Translate this English text into clear, formal Hindi (Devanagari Unicode) as used in Indian government and property registration documents. Write people's and places' names in Devanagari. Keep numbers, dates and IDs as they are. Reply with the translation only.`,
};

const DEFAULTS = { provider: "gemini", apiKey: "", model: "" };

async function askAI(mode, text) {
  const cfg = await chrome.storage.local.get(DEFAULTS);
  if (!cfg.apiKey) throw new Error("AI key नहीं डाली गई — extension की Settings खोलें");
  const system = PROMPTS[mode];
  if (!system) throw new Error("Unknown mode " + mode);
  const out = cfg.provider === "claude" ? await callClaude(cfg, system, text) : await callGemini(cfg, system, text);
  return tidy(out);
}

function tidy(s) {
  return String(s || "")
    .replace(/^\s*```[a-z]*\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .replace(/^["“](.*)["”]$/s, "$1")
    .trim();
}

function friendly(status, message) {
  if (status === 429) return "AI की free limit अभी पूरी हुई — 1 मिनट बाद फिर कोशिश करें";
  if (status === 400 && /api key/i.test(message)) return "AI key गलत है — Settings में सही key डालें";
  if (status === 401 || status === 403) return "AI key गलत है या बंद है — Settings देखें";
  return message || `AI error ${status}`;
}

// ---------------------------------------------------------------- Gemini
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

/** Pick the newest normal "flash" model this key can use, so a retired model name never breaks it. */
async function geminiModel(cfg, refresh) {
  if (cfg.model) return cfg.model;
  const { geminiAuto } = await chrome.storage.local.get("geminiAuto");
  if (geminiAuto && !refresh) return geminiAuto;

  const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": cfg.apiKey } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(friendly(r.status, j.error && j.error.message));
  const names = (j.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));
  const version = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const plain = names
    .filter((n) => /flash/.test(n) && !/(lite|image|tts|audio|live|thinking|exp|preview|8b|embed)/.test(n))
    .sort((a, b) => version(b) - version(a) || a.length - b.length);
  const pick = names.find((n) => n === "gemini-flash-latest") || plain[0] || names.find((n) => /flash/.test(n)) || names[0];
  if (!pick) throw new Error("इस key से कोई Gemini model नहीं मिला");
  await chrome.storage.local.set({ geminiAuto: pick });
  return pick;
}

async function callGemini(cfg, system, text, retried) {
  const model = await geminiModel(cfg, retried);
  const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": cfg.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { temperature: 0 },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404 && !cfg.model && !retried) return callGemini(cfg, system, text, true);
  if (!r.ok) throw new Error(friendly(r.status, j.error && j.error.message));
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  const out = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
  if (!out) throw new Error("AI ने खाली जवाब दिया — दोबारा कोशिश करें");
  return out;
}

// ---------------------------------------------------------------- Claude
async function callClaude(cfg, system, text) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": cfg.apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: cfg.model || "claude-haiku-5-5",
      max_tokens: 8000,
      temperature: 0,
      system,
      messages: [{ role: "user", content: text }],
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(friendly(r.status, j.error && j.error.message));
  return (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
}
