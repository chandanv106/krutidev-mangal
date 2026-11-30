# कृतिदेव → मंगल (Kruti Dev to Mangal + AI)

A Chrome extension for registry websites that only accept Mangal (Unicode) Hindi.
On a website you turn it on for:

- **Typing:** type on the keyboard exactly as in Kruti Dev and Mangal Hindi appears in the box.
- **Pasting:** copy from a Kruti Dev Word file and paste. It becomes Mangal by itself, and English parts (Aadhaar no., etc.) stay English.
- **Fixes:** half letters, ि matra, reph (र्), conjuncts (क्र, त्र, द्ध, श्र…) and `%` used as a colon are all fixed automatically, without AI.
- **✨ AI check (optional):** finds remaining spelling mistakes, shows them in red/green, and changes nothing until you press "लागू करें". It is told never to change names, numbers or dates.

---

## चाचा जी के लिए — लगाने का तरीका (एक बार)

**1. फ़ोल्डर कंप्यूटर में रखें**
`krutidev-mangal.zip` को किसी पक्की जगह (जैसे `Documents`) में रखें → right-click → **Extract All** → Extract।
इस फ़ोल्डर को बाद में **delete या move न करें**, वरना extension बंद हो जाएगा।

**2. Chrome में लगाएँ**
1. Chrome खोलें, ऊपर address bar में लिखें: `chrome://extensions` और Enter दबाएँ।
2. ऊपर दाईं ओर **Developer mode** का बटन चालू करें।
3. **Load unpacked** दबाएँ → extract किया हुआ `krutidev-mangal` फ़ोल्डर चुनें → **Select Folder**।
4. ऊपर दाईं ओर 🧩 (puzzle) icon दबाएँ → "कृतिदेव → मंगल" के आगे 📌 pin दबाएँ। अब नारंगी **म** icon हमेशा दिखेगा।

**3. रजिस्ट्री वेबसाइट पर चालू करें**
1. रजिस्ट्री वेबसाइट खोलें (login कर लें)।
2. नारंगी **म** icon दबाएँ → **इस वेबसाइट पर चालू करें** → Chrome पूछेगा → **Allow** दबाएँ।
3. बस! अब किसी भी box में click करें, ऊपर काली पट्टी दिखेगी:
   - `⌨ हिंदी (कृतिदेव)`: नारंगी हो तो कृतिदेव से टाइप करें, मंगल में आएगा। English लिखना हो तो इसे दबाएँ या **Alt+K**।
   - `⟳ पूरा बदलें`: box में पहले से पड़ा कृतिदेव टेक्स्ट एक बार में मंगल में बदलें।
   - `✨ AI जाँच`: गलतियाँ जाँचें (नीचे step 4 चाहिए)।

**4. AI चालू करें (मुफ़्त, एक बार)**
1. **म** icon → नीचे **⚙ AI की सेटिंग** दबाएँ।
2. वहाँ लिखे तरीके से Google की मुफ़्त key लें (Gmail से login → Create API key → copy)।
3. key पेस्ट करें → **सेव करें और जाँचें**। "✓ AI काम कर रहा है" आए तो हो गया।

**ध्यान दें:** AI के बदलाव लागू करने से पहले नाम, खसरा नंबर, तारीख एक बार ज़रूर देख लें। Ctrl+Z से कोई भी बदलाव वापस हो जाता है।

---

## Other ways to use it

- **Any website, no setup:** select text → right-click → `कृतिदेव → मंगल`, `Hinglish → हिंदी (AI)`, `English → हिंदी अनुवाद (AI)` or `✨ AI से गलतियाँ ठीक करें`.
  If the text isn't in a box, the result is copied, so you can paste it with Ctrl+V.
- **Popup converter:** click the **म** icon, paste the text, press **बदलें**, then **कॉपी करें**.

## Updating

After changing files in this folder, open `chrome://extensions` → press ⟳ on the extension → refresh the registry page.

## For developers

| File | What it does |
|---|---|
| `converter.js` | Kruti Dev → Unicode (table + ि/reph reordering) and Kruti Dev detection. No network. |
| `content.js` | In-page: live typing (keydown capture, so sites that block English keys still work), paste conversion (reads the font name from Word's HTML), the floating bar, the AI review dialog, right-click handling. |
| `background.js` | Right-click menu, per-site script registration (only sites you turn on get the script), AI messages. |
| `ai.js` | Gemini (auto-picks the newest flash model for the key) or Claude. The key stays in the extension, never in the page. |
| `popup.*`, `options.*` | Popup UI and AI settings. |

Tests: `node tests/converter.test.js` (60 checks). `tests/test-page.html` runs the content script on a plain page with stubbed Chrome APIs.
