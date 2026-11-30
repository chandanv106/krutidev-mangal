// Runs background.js's real suggestion code against Google (needs internet).
//   node tests/translit.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const store = {};
const listeners = [];
const chrome = {
  runtime: { onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onMessage: { addListener: (f) => listeners.push(f) } },
  contextMenus: { onClicked: { addListener() {} } },
  storage: { local: {
    get: async (k) => (typeof k === "string" ? { [k]: store[k] } : { ...k, ...store }),
    set: async (o) => Object.assign(store, o),
    remove: async () => {},
  } },
};
const ctx = vm.createContext({ chrome, fetch, console, URL, encodeURIComponent, setTimeout });
ctx.importScripts = (...files) => files.forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx));
ctx.self = ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8"), ctx);

const send = (msg) => new Promise((res) => { for (const f of listeners) if (f(msg, {}, res) === true) return; });

(async () => {
  const want = {
    chetrafal: "क्षेत्रफल", chhetrafal: "क्षेत्रफल", kreta: "क्रेता", vikreta: "विक्रेता", khata: "खाता",
    katha: "कट्ठा", kheshra: "खेसरा", lagan: "लगान", mauja: "मौजा", ram: "राम", kumar: "कुमार",
  };
  let failed = 0;
  for (const [word, first] of Object.entries(want)) {
    const { cands, error } = await send({ type: "translit", text: word });
    const ok = !error && cands[0] === first;
    if (!ok) failed++;
    console.log(`${ok ? "ok  " : "FAIL"} ${word.padEnd(11)} -> ${error || cands.join(" / ")}`);
  }
  // a word not in the list but said with "chh": the क्ष spelling should be offered
  const { cands } = await send({ type: "translit", text: "chhamata" });
  console.log(`info chhamata    -> ${cands.join(" / ")}`);
  // learning: pick the 3rd suggestion for "shyam", it must come first next time
  const before = (await send({ type: "translit", text: "shyam" })).cands;
  await send({ type: "learn", raw: "shyam", word: before[2] });
  const after = (await send({ type: "translit", text: "shyam" })).cands;
  const learned = after[0] === before[2];
  if (!learned) failed++;
  console.log(`${learned ? "ok  " : "FAIL"} learning    -> picked ${before[2]}, now first: ${after[0]}`);
  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
