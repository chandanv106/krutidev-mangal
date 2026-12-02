# LipiSetu · लिपि सेतु

**Kruti Dev & Hinglish → Mangal (Unicode) Hindi, on any website.** Developed by [Chandan Verma](https://www.linkedin.com/in/chandan-verma016).

A Chrome extension for registry websites that only accept Mangal (Unicode) Hindi.
On a website you turn it on for:

- **Typing in Kruti Dev:** type on the keyboard exactly as in Kruti Dev and Mangal Hindi appears in the box.
- **Registry words first:** common Bihar registry words (क्षेत्रफल, क्रेता, खाता, खेसरा, कट्ठा, मौजा, लगान…) always come first. If he picks a different suggestion with ↓, it is remembered and comes first next time.
- **Typing in Hinglish:** type `ram kumar` and press Space to get `राम कुमार`. A small box shows other spellings to pick from (↑↓). This uses Google's Hindi typing service, with a rough offline fallback if the internet is down.
- **Pasting:** copy from a Kruti Dev Word file and paste. It becomes Mangal by itself, and English parts (Aadhaar no., etc.) stay English.
- **Big text editors too:** works inside rich editors such as the Deed Recital editor on e-Nibandhan (Bihar). There the bar sits in the editor's bottom-right corner, so it doesn't cover the editor's own toolbar.
- **e-Nibandhan safe:** on enibandhan.bihar.gov.in it never writes the symbols the site refuses (`? ! $ ^ ~` and the backtick). If a box contains a word the site blocks, such as `eval` (even inside "evaluation"), `console` or `onclick`, a warning appears.
- **Fixes:** half letters, ि matra, reph (र्), conjuncts (क्र, त्र, द्ध, श्र…) and `%` used as a colon are all fixed automatically, without AI.
- **✨ AI check (optional):** finds remaining spelling mistakes, shows them in red/green, and changes nothing until you press "लागू करें". It is told never to change names, numbers or dates.

---

## चाचा जी के लिए — लगाने का तरीका (एक बार)

**1. फ़ोल्डर कंप्यूटर में रखें**
`LipiSetu.zip` को किसी पक्की जगह (जैसे `Documents`) में रखें → right-click → **Extract All** → Extract।
इस फ़ोल्डर को बाद में **delete या move न करें**, वरना extension बंद हो जाएगा।

**2. Chrome में लगाएँ**
1. Chrome खोलें, ऊपर address bar में लिखें: `chrome://extensions` और Enter दबाएँ।
2. ऊपर दाईं ओर **Developer mode** का बटन चालू करें।
3. **Load unpacked** दबाएँ → extract किया हुआ `LipiSetu` फ़ोल्डर चुनें → **Select Folder**।
4. ऊपर दाईं ओर 🧩 (puzzle) icon दबाएँ → "LipiSetu" के आगे 📌 pin दबाएँ। अब नारंगी **लि** icon हमेशा दिखेगा।

**3. रजिस्ट्री वेबसाइट पर चालू करें**
1. रजिस्ट्री वेबसाइट खोलें (login कर लें)।
2. नारंगी **लि** icon दबाएँ → "इस वेबसाइट पर" वाला **switch चालू करें** → Chrome पूछेगा → **Allow** दबाएँ।
3. बस! अब किसी भी box में click करें, ऊपर काली पट्टी दिखेगी:
   - `कृतिदेव | Hinglish | English`: जो नारंगी है, उसी तरीके से टाइप होगा। **Alt+K** से भी बदलें।
     - **कृतिदेव:** पहले की तरह कृतिदेव कीबोर्ड से टाइप करें, मंगल में आएगा।
     - **Hinglish:** `ram kumar putra shyam lal` टाइप करें। हर शब्द के बाद **Space** दबाते ही हिंदी में आएगा। नीचे छोटे box में दूसरे शब्द दिखते हैं: ↓ से चुनें, फिर Space। कोई शब्द English में ही रखना हो तो **Esc** दबाएँ। पूर्ण विराम **।** के लिए `|` दबाएँ।
     - **English:** कुछ नहीं बदलेगा।
   - `⟳ पूरा बदलें`: box में पहले से पड़ा कृतिदेव (या Hinglish मोड में Hinglish) टेक्स्ट एक बार में मंगल में बदलें।
   - `✨ AI जाँच`: गलतियाँ जाँचें (नीचे step 4 चाहिए)।

**4. AI चालू करें (मुफ़्त, एक बार)**
1. **लि** icon → ऊपर दाईं ओर **⚙** दबाएँ।
2. वहाँ लिखे तरीके से Google की मुफ़्त key लें (Gmail से login → Create API key → copy)।
3. key पेस्ट करें → **सेव करें और जाँचें**। "✓ AI काम कर रहा है" आए तो हो गया।

**ध्यान दें:** AI के बदलाव लागू करने से पहले नाम, खसरा नंबर, तारीख एक बार ज़रूर देख लें। Ctrl+Z से कोई भी बदलाव वापस हो जाता है।

---

## Other ways to use it

- **Any website, no setup:** select text → right-click → `कृतिदेव → मंगल`, `Hinglish → हिंदी (AI)`, `English → हिंदी अनुवाद (AI)` or `✨ AI से गलतियाँ ठीक करें`.
  If the text isn't in a box, the result is copied, so you can paste it with Ctrl+V.
- **Popup converter:** click the **लि** icon, paste the text, press **बदलें**, then **कॉपी करें**.

## Updating

After changing files in this folder, open `chrome://extensions` → press ⟳ on the extension → refresh the registry page.

## For developers

| File | What it does |
|---|---|
| `translit.js` | Offline Hinglish → Hindi fallback (rough). The main engine is Google Input Tools, called from `background.js`. |
| `words.js` | Registry words typed in Hinglish and the spelling they must become (chetrafal → क्षेत्रफल, kreta → क्रेता). These come before Google's suggestions. Add more words here. |
| `converter.js` | Kruti Dev → Unicode (table + ि/reph reordering) and Kruti Dev detection. No network. |
| `content.js` | In-page: Kruti Dev live typing, Hinglish suggestion box (letters stay in the box until Space, so key-blocking sites can't interfere), live typing (keydown capture, so sites that block English keys still work), paste conversion (reads the font name from Word's HTML), the floating bar, the AI review dialog, right-click handling. |
| `background.js` | Right-click menu, per-site script registration (only sites you turn on get the script), AI messages. |
| `ai.js` | Google Gemini with the user's own free key (auto-picks the newest flash model). The key stays in the extension, never in the page. |
| `popup.*`, `options.*` | Popup UI and AI settings. |
| `docs/privacy.html` | Privacy policy (needed for the Chrome Web Store). |
| `store/` | Chrome Web Store listing text (`STORE-LISTING.md`), screenshots and promo tiles (`images/`). `node store/capture.cjs <path-to-playwright>` remakes the images while the test server runs on port 8765. |

Tests: `node tests/converter.test.js` (64 checks) and `node tests/translit.test.js` (live Google suggestions + word list + learning). Open `tests/test-page.html?mode=hinglish` through a local server to try the typing modes. `tests/test-page.html` runs the content script on a plain page with stubbed Chrome APIs.
