// Makes the Chrome Web Store images in store/images/.
// Needs the test server (python -m http.server 8765 in this folder) and a Playwright install.
//   node store/capture.cjs [path-to-playwright]
const path = require("path");
const fs = require("fs");
const { chromium } = require(process.argv[2] || "playwright");

const BASE = "http://localhost:8765/store/";
const OUT = path.join(__dirname, "images");
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const open = async (shot) => {
    await page.goto(`${BASE}demo.html?shot=${shot}`);
    await page.waitForLoadState("networkidle");
    await wait(300);
  };
  const save = (name) => page.screenshot({ path: path.join(OUT, name) });
  const bar = (text) => page.locator("kd-mangal-ui").locator(`button:has-text("${text}")`).first();

  // 1. Hinglish typing with the suggestion box open on a registry word
  await open("hinglish");
  await page.click("#seller");
  await page.keyboard.type("ram kumar ", { delay: 40 });
  await wait(900);
  await page.click("#deed");
  await page.keyboard.type("shri ram kumar putra shyam lal nivasi gram belaganj zila gaya ki zameen khesra sankhya 245 ", { delay: 35 });
  await wait(1200);
  await page.keyboard.type("chetrafal", { delay: 60 });
  await page.locator("kd-mangal-ui").evaluate((h) => new Promise((done) => {
    const t = setInterval(() => { if (!/…/.test(h.shadowRoot.textContent)) { clearInterval(t); done(); } }, 100);
    setTimeout(() => { clearInterval(t); done(); }, 8000);
  }));
  await wait(300);
  await save("1-hinglish.png");

  // 2. Kruti Dev typing
  await open("kruti");
  await page.click("#seller");
  await page.keyboard.type("jke dqekj", { delay: 30 });
  await page.click("#buyer");
  await page.keyboard.type("lhrk nsoh", { delay: 30 });
  await page.click("#deed");
  await page.keyboard.type("foØsrk Jh jke dqekj] iq= Lo0 ';ke yky] fuoklh xzke csykxat] ftyk x;k] viuh tehu [ksljk la[;k 245] {ks=Qy 12 fMlfey] Øsrk dks csprs gSaA", { delay: 12 });
  await wait(400);
  await save("2-kruti-dev.png");

  // 3. Paste from a Kruti Dev Word file
  await open("paste");
  await page.click("#deed");
  await page.evaluate(() => {
    const dt = new DataTransfer();
    const kd = "foØsrk Jh jke dqekj] iq= Lo0 ';ke yky] fuoklh xzke csykxat] ftyk x;kA vk/kkj la[;k 1234 5678 9012A [ksljk la[;k 245] {ks=Qy 12 fMlfey";
    dt.setData("text/plain", kd);
    dt.setData("text/html", `<p><span style="font-family:'Kruti Dev 010'">foØsrk Jh jke dqekj] iq= Lo0 ';ke yky] fuoklh xzke csykxat] ftyk x;kA</span> <span style="font-family:'Kruti Dev 010'">vk/kkj la[;k</span> 1234 5678 9012<span style="font-family:'Kruti Dev 010'">A [ksljk la[;k</span> 245, <span style="font-family:'Kruti Dev 010'">{ks=Qy 12 fMlfey</span></p>`);
    const el = document.getElementById("deed");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await wait(700);
  await save("3-paste.png");

  // 4. AI check review
  await open("ai");
  await page.click("#seller");
  await page.keyboard.type("राम कुमार");
  await page.click("#buyer");
  await page.keyboard.type("सीता देवी");
  await page.click("#deed");
  await page.keyboard.type("विक्रेता श्री राम कुमार, पुत्र स्व0 श्याम लाल, निवासि ग्राम बेलागंज, जीला गया, अपनी जमीन खेसरा संख्या 245, क्षेत्रफल 12 डिसमिल, क्रेत श्रीमती सीता देवी को बेचते हैं। दिनाक 02.12.2026");
  await wait(300);
  await bar("AI").click();
  await wait(1200);
  await save("4-ai-check.png");

  // 5. Popup
  await open("popup");
  await wait(800);
  await save("5-popup.png");

  // promo tiles
  for (const [size, w, h, name] of [["small", 440, 280, "promo-small-440x280.png"], ["marquee", 1400, 560, "promo-marquee-1400x560.png"]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${BASE}tile.html?size=${size}`);
    await wait(300);
    await save(name);
  }

  await browser.close();
  console.log("saved to", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
