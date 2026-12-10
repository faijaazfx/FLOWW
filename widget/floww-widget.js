// FLOWW by SkyRunners · iPhone-widget voor Scriptable (gratis app in de App Store)
// Formaten: klein, middel, groot en vergrendelscherm (rond, rechthoek, regel).
// Privé-modus: zet bij "Parameter" van de widget het woord  prive  → bedragen worden verborgen (•••), percentages blijven zichtbaar.
// Tik op de widget om FLOWW te openen.
const KEY = "__FLOWW_WIDGET_KEY__";
const API = "https://jeckhbbhylzbxslcnwnp.supabase.co/functions/v1/floww-widget?key=" + KEY;
const APP = "https://faijaazfx.github.io/FLOWW/";

const C = { bg1: new Color("#0B1030"), bg2: new Color("#05071A"), card: new Color("#10153A"), line: new Color("#28306A"),
  ink: new Color("#F3F5FF"), ink2: new Color("#D0D5EE"), mute: new Color("#9BA3CC"), acc: new Color("#A99BFF"), cyan: new Color("#86F2FF"),
  buy: new Color("#34D399"), sell: new Color("#FF6B78"), gold: new Color("#F2C46B"), price: new Color("#FFD60A") };
const param = String(args.widgetParameter || "").toLowerCase();
const PRIV = /priv|blur|hide|verberg/.test(param);
const fam = config.widgetFamily || "medium";

async function load() {
  const fm = FileManager.local(), cache = fm.joinPath(fm.documentsDirectory(), "floww-widget.json");
  try { const r = new Request(API); r.timeoutInterval = 12; const d = await r.loadJSON(); if (d && d.ok) { fm.writeString(cache, JSON.stringify(d)); return d; } if (d && d.error) return { error: d.error }; } catch (e) {}
  if (fm.fileExists(cache)) { const d = JSON.parse(fm.readString(cache)); d.stale = true; return d; }
  return { error: "Geen verbinding" };
}
const sym = (d) => d.ccy === "USD" ? "$" : "€";
const nf = (v, dec = 2) => Math.abs(v).toLocaleString("nl-NL", { minimumFractionDigits: dec, maximumFractionDigits: dec });
const money = (d, v, dec = 2, sign = false) => v === null || v === undefined ? "—" : PRIV ? (sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : "") + sym(d) + "•••" : (sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : (v < 0 ? "−" : "")) + sym(d) + nf(v, dec);
const pct = (v) => v === null || v === undefined ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + nf(v, 2) + "%";
const col = (v) => v > 0 ? C.buy : v < 0 ? C.sell : C.mute;
const hm = (iso) => new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

