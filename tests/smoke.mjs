// FLOWW rooktest: opent elke pagina in de demo (NL en EN, iPhone-formaat) en faalt bij een JavaScript-fout.
// Gebruik: python3 -m http.server 8767 &  node tests/smoke.mjs   (of BASE=https://... node tests/smoke.mjs)
import { createRequire } from "module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE || "http://localhost:8767/index.html";
const ROUTES = ["home", "journaal", "stats", "tools", "doelen", "coach", "scanners", "strategie/floww-main", "strategie/sr-combi", "strategie/sr-retest", "strategie/sky-scalper", "eigen-trade/%2Bdemo_open", "grafiek", "nieuws", "sterkte", "sentiment", "sessies", "accounts", "account-hub", "compound", "analyse", "eigen-trade", "meer", "privacy", "bibliotheek", "week", "rapporten", "dag", "rapport"];
const browser = await chromium.launch();
let fails = 0;
for (const lang of ["nl", "en"]) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  await ctx.addInitScript((l) => { try { sessionStorage.setItem("floww-splash", "1"); localStorage.setItem("floww-lang", l); } catch {} }, lang);
  const page = await ctx.newPage(), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::|ERR_|favicon|twelvedata|binance|supabase/i.test(m.text())) errs.push("console: " + m.text()); });
  await page.goto(BASE + "?demo=1#/home", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  for (const r of ROUTES) {
    errs.length = 0;
    await page.evaluate((h) => { location.hash = "#/" + h; }, r);
    await page.waitForTimeout(r === "grafiek" ? 1500 : 500);
    const empty = await page.evaluate(() => (document.querySelector("#view")?.innerText || "").trim().length < 20);
    if (errs.length || empty) { fails++; console.log(`✗ [${lang}] #/${r}: ${empty ? "lege pagina " : ""}${errs.join(" | ")}`); } else console.log(`✓ [${lang}] #/${r}`);
  }
  await ctx.close();
}
await browser.close();
if (fails) { console.log(`\n${fails} pagina('s) met fouten`); process.exit(1); }
console.log("\nAlle pagina's OK");
