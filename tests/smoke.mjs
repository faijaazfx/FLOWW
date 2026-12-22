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
  // ---- vaste scannerlijst: verwijderde scanners en oude namen mogen nergens meer opduiken, ook niet als ze in de database staan ----
  const NAMES = ["FLOWW Main", "FLOWW Pulse", "Sky Rebound", "Sky Sprint", "Sky Scalper"], OLD = /SR (Vlag|Flag|Combinat)|Mini v2|FLOWW Dag|FLOWW Mini|floww-dag|\bundefined\b|\bNaN\b|[+−-]\d[\d.,]*R\b/;
  const fail = (m) => { fails++; console.log(`✗ [${lang}] ${m}`); };
  await page.evaluate(() => { for (const [id, name] of [["floww-dag", "FLOWW Dag"], ["sr-ny", "SR NY-uitbraak"], ["floww-mini", "FLOWW Mini"]]) S.strategies.push({ id, name, color: "#38BDF8", mode: "manual", sort: 9 });
    const a = S.accounts.find((x) => x.id === "eigen-broker"); S.ea = [{ id: "e1", account_id: a.id, mode: "confirm", strats: {}, max_dev: 3, max_risk: 50, bid: PX.p, ask: PX.p, last_seen: new Date().toISOString() }]; });
  const def = await page.evaluate(() => ({ namen: DEFAULT_STRATS.map((x) => x.name), kleur: new Set(DEFAULT_STRATS.map((x) => x.color)).size, info: DEFAULT_STRATS.filter((x) => !STRAT_INFO[x.id]?.bt?.length || !STRAT_INFO[x.id].install?.length).map((x) => x.id), pad: [...new Set(btData().map((t) => t.path))].filter((p) => !PATHS[p]), bt: DEFAULT_STRATS.filter((x) => STRAT_INFO[x.id].bt.reduce((n, b) => n + b.n, 0) !== btData().filter((t) => stratOf(t) === x.id).length).map((x) => x.id) }));
  if (JSON.stringify(def.namen) !== JSON.stringify(NAMES)) fail("scannerlijst: " + def.namen); if (def.kleur !== NAMES.length) fail("dubbele kleur"); if (def.info.length) fail("zonder uitleg of backtest: " + def.info); if (def.pad.length) fail("pad zonder naam: " + def.pad); if (def.bt.length) fail("aantal trades klopt niet met de handelslijst: " + def.bt);
  const ids = ["floww-main", "floww-mini-v2", "sr-combi", "sr-vlag", "sky-scalper"], views = ["home", "scanners", "coach", "stats", "analyse", "journaal", "rapporten", "bibliotheek", "meer", "meer/account", "ea/eigen-broker", "eigen-trade", "grafiek", "account/eigen-broker"];
  for (const id of ids) for (const tab of ["overzicht", "trades", "backtest", "regels", "installeren"]) views.push(`strategie/${id}|${tab}`);
  for (const src of ["live", "bt"]) for (const v of views) {
    const [h, tab] = v.split("|"); if (src === "bt" && !/home|scanners|stats|journaal/.test(h)) continue;
    await page.evaluate(([h, tab, src]) => { S.src = src; if (tab) S.stab = tab; location.hash = "#/" + h; rerender(); }, [h, tab, src]); await page.waitForTimeout(220);
    const txt = await page.evaluate(() => { document.querySelectorAll("#view details").forEach((d) => { d.open = true; }); return document.querySelector("#view").innerText + " " + [...document.querySelectorAll("#view option")].map((o) => o.textContent).join(" "); });
    const hit = tab === "installeren" ? txt.replace(/.*(Mini v2|SR ).*/g, "").match(OLD) : txt.match(OLD); if (hit) fail(`${src} #/${v}: "${txt.slice(Math.max(0, hit.index - 40), hit.index + 40).replace(/\n/g, " ")}"`);
    if (h === "scanners") { const c = await page.evaluate(() => [document.querySelectorAll(".scard").length, document.querySelectorAll(".scmp-r").length]); if (c[0] !== NAMES.length || c[1] !== NAMES.length) fail(`${src} scanners toont ${c[0]} kaarten en ${c[1]} regels, verwacht ${NAMES.length}`); }
    if (h === "ea/eigen-broker") for (const nm of NAMES) if (!txt.includes(nm)) fail("EA-pagina mist " + nm);
  }
  const lagen = await page.evaluate(() => { S.src = "live"; const d = document.createElement("div"); d.innerHTML = lagenSheet() + chartLegend(); return d.innerText || d.textContent; }); if (OLD.test(lagen)) fail("grafieklagen: " + lagen.match(OLD)[0]);
  console.log(`✓ [${lang}] scannerlijst en namen gecontroleerd (${views.length} schermen)`);
  await ctx.close();
}
await browser.close();
if (fails) { console.log(`\n${fails} pagina('s) met fouten`); process.exit(1); }
console.log("\nAlle pagina's OK");
