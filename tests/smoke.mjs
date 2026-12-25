// FLOWW rooktest: opent elke pagina in de demo (NL en EN, iPhone-formaat) en faalt bij een JavaScript-fout.
// Gebruik: python3 -m http.server 8767 &  node tests/smoke.mjs   (of BASE=https://... node tests/smoke.mjs)
import { createRequire } from "module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE || "http://localhost:8767/index.html";
const ROUTES = ["home", "journaal", "stats", "tools", "doelen", "coach", "scanners", "strategie/floww-main", "strategie/sr-combi", "strategie/sr-retest", "strategie/sky-scalper", "eigen-trade/%2Bdemo_open", "widgets", "grafiek", "nieuws", "sterkte", "sentiment", "sessies", "accounts", "account-hub", "compound", "analyse", "eigen-trade", "meer", "privacy", "bibliotheek", "week", "rapporten", "dag", "rapport"];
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
  for (const id of ids) for (const tab of ["overzicht", "trades", "regels", "installeren"]) views.push(`strategie/${id}|${tab}`);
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
  const cf = await page.evaluate(() => { S.src = "bt"; S.period = "alles"; const d = document.createElement("div"), o = []; for (const x of scanStrats()) { d.innerHTML = scannerCard(x); const a = d.querySelector(".m3 b").textContent; d.innerHTML = scanCompare(); const b = [...d.querySelectorAll(".scmp-r")].find((r) => r.textContent.includes(x.name)).querySelector(".scmp-v b").textContent; S.stab = "overzicht"; d.innerHTML = viewStrategy(x.id); const c = d.querySelector(".tile .v").textContent; if (a !== b || a !== c) o.push([x.name, a, b, c]); } S.src = "live"; return o; }); if (cf.length) fail("backtestcijfers verschillen: " + JSON.stringify(cf));
  // ---- live of backtest, nooit allebei op één kaart ----
  const dub = await page.evaluate(() => { const o = []; for (const m of ["live", "bt"]) { S.src = m; const d = document.createElement("div"); for (const x of scanStrats()) { d.innerHTML = scannerCard(x); if (/backtest/i.test(d.textContent) || d.querySelectorAll(".m3").length > 1) o.push(m + " " + x.id); d.innerHTML = viewStrategy(x.id); if ([...d.querySelectorAll("[data-stab]")].some((b) => b.dataset.stab === "backtest")) o.push("tab " + x.id); } } S.src = "live"; return o; }); if (dub.length) fail("backtest staat dubbel: " + dub);
  // ---- open signaal: overal een knop Uitvoeren, ook als de scanner bij de EA uit staat; geplaatst of dubbel = geen knop en telt niet dubbel ----
  // ---- live-test: elke scannerkaart toont het rondje met het juiste aantal, op de backtestkaart juist niet, en klaar = klaar ----
  const lt = await page.evaluate(() => { const o = [], T0 = S.trades, d = document.createElement("div"), P = PX.p; try { S.src = "live"; S.trades = [];
    for (const x of scanStrats()) for (const k of [0, 3, 20]) { const p0 = Object.keys(PATHS).find((q) => PATHS[q].strat === x.id || stratOf({ path: q, strategy: x.id }) === x.id && scanOk({ path: q, strategy: x.id })) || null;
      S.trades = Array.from({ length: k }, (_, i) => ({ trade_id: "L" + i, strategy: x.id, source: "signal", path: p0, symbol: "XAUUSD", side: "BUY", status: "closed", result: "TP2", result_r: 1, entry: P, sl_initial: P - 10, opened_at: new Date(Date.now() - (i + 1) * 6e4).toISOString(), closed_at: new Date().toISOString() }));
      const st = S.strategies.find((q) => q.id === x.id), ls = st?.live_since; if (st) st.live_since = new Date(Date.now() - 864e5).toISOString();
      d.innerHTML = scannerCard(x); const g = d.querySelector(".tring"), tx = g?.textContent || "geen"; if (st) st.live_since = ls; if (k < 20 ? tx !== k + "/20" : tx !== "✓") o.push([x.name, k, tx]); }
    S.src = "bt"; d.innerHTML = viewScanners(); if (d.querySelector(".tring")) o.push("rondje in backtest"); } finally { S.trades = T0; S.src = "live"; } return o; });
  if (lt.length) fail("live-test: " + JSON.stringify(lt));
  // ---- elke scanner dezelfde knop: Home, tradepagina, en een tik op de melding opent het plaatsscherm ----
  for (const [sid, path, tf] of [["floww-main", "D1_H4", "240"], ["floww-mini-v2", "H4_M30", "30"], ["sr-combi", "H1_CMB", "60"], ["sr-combi", "H4_CMB", "240"], ["sr-vlag", "H1_VLAG", "60"], ["sky-scalper", "M15_SKY", "15"]]) {
    const u = await page.evaluate(async ([sid, path, tf]) => { window.__T = window.__T || [S.trades, S.ea, S.orders, S.settings.active_account]; const P = PX.p, acc = S.accounts[0], iso = (m) => new Date(Date.now() - m * 6e4).toISOString(), id = "T_" + path, o = []; S.src = "live"; S.settings.active_account = acc.id; S.orders = [];
      S.ea = [{ id: "t", account_id: acc.id, mode: "confirm", strats: {}, max_dev: 3, max_risk: 50, bid: P, ask: P + 0.2, balance: 500, ccy: "USD", last_seen: iso(0), tick_at: iso(0) }];
      S.trades = [{ trade_id: id, strategy: sid, source: "signal", path, tf, symbol: "XAUUSD", side: "BUY", status: "open", taken: null, entry: P + 0.2, sl_initial: P - 19, sl_current: P - 19, tp1: P + 25, tp2: P + 50, opened_at: iso(Number(tf) + 1) }];
      if (!eaHomeCard().includes(id)) o.push("Home"); if (!viewTrade(id).includes("data-eafire")) o.push("tradepagina"); if (!/MT5/.test(scannerCard(stratById(sid)))) o.push("scannerkaart"); location.hash = "#/trade/" + id + "/uitvoeren"; return o; }, [sid, path, tf]);
    await page.waitForTimeout(650); const open = await page.evaluate(() => { const g = document.querySelector("#sheetBody #efGo"), ok = !!g && !g.disabled, h = location.hash; closeSheet(); return [ok, h]; });
    if (u.length) fail(`knop ontbreekt voor ${sid} ${path}: ${u}`); if (!open[0]) fail(`melding opent het plaatsscherm niet: ${sid} ${path} ${open[1]}`); }
  await page.evaluate(() => { [S.trades, S.ea, S.orders, S.settings.active_account] = window.__T; location.hash = "#/home"; rerender(); }); await page.waitForTimeout(300);
  const ea = await page.evaluate(async () => { const T0 = S.trades, E0 = S.ea, O0 = S.orders, A0 = S.settings.active_account, P = PX.p, acc = S.accounts[0], iso = (m) => new Date(Date.now() - m * 6e4).toISOString(); const o = [];
    try { S.src = "live"; S.settings.active_account = acc.id; S.orders = []; S.ea = [{ id: "t", account_id: acc.id, mode: "confirm", strats: {}, max_dev: 3, max_risk: 50, bid: P, ask: P + 0.2, balance: 500, ccy: "USD", last_seen: iso(0), tick_at: iso(0) }];
      const t = { trade_id: "T_SKY", strategy: "sky-scalper", source: "signal", path: "M15_SKY", tf: "15", symbol: "XAUUSD", side: "SELL", status: "open", taken: null, entry: P + 1, sl_initial: P + 20, sl_current: P + 20, tp2: P - 60, opened_at: iso(17) }; S.trades = [t];
      if (!eaHomeCard().includes("data-eafire")) o.push("geen knop op Home"); if (!viewTrade("T_SKY").includes("data-eafire")) o.push("geen knop op tradepagina"); openDecideSheet(t); if (!document.querySelector("#sheetBody [data-eafire]")) o.push("geen knop bij het vraagteken"); closeSheet();
      eaFireSheet("T_SKY"); await new Promise((r) => setTimeout(r, 60)); if (!document.querySelector("#efGo") || document.querySelector("#efOut").textContent.length < 20) o.push("plaatsblad leeg"); closeSheet();
      Object.assign(t, { taken: true, account_id: acc.id, lots: 0.01, fill_price: P + 1 }); if (!noMt5(t)) o.push("niet in MT5 wordt niet gezien"); if (Math.abs(openPnl()) > 0.001) o.push("telt mee zonder MT5"); if (!eaFire(t)) o.push("knop weg terwijl hij niet in MT5 staat");
      t.ticket = "1"; if (noMt5(t) || Math.abs(openPnl()) < 0.5) o.push("MT5-trade telt niet mee"); if (eaFire(t) || eaHomeCard()) o.push("knop blijft staan na plaatsen");
      t.ticket = null; t.taken = null; S.orders = [{ id: 1, ea_id: "t", action: "open", trade_id: "T_SKY", status: "sent" }]; if (eaFire(t)) o.push("dubbele opdracht mogelijk"); S.orders = []; t.status = "closed"; if (eaFire(t)) o.push("knop op gesloten signaal");
    } finally { S.trades = T0; S.ea = E0; S.orders = O0; S.settings.active_account = A0; } return o; }); if (ea.length) fail("uitvoeren: " + ea.join("; "));
  // ---- prijsalarm in de grafiek: tik = knop, knop = alarm, lijn en teller kloppen, dubbel of te dichtbij wordt geweigerd ----
  await page.evaluate(() => { S.src = "live"; S.alerts = []; CH.ck = false; CH.tf = "15"; location.hash = "#/grafiek"; rerender(); }); await page.waitForTimeout(1500);
  const al = await page.evaluate(async () => { const cv = document.querySelector("#chartCanvas"); if (!cv || !(CH.cache["15"]?.data.length > 50)) return "geen 15m-grafiek"; CH.cross = { x: 120, y: 90 }; drawChart(); const b = document.querySelector("#chalBtn"); if (b.classList.contains("hide")) return "knop niet zichtbaar"; const p = CH.crossP; b.click(); await new Promise((r) => setTimeout(r, 200));
    if (S.alerts.length !== 1 || Math.abs(S.alerts[0].price - p) > 0.001) return "alarm niet gezet op de gekozen prijs"; if (S.alerts[0].direction !== (p > PX.p ? "above" : "below")) return "verkeerde richting"; drawChart(); if (CH.alHit.length !== 1) return "geen lijn in de grafiek"; if (document.querySelector("[data-alcnt]").textContent !== "1") return "teller klopt niet";
    if (await alarmPut(p, "") || await alarmPut(PX.p, "") || await alarmPut(12, "")) return "ongeldig alarm geaccepteerd"; checkAlarms(p + (p > PX.p ? 1 : -1)); if (!S.alerts[0].triggered_at) return "alarm gaat niet af"; drawChart(); return CH.alHit.length ? "lijn blijft staan na afgaan" : ""; }); if (al) fail("prijsalarm: " + al);
  // ---- "Nog invullen": alleen genomen, gesloten en lege trades van de laatste 7 dagen; melding opent het journaalblad; opslaan haalt hem uit de lijst ----
  const jr = await page.evaluate(async () => { const T0 = S.trades, o = [], iso = (h) => new Date(Date.now() - h * 36e5).toISOString(), acc = S.accounts[0].id, w = (ms) => new Promise((r) => setTimeout(r, ms));
    const t = (id, x = {}) => ({ trade_id: id, source: "signal", strategy: "sr-combi", path: "H1_CMB", tf: "60", symbol: "XAUUSD", side: "SELL", status: "closed", taken: true, account_id: acc, entry: 3600, fill_price: 3600, sl_initial: 3620, sl_current: 3620, tp2: 3540, exit_price: 3620, lots: 0.01, result: "SL", result_r: -1, result_pts: -20, opened_at: iso(30), closed_at: iso(26), tags: null, notes: null, ...x });
    try { S.src = "live"; S.trades = [t("J1"), t("manual_J2", { source: "mt5", strategy: "eigen", path: null }), t("J3", { rating: 3 }), t("J4", { taken: false }), t("J5", { taken: null }), t("J6", { result: "NOT_FILLED" }), t("J7", { closed_at: iso(200), opened_at: iso(210) }), t("J8", { status: "open", closed_at: null }), t("J3~x", { copy_of: "J3" })];
      const ids = jrTodo().map((x) => x.trade_id).sort().join(); if (ids !== "J1,manual_J2") o.push("verkeerde lijst: " + ids);
      location.hash = "#/journaal"; rerender(); await w(250); if (!document.querySelector(".jbanner")) o.push("geen regel op Trades");
      location.hash = "#/journaal/invullen"; await w(400); if (document.querySelectorAll(".jtodo").length !== 2) o.push("lijst toont niet 2 trades");
      location.hash = "#/trade/J1/journaal"; await w(500); const jf = document.querySelector("#journalForm"); if (!jf || jf.closest("[hidden]")) o.push("melding opent het journaal niet"); if (/journaal$/.test(location.hash)) o.push("adres niet opgeschoond");
      S.trades.find((x) => x.trade_id === "J1").rating = 4; if (jrTodo().length !== 1) o.push("ingevulde trade blijft staan"); S.trades.find((x) => x.trade_id === "manual_J2").notes = "x"; if (jrBanner() || !/bij|up to date/.test(viewJrTodo())) o.push("lege lijst niet goed");
    } finally { S.trades = T0; location.hash = "#/home"; rerender(); } return o; }); if (jr.length) fail("journaal invullen: " + jr.join("; "));
  // ---- iPhone-widgets: elke widget in elk formaat, elke kleur en met verborgen bedragen; niets mag overlopen, afkappen of een bedrag laten zien in de privé-stand ----
  const wg = await page.evaluate(async () => { const o = [], w = (ms) => new Promise((r) => setTimeout(r, ms)); location.hash = "#/widgets"; await w(900); if (!document.querySelector("#wgStage canvas")) o.push("geen voorbeeld op de pagina");
    const c = await FlowwWidget.load(), d = await fetch("widget/demo.json").then((r) => r.json()), leeg = { ok: true, at: d.at, accounts: [], open: [], candles: [], alarms: [], signals: [], scanners: [], todo: { n: 0, rows: [] }, newsList: [], market: { open: true }, gold: null, gold_pct: null }, box = document.createElement("div"); box.style.cssText = "position:absolute;left:0;top:0;opacity:0"; document.body.append(box);
    if (c.TYPES.map((t) => t.k).join() !== WG_TYPES.map((t) => t[0]).join()) o.push("lijst in app en widget verschilt");
    for (const t of c.TYPES) for (const f of ["small", "medium", "large", "accessoryRectangular", "accessoryCircular", "accessoryInline"]) for (const [n, x, cfg] of [["nacht", d, {}], ["licht", d, { theme: "licht", chart: "candles" }], ["prive", d, { theme: "aurora", amounts: "prive" }], ["4xc", d, { theme: "goud", account: "eigen-broker" }], ["leeg", leeg, {}], ["dicht", { ...d, market: { open: false, holiday: true, next: "2026-12-27T23:00:00Z" }, gold_at: "2026-12-22T18:44:00Z", open: [], accounts: d.accounts.map((a) => ({ ...a, open: [], open_pnl: 0 })) }, {}], ["bij", { ...d, todo: { n: 0, days: 9, rows: [], week: d.todo.week.map((x) => ({ ...x, open: 0 })) } }, { theme: "goud" }]]) for (const sh of f === "small" || f === "large" ? [568, 667, 844, 932] : [568, 844]) {
      const r = await FlowwWidget.render(box, { type: t.k, family: f, data: { ...x, cfg, lang: LANG }, screenHeight: sh }), id = `${t.k} ${f} ${n} ${sh}`; if (r.over > 0.5) o.push(`${id} loopt ${r.over.toFixed(1)} over`); if (r.cut.length && sh > 700) o.push(`${id} kapt af: ${r.cut}`); if (/undefined|NaN|null|[+−-]\d[\d.,]*R\b/.test(r.text)) o.push(`${id} rare tekst`); if (n === "prive" && /[$€]\s?\d/.test(r.text)) o.push(`${id} toont een bedrag: ${r.text.match(/[$€]\s?\d[\d.,]*/)[0]}`); if (!r.url || !/^#\/[a-z]/.test(r.url.replace(/^\/?/, "")) && !/#\//.test(r.url)) o.push(`${id} zonder link`); }
    box.remove(); return o; }); if (wg.length) fail("widgets: " + wg.slice(0, 12).join("; ") + (wg.length > 12 ? ` (+${wg.length - 12})` : ""));
  const lagen = await page.evaluate(() => { S.src = "live"; const d = document.createElement("div"); d.innerHTML = lagenSheet() + chartLegend(); return d.innerText || d.textContent; }); if (OLD.test(lagen)) fail("grafieklagen: " + lagen.match(OLD)[0]);
  console.log(`✓ [${lang}] scannerlijst en namen gecontroleerd (${views.length} schermen)`);
  await ctx.close();
}
await browser.close();
if (fails) { console.log(`\n${fails} pagina('s) met fouten`); process.exit(1); }
console.log("\nAlle pagina's OK");
