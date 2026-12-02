# Chrome Web Store listing: copy and paste

Everything to type into the Chrome Web Store Developer Dashboard, in the order the dashboard asks for it.
Images are in `store/images/`.

---

## 1. Package

Upload `LipiSetu-store-v1.6.0.zip`, which is in the `New folder`. Its `manifest.json` sits at the top of the zip, which the store requires.

---

## 2. Store listing tab

**Title** (from the manifest, filled in automatically):
LipiSetu – Kruti Dev & Hinglish to Mangal

**Summary** (from the manifest, 132 characters max):
Type in Kruti Dev or Hinglish, or paste Kruti Dev, and get Mangal (Unicode) Hindi on any website. By Chandan Verma.

**Description** (paste all of this):

```
LipiSetu (लिपि सेतु) lets you keep typing Hindi the way you already do, and puts Mangal (Unicode) Hindi into websites that accept only Unicode, such as property registration, court and government portals.

THREE WAYS TO TYPE
• Kruti Dev: type on the Kruti Dev keyboard you already know. Mangal Hindi appears in the box as you type.
• Hinglish: type "ram kumar" and press Space to get "राम कुमार". A small box shows other spellings; pick one with ↑↓. Common registry words (क्षेत्रफल, क्रेता, विक्रेता, खेसरा, खाता, कट्ठा, मौजा…) always come first, and the word you pick is remembered.
• English: nothing changes.
Switch between them with the small bar above the box, or press Alt+K.

PASTE FROM KRUTI DEV FILES
Copy from a Word file typed in Kruti Dev and paste. The Kruti Dev parts become Mangal by themselves; English words and numbers (Aadhaar, khasra, plot numbers) stay as they are. One click undoes it.

FIXES WITHOUT AI
The ि matra, reph (र्), half letters and joined letters (क्ष, त्र, श्र, द्ध…) are put in the right order automatically.

✨ OPTIONAL AI SPELL CHECK
Add your own free Google AI (Gemini) key and press "AI जाँच". Suggested changes are shown in red and green, and nothing changes until you press Apply. It is told never to change names, numbers or dates.

WORKS WHERE YOU NEED IT
• Works in normal boxes and in big rich-text editors (deed text boxes).
• Works on portals that block English keys.
• On Bihar's e-Nibandhan site it never types the symbols that site refuses (? ! $ ^ ~ `) and warns about words it blocks. LipiSetu is not affiliated with any government website.

PRIVATE BY DESIGN
• It runs only on websites you switch it on for, from the extension's popup.
• Kruti Dev conversion happens on your computer.
• No account, no ads, no tracking. Settings stay on your computer.

Also: select any text, right-click, and convert it on any page. Or use the converter in the popup and copy the result.

—

हिंदी में:
LipiSetu से आप पहले की तरह कृतिदेव कीबोर्ड या Hinglish में टाइप करें, और वेबसाइट के box में सीधे मंगल (Unicode) हिंदी आएगी। कृतिदेव Word फ़ाइल से कॉपी-पेस्ट करें तो वह भी अपने आप मंगल में बदल जाती है। रजिस्ट्री के शब्द (क्षेत्रफल, क्रेता, खेसरा, कट्ठा, मौजा) सबसे पहले सुझाए जाते हैं। चाहें तो मुफ़्त Google key से ✨ AI जाँच भी करें: हर बदलाव पहले लाल/हरे में दिखता है, नाम-नंबर-तारीख कभी नहीं बदलते।

Developed by Chandan Verma: https://www.linkedin.com/in/chandan-verma016
```

**Category:** Productivity → Tools
**Language:** English

**Graphic assets** (all in `store/images/`):

| Dashboard field | File |
|---|---|
| Store icon (128×128) | `icons/128.png` (in the extension folder) |
| Screenshots (1280×800), upload in this order | `1-hinglish.png`, `2-kruti-dev.png`, `3-paste.png`, `4-ai-check.png`, `5-popup.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560), optional | `promo-marquee-1400x560.png` |

**Additional fields**
- Official URL: leave as "None".
- Homepage URL: https://www.linkedin.com/in/chandan-verma016
- Support URL: leave empty, or the same LinkedIn link.
- Mature content: No.

---

## 3. Privacy tab

**Single purpose description:**

```
Converts Hindi text into Mangal (Unicode) Devanagari on websites the user chooses: text typed on the Kruti Dev keyboard, text typed in Hinglish (Hindi in English letters), and text pasted from Kruti Dev documents, with an optional AI spell check.
```

**Permission justifications** (one box each):

| Permission | Paste this |
|---|---|
| `contextMenus` | Adds right-click items ("Kruti Dev → Mangal", "Hinglish → Hindi", AI fix) so the user can convert text they have selected. |
| `storage` | Saves the user's settings, the list of websites they switched the extension on for, Hinglish words they picked (so the same word comes first next time) and their own optional Google AI key, all locally on their computer. |
| `scripting` | Adds the typing converter only to the websites the user switches on from the popup (registered content scripts), and to the current page when the user picks a right-click item. |
| `activeTab` | Lets the right-click convert items work on the page the user is on, only when they click the item, without needing access to every site. |
| Host permission `https://inputtools.google.com/*` | In Hinglish mode, the word being typed is sent to Google Input Tools to get its Hindi spellings (the same service as Google's Hindi typing). |
| Host permission `https://generativelanguage.googleapis.com/*` | When the user presses the optional AI check, that text is sent to Google's Gemini API with the user's own API key. |
| Optional host permissions `http://*/*`, `https://*/*` | Not granted at install. When the user turns the extension on for a website from the popup, Chrome asks permission for that one website only, so the converter can run in its text boxes. |

**Are you using remote code?** No, I am not using remote code.
(All JavaScript is inside the package. The Google requests return data only: word suggestions and corrected text.)

**Data usage: what user data do you collect?** Tick only:
- ☑ **Website content** (text the user types, pastes or selects is processed to convert it, and is sent to Google only for Hinglish suggestions and the optional AI check)

Leave every other box unticked (no personal info, health, financial, authentication, personal communications, location, web history or user activity).

**Tick all three certifications:**
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** the public address of `docs/privacy.html` (see the steps in the chat).

---

## 4. Distribution tab

- Payments: Free of charge
- Visibility: **Public**
- Distribution: **All regions**
