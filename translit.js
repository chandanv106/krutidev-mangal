/*
 * Offline Hinglish -> Devanagari, used only when Google's transliteration
 * service cannot be reached. Rough but readable: "khasra" -> "खसरा".
 */
(function (root) {
  "use strict";

  const CONSONANTS = [
    ["ksh", "क्ष"], ["chh", "छ"], ["shr", "श्र"], ["gy", "ज्ञ"], ["tr", "त्र"],
    ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"], ["th", "थ"], ["dh", "ध"],
    ["ph", "फ"], ["bh", "भ"], ["sh", "श"],
    ["k", "क"], ["g", "ग"], ["c", "क"], ["j", "ज"], ["t", "त"], ["d", "द"], ["n", "न"],
    ["p", "प"], ["f", "फ"], ["b", "ब"], ["m", "म"], ["y", "य"], ["r", "र"], ["l", "ल"],
    ["v", "व"], ["w", "व"], ["s", "स"], ["h", "ह"], ["z", "ज़"], ["x", "क्स"], ["q", "क"],
  ];
  // [latin, independent vowel, matra]
  const VOWELS = [
    ["aa", "आ", "ा"], ["ai", "ऐ", "ै"], ["au", "औ", "ौ"], ["ee", "ई", "ी"], ["ii", "ई", "ी"],
    ["oo", "ऊ", "ू"], ["uu", "ऊ", "ू"], ["a", "अ", ""], ["i", "इ", "ि"], ["u", "उ", "ु"],
    ["e", "ए", "े"], ["o", "ओ", "ो"],
  ];

  function match(list, s, i) {
    for (const item of list) if (s.startsWith(item[0], i)) return item;
    return null;
  }

  function word(w) {
    const s = w.toLowerCase();
    let out = "";
    let afterConsonant = false;
    for (let i = 0; i < s.length; ) {
      const v = match(VOWELS, s, i);
      if (v) {
        const last = i + v[0].length >= s.length;
        if (afterConsonant) {
          // a final "a" / "i" in Hinglish is nearly always long: khasra, nivasi
          if (last && v[0] === "a") out += "ा";
          else if (last && v[0] === "i") out += "ी";
          else out += v[2];
        } else {
          out += last && v[0] === "i" && out ? "ई" : v[1];
        }
        afterConsonant = false;
        i += v[0].length;
        continue;
      }
      const c = match(CONSONANTS, s, i);
      if (c) {
        const next = match(CONSONANTS, s, i + c[0].length);
        // "n" before another consonant is a nasal dot: hindi -> हिंदी
        if (c[0] === "n" && next && !afterConsonant && out) {
          out += "ं";
        } else {
          if (afterConsonant) out += "्";
          out += c[1];
          afterConsonant = true;
        }
        i += c[0].length;
        continue;
      }
      out += s[i++];
      afterConsonant = false;
    }
    return out;
  }

  /** Convert every English-letter word, leave numbers, punctuation and Hindi alone. */
  function toHindi(text) {
    return text.replace(/[A-Za-z]+/g, word);
  }

  const api = { toHindi, word };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Translit = api;
})(typeof self !== "undefined" ? self : this);
