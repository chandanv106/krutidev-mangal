// Run with:  node tests/converter.test.js
const { toUnicode, toUnicodeMixed, looksLikeKruti } = require("../converter.js");

const CASES = [
  ["vkidk Lokxr gS", "आपका स्वागत है"],
  ["Hkkjr", "भारत"],
  ["/keZ", "धर्म"],
  ["fodz; foys[k", "विक्रय विलेख"],
  ["jftLVªh", "रजिस्ट्री"],
  ["iq=", "पुत्र"],
  ["Jherh", "श्रीमती"],
  ["fuoklh", "निवासी"],
  ["xzke", "ग्राम"],
  ["rglhy", "तहसील"],
  ["ftyk", "जिला"],
  ["eksgYyk", "मोहल्ला"],
  ["{ks=Qy", "क्षेत्रफल"],
  ["dk;kZy;", "कार्यालय"],
  ["iathdj.k", "पंजीकरण"],
  ["Øsrk", "क्रेता"],
  ["foØsrk", "विक्रेता"],
  ["lEifRr", "सम्पत्ति"],
  ["e`R;q", "मृत्यु"],
  ["gLrk{kj", "हस्ताक्षर"],
  ["fnukad", "दिनांक"],
  ["Jh", "श्री"],
  ["fiz;k", "प्रिया"],
  ["nLrkost", "दस्तावेज"],
  ["v/;{k", "अध्यक्ष"],
  ["dhfrZ", "कीर्ति"],
  ["iwoZ", "पूर्व"],
  ["lw;Z", "सूर्य"],
  ["dk;ZØe", "कार्यक्रम"],
  ["vkSj", "और"],
  ["mÙkj", "उत्तर"],
  ["nf{k.k", "दक्षिण"],
  ["if'pe", "पश्चिम"],
  ["fl)kFkZ", "सिद्धार्थ"],
  ["Hkwfe", "भूमि"],
  ["e/;izns'k", "मध्यप्रदेश"],
  ["fgUnh", "हिन्दी"],
  ["vk/kkj", "आधार"],
  ["dksbZ", "कोई"],
  ["lkeF;Z", "सामर्थ्य"],
  ["[kljk ua0 123", "खसरा नं0 123"],
  ["iq=h Jh jke dqekj", "पुत्री श्री राम कुमार"],
  ["eSa ;gk¡ gw¡A", "मैं यहाँ हूँ।"],
  ["lM+d", "सड़क"],
  ["ckn", "बाद"],
  ["fL=;k¡", "स्त्रियाँ"],
  ["fdlh", "किसी"],
  ["ewY; :i;s 5]00]000@&", "मूल्य रूपये 5,00,000/-"],
  ["iSr`d", "पैतृक"],
  ["e/;LFk", "मध्यस्थ"],
  ["ikl iksVZ", "पास पोर्ट"],
  ["Øsrk dk uke % lqfuy oekZ", "क्रेता का नाम : सुनिल वर्मा"],
  ["vr%", "अतः"],
  ["Jh jke dqekj iq= Jh ';ke yky fuoklh xzke & jkeiqj", "श्री राम कुमार पुत्र श्री श्याम लाल निवासी ग्राम - रामपुर"],
];

let failed = 0;
for (const [input, expected] of CASES) {
  const got = toUnicode(input);
  if (got !== expected.normalize("NFC")) {
    failed++;
    console.log(`FAIL  ${input}  ->  ${got}   (expected ${expected})`);
  }
}

const mixed = toUnicodeMixed("नाम: jke dqekj");
if (mixed !== "नाम: राम कुमार") { failed++; console.log("FAIL mixed ->", mixed); }

const detect = [
  ["vkidk Lokxr gS", true],
  ["Jh jke dqekj iq= Jh ';ke yky fuoklh xzke", true],
  ["The name of the seller is Ram Kumar", false],
  ["Plot no 42, village Rampur", false],
  ["राम कुमार", false],
];
for (const [text, want] of detect) {
  if (looksLikeKruti(text) !== want) { failed++; console.log(`FAIL detect "${text}" -> ${!want}`); }
}

const { toHindi } = require("../translit.js");
const TRANSLIT = [["hindi", "हिंदी"], ["vikreta", "विक्रेता"], ["mera naam", "मेरा नाम"], ["plot 42, ward 7", "प्लोत 42, वर्द 7"]];
for (const [text, want] of TRANSLIT) {
  if (toHindi(text) !== want) { failed++; console.log(`FAIL translit "${text}" -> ${toHindi(text)}`); }
}

console.log(failed ? `\n${failed} failed` : `\nAll ${CASES.length + 1 + detect.length + TRANSLIT.length} checks passed`);
process.exit(failed ? 1 : 0);