function base() {
  const w = new ListWidget(); const g = new LinearGradient(); g.colors = [C.bg1, C.bg2]; g.locations = [0, 1]; g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1);
  w.backgroundGradient = g; w.url = APP; w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000); return w;
}
function txt(stack, s, size, color, weight = "semibold", mono = false) {
  const t = stack.addText(s); t.textColor = color;
  t.font = mono ? Font.semiboldMonospacedSystemFont(size) : weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "heavy" ? Font.heavyRoundedSystemFont(size) : weight === "reg" ? Font.regularRoundedSystemFont(size) : Font.semiboldRoundedSystemFont(size);
  t.lineLimit = 1; t.minimumScaleFactor = 0.6; return t;
}
const shortAcc = (n) => String(n || "").split(/\s+/)[0].slice(0, 8);   // alleen het eerste woord, bv. "FTMO"
const shortNews = (t) => String(t || "").replace(/\s+(m\/m|y\/y|q\/q)$/i, "").replace(/^Core /, "Core ").slice(0, 14);
const todayNews = (d) => d.news && new Date(d.news.at).toDateString() === new Date().toDateString() ? d.news : null;
function header(w, d, small) {
  const h = w.addStack(); h.centerAlignContent();
  const dot = h.addStack(); dot.size = new Size(6, 6); dot.cornerRadius = 3; dot.backgroundColor = d.stale ? C.gold : C.buy; h.addSpacer(5);
  txt(h, "FLOWW", small ? 10 : 11, C.acc, "heavy"); h.addSpacer();
  const nOpen = (d.open || []).length;
  const o = h.addStack(); o.setPadding(1, 6, 1, 6); o.cornerRadius = 6; o.backgroundColor = nOpen ? new Color("#0E2B22") : C.card; txt(o, nOpen + " open", 8, nOpen ? C.buy : C.mute, "bold"); h.addSpacer(4);
  const a = h.addStack(); a.setPadding(1, 6, 1, 6); a.cornerRadius = 6; a.backgroundColor = C.card; txt(a, shortAcc(d.account), 8, C.mute, "semibold");
}
// koers: hele dollars fel wit, decimalen in SkyRunners-paars
function goldBlock(w, d, size) {
  txt(w, "XAU/USD", 9, C.mute, "semibold");
  const r = w.addStack(); r.bottomAlignContent();
  if (d.gold) { const [i, dec] = d.gold.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(",");
    txt(r, i, size, C.ink, "heavy"); txt(r, "," + dec, size, C.acc, "heavy"); } else txt(r, "—", size, C.ink, "heavy");
  r.addSpacer(6);
  if (d.gold_pct !== null && d.gold_pct !== undefined) { const p = r.addStack(); p.setPadding(0, 0, size > 25 ? 5 : 3, 0); txt(p, (d.gold_pct >= 0 ? "▲ " : "▼ ") + pct(d.gold_pct), 10, col(d.gold_pct), "bold"); }
}
// breedte van de inhoud, zodat het balkje precies tot aan "TP" loopt
function contentWidth(small) { const sw = Device.screenSize().width; return small ? Math.round(sw * 0.405) - 24 : Math.round(sw * 0.86) - 28; }
// balkje van SL naar TP met de huidige koers, zoals bij een actieve trade in de app
function tradeBar(w, d, o, width) {
  const px = d.gold, sl = o.sl, tp = o.tp, dir = o.side === "SELL" ? -1 : 1;
  const top = w.addStack(); top.centerAlignContent();
  const b = top.addStack(); b.setPadding(1, 5, 1, 5); b.cornerRadius = 5; b.backgroundColor = o.side === "SELL" ? new Color("#361620") : new Color("#0E2B22");
  txt(b, o.side || "?", 8, o.side === "SELL" ? C.sell : C.buy, "heavy"); top.addSpacer(5);
  txt(top, o.entry ? o.entry.toFixed(2) : "—", 9, C.ink2, "semibold", true); top.addSpacer(6);
  txt(top, o.pips === null ? "" : (o.pips > 0 ? "+" : "") + o.pips + " pips" + (o.pnl !== null && !PRIV ? " · " + money(d, o.pnl, 0, true) : ""), 9, col(o.pips ?? 0), "bold");
  top.addSpacer(); if (o.tp1) txt(top, "TP1 ✓", 8, C.buy, "semibold");
  w.addSpacer(4);
  let f = null; if (px && sl && tp && tp !== sl) f = Math.max(0, Math.min(1, (px - sl) * dir / ((tp - sl) * dir)));
  const e = o.entry && sl && tp ? Math.max(0, Math.min(1, (o.entry - sl) * dir / ((tp - sl) * dir))) : 0.4;
  const t = w.addStack(); t.size = new Size(width, 6); t.layoutHorizontally(); t.centerAlignContent(); t.cornerRadius = 3; t.backgroundColor = C.line;
  if (f !== null) { const fill = t.addStack(); fill.size = new Size(Math.max(3, f * width - 3), 6); fill.cornerRadius = 3; fill.backgroundColor = f >= e ? C.buy : C.sell;
    const k = t.addStack(); k.size = new Size(6, 6); k.cornerRadius = 3; k.backgroundColor = C.ink; }
  t.addSpacer();
  w.addSpacer(2);
  const lb = w.addStack(); lb.size = new Size(width, 0); txt(lb, "SL " + (sl ? sl.toFixed(2) : "—"), 7, C.sell, "semibold", true); lb.addSpacer(); txt(lb, "TP " + (tp ? tp.toFixed(2) : "—"), 7, C.buy, "semibold", true);
}
// rustige statistiekregel (vandaag, maand, FTMO-dagruimte, winrate) + voortgang naar het FTMO-doel
function statsBlock(w, d, width, withGoal) {
  const card = w.addStack(); card.layoutVertically(); card.setPadding(8, 10, 8, 10); card.cornerRadius = 10; card.backgroundColor = new Color("#10153A", 0.75); card.size = new Size(width, 0);
  const r = card.addStack();
  const cell = (k, v, c) => { const s2 = r.addStack(); s2.layoutVertically(); txt(s2, k, 7, C.mute, "semibold"); txt(s2, v, 11, c, "bold"); };
  const todayPct = 100 * d.today / d.size;
  cell("VANDAAG", PRIV ? pct(todayPct) : money(d, d.today, 0, true), col(d.today)); r.addSpacer();
  cell("MAAND", pct(d.month_pct), col(d.month_pct)); r.addSpacer();
  if (d.day_room !== null) { cell("DAGRUIMTE", PRIV ? nf(100 * d.day_room / d.size) + "%" : money(d, d.day_room, 0), d.day_room < d.size * 0.01 ? C.sell : C.ink2); r.addSpacer(); }
  cell("WINRATE", d.month_trades ? Math.round(100 * d.month_wins / d.month_trades) + "%" : "—", C.ink2);
  if (withGoal && d.target_pct) {
    card.addSpacer(8);
    const g = card.addStack(); txt(g, "FTMO-doel " + d.target_pct + "%", 7, C.mute, "semibold"); g.addSpacer(); txt(g, pct(d.total_pct), 7, col(d.total_pct), "bold");
    card.addSpacer(3);
    const bw = width - 20, fr = Math.max(0, Math.min(1, d.total_pct / d.target_pct));
    const t = card.addStack(); t.size = new Size(bw, 4); t.cornerRadius = 2; t.backgroundColor = C.line; t.layoutHorizontally();
    if (fr > 0) { const f = t.addStack(); f.size = new Size(Math.max(3, fr * bw), 4); f.cornerRadius = 2; f.backgroundColor = C.acc; } t.addSpacer();
    if (d.max_room !== null) { card.addSpacer(3); txt(card, "Nog " + (PRIV ? nf(100 * d.max_room / d.size) + "%" : money(d, d.max_room, 0)) + " boven max loss", 7, C.mute, "reg"); }
  }
}
// onderregel: equity links, nieuws van vandaag rechts (rustig), watermerk eronder
function footer(w, d, small) {
  const n0 = todayNews(d), f = w.addStack(); f.centerAlignContent();
  txt(f, "Equity ", 9, C.mute, "reg"); txt(f, money(d, d.equity, 0), 10, C.ink, "bold"); f.addSpacer();
  if (n0 && !small) txt(f, shortNews(n0.title) + " · " + hm(n0.at), 9, C.mute, "semibold");
  w.addSpacer(2); mark(w);
}
function mark(w) { const m = w.addStack(); m.addSpacer(); txt(m, "made by SkyRunners", 6, new Color("#9BA3CC", 0.3), "reg"); }

