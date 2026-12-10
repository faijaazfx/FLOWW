// FLOWW by SkyRunners · iPhone-widget voor Scriptable (gratis app in de App Store)
// Formaten: klein, middel, groot en vergrendelscherm (rond, rechthoek, regel).
// Privé-modus: zet bij "Parameter" van de widget het woord  prive  → bedragen worden verborgen (•••), percentages blijven zichtbaar.
// Tik op de widget om FLOWW te openen.
const KEY = "__FLOWW_WIDGET_KEY__";
const API = "https://jeckhbbhylzbxslcnwnp.supabase.co/functions/v1/floww-widget?key=" + KEY;
const APP = "https://faijaazfx.github.io/FLOWW/";

const C = { bg1: new Color("#0B1030"), bg2: new Color("#05071A"), card: new Color("#10153A"), line: new Color("#28306A"),
  ink: new Color("#F3F5FF"), ink2: new Color("#D0D5EE"), mute: new Color("#9BA3CC"), acc: new Color("#A99BFF"), cyan: new Color("#86F2FF"),
  buy: new Color("#34D399"), sell: new Color("#FF6B78"), gold: new Color("#F2C46B") };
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
function header(w, d, small) {
  const h = w.addStack(); h.centerAlignContent();
  const dot = h.addStack(); dot.size = new Size(7, 7); dot.cornerRadius = 4; dot.backgroundColor = d.stale ? C.gold : C.buy; h.addSpacer(5);
  txt(h, "FLOWW", small ? 11 : 12, C.acc, "heavy"); h.addSpacer(); if (!small) txt(h, d.account || "", 10, C.mute, "reg");
}
function bar(w, frac, color, width) {
  const s = w.addStack(); s.size = new Size(width, 5); s.cornerRadius = 3; s.backgroundColor = C.line; s.layoutHorizontally();
  const f = s.addStack(); f.size = new Size(Math.max(2, Math.min(1, Math.max(0, frac)) * width), 5); f.cornerRadius = 3; f.backgroundColor = color; s.addSpacer();
}
function kv(stack, k, v, vc, size = 13) { const s = stack.addStack(); s.layoutVertically(); txt(s, k, 9, C.mute, "reg"); txt(s, v, size, vc, "bold"); return s; }
function tradeLine(w, d, o, size = 11) {
  const s = w.addStack(); s.centerAlignContent(); s.setPadding(5, 8, 5, 8); s.cornerRadius = 9; s.backgroundColor = C.card;
  const b = s.addStack(); b.setPadding(1, 5, 1, 5); b.cornerRadius = 5; b.backgroundColor = o.side === "SELL" ? new Color("#361620") : new Color("#0E2B22");
  txt(b, o.side || "?", size - 2, o.side === "SELL" ? C.sell : C.buy, "heavy"); s.addSpacer(6);
  txt(s, (o.entry ? o.entry.toFixed(2) : "—") + (o.tp1 ? " · TP1 ✓" : ""), size, C.ink2, "semibold", true); s.addSpacer();
  txt(s, o.pnl === null || PRIV ? (o.pips === null ? "—" : (o.pips > 0 ? "+" : "") + o.pips + " pips") : money(d, o.pnl, 2, true), size, col(o.pnl ?? o.pips ?? 0), "bold");
}

