/*
 * Registry words people type in Hinglish, with the spelling they should become.
 * These always come first in the suggestions, before Google's (Google writes
 * "chetrafal" as छेत्रफल and "kreta" as करता).
 * Add a word: "how it is typed": "हिंदी",  (all lowercase on the left)
 */
(function (root) {
  const W = {
    // area and land
    "chetrafal": "क्षेत्रफल", "chhetrafal": "क्षेत्रफल", "chetraphal": "क्षेत्रफल", "chhetraphal": "क्षेत्रफल",
    "kshetrafal": "क्षेत्रफल", "kshetraphal": "क्षेत्रफल", "shetrafal": "क्षेत्रफल", "chetrfal": "क्षेत्रफल",
    "chetra": "क्षेत्र", "chhetra": "क्षेत्र", "kshetra": "क्षेत्र", "chetr": "क्षेत्र",
    "khesra": "खेसरा", "kheshra": "खेसरा", "khesara": "खेसरा", "khasra": "खसरा",
    "khata": "खाता", "khaata": "खाता", "khatiyan": "खतियान", "khatian": "खतियान",
    "katha": "कट्ठा", "kattha": "कट्ठा", "katta": "कट्ठा", "dhur": "धुर", "dhoor": "धुर",
    "dismil": "डिसमिल", "decimal": "डिसमिल", "dicimal": "डिसमिल", "bigha": "बीघा",
    "rakba": "रकबा", "rakwa": "रकबा", "rakaba": "रकबा",
    "zamin": "जमीन", "zameen": "जमीन", "jamin": "जमीन", "jameen": "जमीन", "bhumi": "भूमि", "bhoomi": "भूमि",
    "lagan": "लगान", "jamabandi": "जमाबंदी", "dakhil": "दाखिल", "kharij": "खारिज",
    "mauja": "मौजा", "mouza": "मौजा", "mauza": "मौजा", "mouja": "मौजा",
    "chauhaddi": "चौहद्दी", "chouhaddi": "चौहद्दी", "chauhadi": "चौहद्दी",
    "sampatti": "संपत्ति", "sampati": "संपत्ति", "sampatt": "संपत्ति",
    "makan": "मकान", "makaan": "मकान", "plot": "प्लॉट", "flat": "फ्लैट",
    "purab": "पूरब", "purv": "पूर्व", "poorv": "पूर्व", "paschim": "पश्चिम", "pashchim": "पश्चिम",
    "uttar": "उत्तर", "dakshin": "दक्षिण", "dakchin": "दक्षिण", "dachhin": "दक्षिण",

    // places and offices
    "thana": "थाना", "anchal": "अंचल", "prakhand": "प्रखंड", "panchayat": "पंचायत",
    "zila": "जिला", "jila": "जिला", "zilla": "जिला", "anumandal": "अनुमंडल",
    "gram": "ग्राम", "graam": "ग्राम", "gaon": "गाँव", "mohalla": "मोहल्ला", "ward": "वार्ड",
    "karyalay": "कार्यालय", "karyalaya": "कार्यालय", "nibandhan": "निबंधन", "nibandhak": "निबंधक",
    "registry": "रजिस्ट्री", "rajistri": "रजिस्ट्री",

    // deed words
    "kreta": "क्रेता", "kraeta": "क्रेता", "vikreta": "विक्रेता", "bikreta": "विक्रेता",
    "kharidar": "खरीदार", "vikray": "विक्रय", "bikray": "विक्रय", "bikri": "बिक्री",
    "kewala": "केवाला", "kebala": "केवाला", "dastavez": "दस्तावेज", "dastavej": "दस्तावेज", "dastawej": "दस्तावेज",
    "vilekh": "विलेख", "bilekh": "विलेख", "hastakshar": "हस्ताक्षर", "hastachhar": "हस्ताक्षर",
    "gawah": "गवाह", "gavah": "गवाह", "sakshi": "साक्षी", "sakchi": "साक्षी",
    "mulya": "मूल्य", "muly": "मूल्य", "rashi": "राशि", "shulk": "शुल्क", "stamp": "स्टाम्प",
    "rupaye": "रुपये", "rupye": "रुपये", "rupees": "रुपये", "lakh": "लाख", "hazar": "हजार", "hajar": "हजार",
    "sankhya": "संख्या", "sankhaya": "संख्या", "dinank": "दिनांक", "tithi": "तिथि", "hissa": "हिस्सा",

    // people
    "shri": "श्री", "sri": "श्री", "shrimati": "श्रीमती", "smt": "श्रीमती", "sushri": "सुश्री",
    "pita": "पिता", "pati": "पति", "patni": "पत्नी", "putra": "पुत्र", "putri": "पुत्री",
    "swargiya": "स्वर्गीय", "swargeey": "स्वर्गीय", "late": "स्वर्गीय", "nivasi": "निवासी", "niwasi": "निवासी",
    "umra": "उम्र", "umar": "उम्र", "jati": "जाति", "pesha": "पेशा", "dharm": "धर्म",
    "pahchan": "पहचान", "pehchan": "पहचान", "aadhar": "आधार", "aadhaar": "आधार", "adhar": "आधार",
  };
  if (typeof module !== "undefined" && module.exports) module.exports = W;
  else root.RegistryWords = W;
})(typeof self !== "undefined" ? self : this);
