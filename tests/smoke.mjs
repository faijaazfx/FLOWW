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
  // ---- backtest: nergens een ja/nee-knop; live wel ----
  for (const h of ["journaal", "strategie/sky-scalper", "trade/bt"]) { const k = await page.evaluate((h) => { S.src = "bt"; S.fOpen = true; S.stab = "trades"; location.hash = "#/" + (h === "trade/bt" ? "trade/" + encodeURIComponent(btData().find((t) => t.status === "closed").trade_id) : h); rerender(); return 0; }, h); await page.waitForTimeout(300);
    const c = await page.evaluate(() => [document.querySelectorAll("#view [data-take], #view [data-sel='taken'], #view [data-takenf]").length, document.querySelectorAll("#view .trow").length]); if (c[0]) fail(`backtest #/${h}: nog ${c[0]} ja/nee-knoppen`); if (h !== "trade/bt" && !c[1]) fail(`backtest #/${h}: geen trades`); }
  const lv = await page.evaluate(() => { S.src = "live"; S.stab = "trades"; S.fOpen = false; location.hash = "#/journaal"; rerender(); return document.querySelectorAll("#view [data-take]").length; }); await page.waitForTimeout(300); if (!(await page.evaluate(() => document.querySelectorAll("#view [data-take]").length))) fail("live: ja/nee-knop ontbreekt");
  // ---- één set backtestcijfers: kaart, vergelijking en scannerpagina tonen hetzelfde resultaat ----
  const cf = await page.evaluate(() => { S.src = "bt"; S.period = "alles"; const d = document.createElement("div"), o = []; for (const x of scanStrats()) { d.innerHTML = scannerCard(x); const a = d.querySelectorAll(".sct-r")[1].children[1].textContent; d.innerHTML = scanCompare(); const b = [...d.querySelectorAll(".scmp-r")].find((r) => r.textContent.includes(x.name)).querySelector(".scmp-v b").textContent; S.stab = "overzicht"; d.innerHTML = viewStrategy(x.id); const c = d.querySelector(".tile .v").textContent; if (a !== b || a !== c) o.push([x.name, a, b, c]); } S.src = "live"; return o; }); if (cf.length) fail("backtestcijfers verschillen: " + JSON.stringify(cf));
  // ---- prijsalarm in de grafiek: tik = knop, knop = alarm, lijn en teller kloppen, dubbel of te dichtbij wordt geweigerd ----
  await page.evaluate(() => { S.src = "live"; S.alerts = []; CH.ck = false; CH.tf = "15"; location.hash = "#/grafiek"; rerender(); }); await page.waitForTimeout(1500);
  const al = await page.evaluate(async () => { const cv = document.querySelector("#chartCanvas"); if (!cv || !(CH.cache["15"]?.data.length > 50)) return "geen 15m-grafiek"; CH.cross = { x: 120, y: 90 }; drawChart(); const b = document.querySelector("#chalBtn"); if (b.classList.contains("hide")) return "knop niet zichtbaar"; const p = CH.crossP; b.click(); await new Promise((r) => setTimeout(r, 200));
    if (S.alerts.length !== 1 || Math.abs(S.alerts[0].price - p) > 0.001) return "alarm niet gezet op de gekozen prijs"; if (S.alerts[0].direction !== (p > PX.p ? "above" : "below")) return "verkeerde richting"; drawChart(); if (CH.alHit.length !== 1) return "geen lijn in de grafiek"; if (document.querySelector("[data-alcnt]").textContent !== "1") return "teller klopt niet";
    if (await alarmPut(p, "") || await alarmPut(PX.p, "") || await alarmPut(12, "")) return "ongeldig alarm geaccepteerd"; checkAlarms(p + (p > PX.p ? 1 : -1)); if (!S.alerts[0].triggered_at) return "alarm gaat niet af"; drawChart(); return CH.alHit.length ? "lijn blijft staan na afgaan" : ""; }); if (al) fail("prijsalarm: " + al);
  const lagen = await page.evaluate(() => { S.src = "live"; const d = document.createElement("div"); d.innerHTML = lagenSheet() + chartLegend(); return d.innerText || d.textContent; }); if (OLD.test(lagen)) fail("grafieklagen: " + lagen.match(OLD)[0]);
  console.log(`✓ [${lang}] scannerlijst en namen gecontroleerd (${views.length} schermen)`);
  await ctx.close();
}
await browser.close();
if (fails) { console.log(`\n${fails} pagina('s) met fouten`); process.exit(1); }
console.log("\nAlle pagina's OK");