async function build() {
  const d = await load();
  if (d.error) { const w = base(); header(w, { account: "" }, true); w.addSpacer(); txt(w, d.error, 12, C.sell, "semibold"); w.addSpacer(4); txt(w, "Open FLOWW → Instellingen → Widget", 9, C.mute, "reg"); return w; }

  if (fam === "accessoryCircular") { const w = new ListWidget(); w.addAccessoryWidgetBackground = true; const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    txt(s, "FLOWW", 8, Color.white(), "heavy"); txt(s, pct(d.month_pct), 11, Color.white(), "bold"); w.url = APP; return w; }
  if (fam === "accessoryInline") { const w = new ListWidget(); txt(w, `FLOWW ${PRIV ? pct(d.total_pct) : money(d, d.equity, 0)} · vandaag ${PRIV ? pct(100 * d.today / d.size) : money(d, d.today, 0, true)}`, 12, Color.white()); w.url = APP; return w; }
  if (fam === "accessoryRectangular") { const w = new ListWidget(); w.url = APP; txt(w, "FLOWW · " + (d.account || ""), 10, Color.white(), "heavy");
    txt(w, PRIV ? "Equity " + sym(d) + "•••" : "Equity " + money(d, d.equity, 0), 13, Color.white(), "bold");
    txt(w, `Vandaag ${PRIV ? pct(100 * d.today / d.size) : money(d, d.today, 0, true)} · ${d.open.length} open`, 10, Color.white(), "reg"); return w; }

  const w = base(), small = fam === "small"; w.setPadding(small ? 12 : 14, 14, small ? 12 : 14, 14);
  header(w, d, small); w.addSpacer(small ? 6 : 8);
  txt(w, "EQUITY", 9, C.mute, "semibold");
  txt(w, money(d, d.equity, small ? 0 : 2), small ? 24 : 28, C.ink, "heavy");
  const r1 = w.addStack(); r1.centerAlignContent();
  txt(r1, (d.open_pnl >= 0 ? "▲ " : "▼ ") + (PRIV ? pct(100 * d.open_pnl / d.size) : money(d, d.open_pnl, 2, true)), 11, col(d.open_pnl), "bold"); r1.addSpacer(6);
  txt(r1, d.open.length ? `${d.open.length} open` : "geen open trade", 10, C.mute, "reg");

  if (small) { w.addSpacer();
    const r = w.addStack(); kv(r, "VANDAAG", PRIV ? pct(100 * d.today / d.size) : money(d, d.today, 0, true), col(d.today), 12); r.addSpacer(); kv(r, "MAAND", pct(d.month_pct), col(d.month_pct), 12);
    return w; }

  w.addSpacer(10);
  const r2 = w.addStack();
  kv(r2, "BALANS", money(d, d.balance, 0), C.ink2); r2.addSpacer();
  kv(r2, "VANDAAG", PRIV ? pct(100 * d.today / d.size) : money(d, d.today, 0, true), col(d.today)); r2.addSpacer();
  kv(r2, "MAAND", pct(d.month_pct), col(d.month_pct)); r2.addSpacer();
  if (d.day_room !== null) kv(r2, "DAGRUIMTE", PRIV ? sym(d) + "•••" : money(d, d.day_room, 0), d.day_room < d.size * 0.01 ? C.sell : C.gold);
  else kv(r2, "WIN", d.month_trades ? `${d.month_wins}/${d.month_trades}` : "—", C.ink2);

  if (fam === "large") {
    w.addSpacer(12);
    if (d.target_pct) { const t = w.addStack(); txt(t, `Doel ${d.target_pct}%`, 9, C.mute, "reg"); t.addSpacer(); txt(t, pct(d.total_pct), 9, col(d.total_pct), "bold"); w.addSpacer(4); bar(w, d.total_pct / d.target_pct, C.acc, 300); w.addSpacer(10); }
    txt(w, "OPEN TRADES", 9, C.mute, "semibold"); w.addSpacer(4);
    if (!d.open.length) txt(w, "Geen open trades · wacht op een FLOWW-signaal", 11, C.mute, "reg");
    for (const o of d.open.slice(0, 3)) { tradeLine(w, d, o); w.addSpacer(4); }
    w.addSpacer();
    const f = w.addStack(); f.centerAlignContent();
    if (d.gold) { txt(f, "XAU/USD " + d.gold.toFixed(2), 10, C.gold, "bold", true); if (d.gold_pct !== null) { f.addSpacer(4); txt(f, pct(d.gold_pct), 10, col(d.gold_pct), "semibold"); } }
    f.addSpacer(); if (d.news) txt(f, "📰 " + hm(d.news.at) + " " + d.news.title, 9, C.mute, "reg");
  } else {
    w.addSpacer();
    const f = w.addStack(); f.centerAlignContent();
    if (d.open[0]) { const o = d.open[0]; txt(f, `${o.side} ${o.entry ? o.entry.toFixed(2) : ""}`, 10, o.side === "SELL" ? C.sell : C.buy, "bold", true); f.addSpacer(4); txt(f, o.pips === null ? "" : (o.pips > 0 ? "+" : "") + o.pips + " pips", 10, col(o.pips ?? 0), "semibold"); }
    else if (d.gold) txt(f, "XAU/USD " + d.gold.toFixed(2), 10, C.gold, "bold", true);
    f.addSpacer(); txt(f, (d.stale ? "offline · " : "") + hm(d.at), 9, C.mute, "reg");
  }
  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget); else await (fam === "large" ? widget.presentLarge() : widget.presentMedium());
Script.complete();