async function build() {
  const d = await load();
  if (d.error) { const w = base(); txt(w, "FLOWW", 11, C.acc, "heavy"); w.addSpacer(); txt(w, d.error, 12, C.sell, "semibold"); w.addSpacer(4); txt(w, "Open FLOWW → Instellingen → iPhone-widget", 9, C.mute, "reg"); return w; }

  if (fam === "accessoryCircular") { const w = new ListWidget(); w.addAccessoryWidgetBackground = true; const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    txt(s, "XAU", 8, Color.white(), "heavy"); txt(s, d.gold ? Math.round(d.gold).toString() : "—", 12, Color.white(), "bold"); txt(s, d.open.length + " open", 7, Color.white(), "semibold"); w.url = APP; return w; }
  if (fam === "accessoryInline") { const w = new ListWidget(); const n0 = todayNews(d); txt(w, `XAU ${d.gold ? d.gold.toFixed(2) : "—"} · ${d.open.length} open${n0 ? " · " + shortNews(n0.title) + " " + hm(n0.at) : ""}`, 12, Color.white()); w.url = APP; return w; }
  if (fam === "accessoryRectangular") { const w = new ListWidget(); w.url = APP; const n0 = todayNews(d);
    txt(w, "XAU/USD " + (d.gold ? d.gold.toFixed(2) : "—"), 13, Color.white(), "bold");
    txt(w, "Equity " + money(d, d.equity, 0) + " · " + d.open.length + " open", 10, Color.white(), "reg");
    txt(w, n0 ? shortNews(n0.title) + " " + hm(n0.at) : (d.open[0] ? `${d.open[0].side} ${(d.open[0].pips > 0 ? "+" : "") + d.open[0].pips} pips` : "Geen nieuws vandaag"), 10, Color.white(), "reg"); return w; }

  const small = fam === "small", large = fam === "large", W = contentWidth(small), w = base();
  w.setPadding(small ? 12 : 14, 14, small ? 8 : 10, 14);
  header(w, d, small); w.addSpacer(small ? 6 : 8);
  goldBlock(w, d, small ? 24 : large ? 32 : 28);
  w.addSpacer();
  const show = d.open.slice(0, large ? 4 : 1);
  if (!show.length) txt(w, "Geen open trade · wacht op een FLOWW-signaal", small ? 9 : 10, C.mute, "reg");
  show.forEach((o, i) => { if (i) w.addSpacer(large ? 12 : 8); tradeBar(w, d, o, W); });
  if (d.open.length > show.length) { w.addSpacer(3); txt(w, `+${d.open.length - show.length} meer open`, 8, C.mute, "semibold"); }
  if (large) { w.addSpacer(); statsBlock(w, d, W, true); }
  else if (!small && !show.length) { w.addSpacer(6); statsBlock(w, d, W, false); }
  w.addSpacer();
  footer(w, d, small);
  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget); else await (fam === "large" ? widget.presentLarge() : widget.presentMedium());
Script.complete();
