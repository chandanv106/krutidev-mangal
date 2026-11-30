/*
 * Kruti Dev 010 / DevLys 010  ->  Unicode Devanagari (shows in Mangal).
 *
 * Kruti Dev is not real Hindi text: it is English keyboard letters drawn as
 * Hindi shapes by the font. Converting it takes three passes:
 *   1. swap each Kruti Dev key sequence for its Unicode letters (longest first)
 *   2. half letter + "k" (the aa-stroke) makes a full letter:  "क्" + "ा" -> "क"
 *   3. reorder: "f" (ि) is typed BEFORE its consonant, "Z" (reph र्) AFTER it
 *
 * Works as a browser script (window.KrutiDev) and as a Node module (tests).
 */
(function (root) {
  "use strict";

  // Kruti Dev sequence -> Unicode. Order does not matter: matching is longest-first.
  const MAP = {
    // ---- placeholders handled by the reorder pass ----
    "f": "",          // ि typed before the consonant
    "Z": "",          // reph (र्) typed after the syllable
    "±": "ं",          // reph + anusvara
    "Ê": "ी",          // ee-matra + reph
    "Æ": "",

    // ---- independent vowels ----
    "v": "अ", "vk": "आ", "vks": "ओ", "vkS": "औ", "v‚": "ऑ",
    "b": "इ", "bZ": "ई", "b±": "ईं", "m": "उ", "Å": "ऊ",
    ",": "ए", ",s": "ऐ", "_": "ऋ",

    // ---- vowel signs (matras) and marks ----
    "k": "ा", "h": "ी", "q": "ु", "w": "ू", "`": "ृ", "s": "े", "S": "ै",
    "ks": "ो", "kS": "ौ", "‚": "ॉ", "W": "ॅ", "È": "ीं",
    "a": "ं", "¡": "ँ", "%": "ः", "~": "्", "+": "़", "z": "्र", "ª": "्र", "~j": "्र",
    "î": "्य", "Ó": "्य",

    // ---- consonants: full and half forms ----
    "d": "क", "Dk": "क", "D": "क्", "[k": "ख", "[": "ख्", "x": "ग", "Xk": "ग", "X": "ग्",
    "?k": "घ", "?": "घ्", "Ä": "घ", "³": "ङ",
    "p": "च", "Pk": "च", "P": "च्", "N": "छ", "t": "ज", "Tk": "ज", "T": "ज्",
    ">": "झ", "÷": "झ्", "Ö": "झ्", "¥": "ञ",
    "V": "ट", "B": "ठ", "M": "ड", "<": "ढ", ".k": "ण", ".": "ण्",
    "r": "त", "Rk": "त", "R": "त्", "Fk": "थ", "F": "थ्",
    "n": "द", "/k": "ध", "èk": "ध", "/": "ध्", "è": "ध्", "Ë": "ध्",
    "u": "न", "Uk": "न", "U": "न्",
    "i": "प", "Ik": "प", "I": "प्", "Q": "फ", "¶": "फ्",
    "c": "ब", "Ck": "ब", "C": "ब्", "Hk": "भ", "H": "भ्", "Ò": "भ",
    "e": "म", "Ek": "म", "E": "म्",
    ";": "य", "¸": "य्", "j": "र", "y": "ल", "Yk": "ल", "Y": "ल्", "G": "ळ",
    "o": "व", "Ok": "व", "O": "व्",
    "'k": "श", "'": "श्", "Ü": "श्", "\"k": "ष", "\"": "ष्",
    "l": "स", "Lk": "स", "L": "स्", "g": "ह",

    // ---- nukta letters ----
    "d+": "क़", "[+k": "ख़", "[+": "ख़्", "x+": "ग़", "t+": "ज़", "T+": "ज़्",
    "M+": "ड़", "<+": "ढ़", "Q+": "फ़", "¶+": "फ़्", ";+": "य़",

    // ---- ready-made conjuncts ----
    "{k": "क्ष", "{": "क्ष्", "K": "ज्ञ", "=": "त्र", "«": "त्र्", "J": "श्र",
    "Ø": "क्र", "ç": "प्र", "Á": "प्र", "xz": "ग्र", "æ": "द्र", "Ý": "फ्र",
    "Vª": "ट्र", "Mª": "ड्र", "<ª": "ढ्र", "Nª": "छ्र",
    "Ùk": "त्त", "Ù": "त्त्", "ä": "क्त", "ô": "क्क", "–": "दृ", "—": "कृ", "Ñ": "कृ",
    "é": "न्न", "™": "न्न्", ")": "द्ध", "}": "द्व", "|": "द्य", "í": "द्द", "Ì": "द्द",
    "ê": "ट्ट", "Í": "ट्ट", "ë": "ट्ठ", "Î": "ट्ठ", "ì": "ड्ड", "Ï": "ड्ड", "ï": "ड्ढ", "Ô": "ड्ढ",
    "Nî": "छ्य", "Vî": "ट्य", "Bî": "ठ्य", "Mî": "ड्य", "<î": "ढ्य",
    "à": "ह्न", "á": "ह्य", "â": "हृ", "ã": "ह्म", "º": "ह्", "ºz": "ह्र",
    "#": "रु", ":": "रू",

    // ---- Devanagari digits (Alt-codes in Kruti Dev); plain 0-9 stay as they are ----
    "å": "०", "ƒ": "१", "„": "२", "…": "३", "†": "४", "‡": "५", "ˆ": "६", "‰": "७", "Š": "८", "‹": "९",

    // ---- punctuation that Kruti Dev moves to other keys ----
    "A": "।", "-": ".", "&": "-", "¼": "(", "½": ")", "]": ",", "@": "/", "(": ";",
    "^": "‘", "*": "’", "Þ": "“", "ß": "”", "¿": "{", "À": "}", "¾": "=", "\\": "?",
    "ñ": "॰", "Œ": "॰", "·": "ऽ", "•": "ऽ",
  };

  const KEYS = Object.keys(MAP).sort((a, b) => b.length - a.length);
  const MAX_KEY = KEYS[0].length;
  const LOOKUP = new Map(KEYS.map((k) => [k, MAP[k]]));

  const I_MATRA = "";
  const REPH = "";
  // A consonant, with an optional nukta
  const CONS = "[क-हक़-य़]़?";
  // One consonant cluster: any number of half letters, then a full letter
  const CLUSTER = `(?:${CONS}्)*${CONS}`;
  const SIGNS = "[ा-ौॢॣँ-ः]*";

  const RE_I_MATRA = new RegExp(`${I_MATRA}(${CLUSTER})`, "g");
  const RE_REPH = new RegExp(`(${CLUSTER}${SIGNS})${REPH}`, "g");

  function mapKeys(text) {
    let out = "";
    let i = 0;
    while (i < text.length) {
      let matched = false;
      for (let len = Math.min(MAX_KEY, text.length - i); len > 0; len--) {
        const piece = text.substr(i, len);
        const value = LOOKUP.get(piece);
        if (value !== undefined) {
          out += value;
          i += len;
          matched = true;
          break;
        }
      }
      if (!matched) out += text[i++];
    }
    return out;
  }

  function cleanUp(text) {
    return text
      .replace(/्ा/g, "")          // half letter + ा = full letter
      .replace(/ाे/g, "ो")         // ा + े typed separately
      .replace(/ाै/g, "ौ")
      .replace(/अा/g, "आ").replace(/आे/g, "ओ").replace(/आै/g, "औ").replace(/एे/g, "ऐ")
      .replace(/इ/g, "ई")
      .replace(/ं{2,}/g, "ं")
      .replace(/्{2,}/g, "्");
  }

  /** Convert a whole Kruti Dev string to Unicode. */
  function toUnicode(text) {
    if (!text) return "";
    let out = cleanUp(mapKeys(text));
    out = out.replace(RE_I_MATRA, "$1ि");
    out = out.replace(RE_REPH, "र्$1");
    // Anything left over had nothing to attach to: show it as plain signs
    out = out.replace(new RegExp(I_MATRA, "g"), "ि").replace(new RegExp(REPH, "g"), "र्");
    // A visarga standing alone was typed as a colon ("नाम % राम" -> "नाम : राम")
    out = out.replace(/(^|[\s(])ः/g, "$1:");
    return out.normalize("NFC");
  }

  /** Convert only the parts that are not already Devanagari (for "convert this box"). */
  function toUnicodeMixed(text) {
    // Word by word: leave anything already in Hindi, and bare numbers/punctuation, alone
    return text.replace(/\S+/g, (word) =>
      /[ऀ-ॿ]/.test(word) || !/[A-Za-z -™]/.test(word) ? word : toUnicode(word));
  }

  // ---------- Kruti Dev detection for plain-text pastes ----------
  const KRUTI_WORDS = new Set(("gS gSa dk ds dh esa vkSj ls ij fd Jh Jherh rFkk ;g og Fkk Fkh Fks ;s" +
    " ftyk rglhy xzke iq= iq=h ifr fuoklh uke frfFk fnukad Hkwfe [kljk ekStk lEifRr Øsrk foØsrk" +
    " jftLVªh ewY; :i;s xokg gLrk{kj dks Hkh ugha ;fn tks gksxk djsa fy, gq, x;k xbZ").split(" "));
  const ENGLISH_WORDS = new Set(("the and of to in is for on with as by at from this that are be or" +
    " name no not date village district father mother son wife address plot area price total").split(" "));

  /** True when plain text looks like it was typed in Kruti Dev. */
  function looksLikeKruti(text) {
    if (!text || /[ऀ-ॿ]/.test(text)) return false;
    const words = text.split(/\s+/).filter((w) => /[a-zA-Z]/.test(w));
    if (!words.length) return false;
    let kruti = 0;
    let english = 0;
    for (const raw of words) {
      const w = raw.replace(/^[^\w;'"\[\/{]+|[^\w;'"\]\/}A]+$/g, "");
      const lower = w.toLowerCase();
      if (ENGLISH_WORDS.has(lower)) english++;
      if (KRUTI_WORDS.has(w) || KRUTI_WORDS.has(w.replace(/A$/, ""))) kruti += 2;
      else if (/[bcdfghjklmnpqrstvwxyz][k][a-zA-Z;]|[a-z][;'"\/\[{][a-z]|^f[a-z]|[a-z]Z$|kS|ks$/.test(w)) kruti++;
      else if (/^[A-Z]?[a-z]*[aeiou][a-z]*$/.test(w) && !/k[a-z]/.test(w)) english++;
    }
    return kruti >= 2 && kruti > english * 1.5;
  }

  const api = { toUnicode, toUnicodeMixed, looksLikeKruti };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KrutiDev = api;
})(typeof self !== "undefined" ? self : this);
