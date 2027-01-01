// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: chart-line;
// FLOWW by SkyRunners · iPhone-widgets voor Scriptable (gratis app in de App Store)
// Plak dit script één keer, noem het FLOWW en tik op ▶. Het zet dan zelf alle FLOWW-widgets klaar.
// Nieuwe versies haalt het daarna vanzelf op. Je sleutel hieronder kan alleen lezen; deel dit script niet.
const KEY = "__FLOWW_WIDGET_KEY__";
const TYPE = "menu";
const APP = "https://faijaazfx.github.io/FLOWW/", WEB = APP + "widget/";
const API = "https://jeckhbbhylzbxslcnwnp.supabase.co/functions/v1/floww-widget?key=" + KEY;
const fm = FileManager.local(), DIR = fm.joinPath(fm.documentsDirectory(), "floww-data");
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
const file = (n) => fm.joinPath(DIR, n), age = (n) => fm.fileExists(file(n)) ? (Date.now() - fm.modificationDate(file(n)).getTime()) / 36e5 : 1e9;

// tekencode: hooguit elk uur vernieuwen; zonder verbinding de bewaarde versie gebruiken
async function core(fresh) {
  const n = "core.txt"; let src = null;
  if (fresh || age(n) > 1) { try { const r = new Request(WEB + "core.js?t=" + Date.now()); r.timeoutInterval = 12; const s = await r.loadString(); if (s.startsWith("// FLOWW-WIDGET-CORE") && s.includes("// FLOWW-WIDGET-END")) { src = s; fm.writeString(file(n), s); } } catch (e) {} }
  if (!src) { if (!fm.fileExists(file(n))) throw new Error("Geen verbinding"); src = fm.readString(file(n)); }
  const m = { exports: {} };
  new Function("module", "Color", "Size", "Point", "Rect", "Font", "Path", "DrawContext", "LinearGradient", "ListWidget", src)(m, Color, Size, Point, Rect, Font, Path, DrawContext, LinearGradient, ListWidget);
  return m.exports;
}
async function img(n) {
  const p = file(n); if (fm.fileExists(p) && age(n) < 24 * 14) return fm.readImage(p);
  try { const r = new Request(WEB + "img/" + n); r.timeoutInterval = 10; const d = await r.load(); if (r.response.statusCode === 200) { fm.write(p, d); return Image.fromData(d); } } catch (e) {}
  return fm.fileExists(p) ? fm.readImage(p) : null;
}
async function data(range) {
  const n = `data-${range || "std"}.json`;
  try { const r = new Request(API + "&l=2&w=" + TYPE + (range ? "&r=" + range : "")); r.timeoutInterval = 14; const d = await r.loadJSON(); if (d && d.ok) { fm.writeString(file(n), JSON.stringify(d)); return { d, stale: false }; } if (d && d.error) return { error: d.error }; } catch (e) {}
  if (fm.fileExists(file(n))) return { d: JSON.parse(fm.readString(file(n))), stale: true };
  return { error: "Geen verbinding" };
}
const RANGE = (p) => (String(p || "").toLowerCase().match(/(^|\s)(4u|4h|24u|24h|1w|1m)(\s|$)/) || [])[2];
async function make(type, family, param, fresh) {
  try {
    const C = await core(fresh), q = C.parse ? C.parse(param, [], { type, script: TYPE }).set.range : RANGE(param), r = await data(q ? q.replace("h", "u") : null); if (r.error) return note(r.error);
    return await C.build({ type, script: TYPE, family, param, data: r.d, stale: r.stale, img, screenHeight: Math.max(Device.screenSize().width, Device.screenSize().height), app: APP });
  } catch (e) { return note(String(e.message || e)); }
}
function note(s) { const w = new ListWidget(); w.backgroundColor = new Color("#05071A"); const a = w.addText("FLOWW"); a.font = Font.heavyRoundedSystemFont(13); a.textColor = new Color("#A99BFF"); w.addSpacer(6); const b = w.addText(s); b.font = Font.semiboldRoundedSystemFont(12); b.textColor = new Color("#F3F5FF"); b.minimumScaleFactor = .7; w.refreshAfterDate = new Date(Date.now() + 5 * 6e4); w.url = APP + "#/widgets"; return w; }

// zet voor elke widget een eigen script klaar, zodat je hem bij "Script" gewoon uit de lijst kiest
async function install(C, en) {
  const me = module.filename, F = /Mobile Documents|iCloud/i.test(me) ? FileManager.iCloud() : FileManager.local(), dir = me.slice(0, me.lastIndexOf("/")), src = F.readString(me); let k = 0;
  for (const t of C.TYPES) { const p = F.joinPath(dir, `FLOWW ${en ? t.en : t.nl}.js`), s = src.replace(/const TYPE = "[a-z]+";/, `const TYPE = "${t.k}";`); if (!F.fileExists(p) || F.readString(p) !== s) { F.writeString(p, s); k++; } }
  return k;
}
async function menu() {
  let C; try { C = await core(true); } catch (e) { const a = new Alert(); a.title = "FLOWW"; a.message = "Geen verbinding. Probeer het zo nog een keer.\nNo connection. Please try again."; a.addCancelAction("OK"); await a.present(); return; }
  const r = await data(null), en = !!(r.d && r.d.lang === "en"), L = (a, b) => en ? b : a;
  if (r.error) { const a = new Alert(); a.title = "FLOWW"; a.message = r.error; a.addCancelAction("OK"); await a.present(); return; }
  let msg; try { await install(C, en); msg = L(`${C.TYPES.length} widgets staan klaar. Zet ze op je beginscherm: houd het ingedrukt, kies Scriptable en kies bij Script bijvoorbeeld "FLOWW Goud".`, `${C.TYPES.length} widgets are ready. Add them to your Home Screen: press and hold it, choose Scriptable and pick for example "FLOWW Gold" at Script.`); } catch (e) { msg = L("De losse scripts konden niet worden klaargezet: ", "The separate scripts could not be created: ") + (e.message || e) + L(". Je kunt wel dit script gebruiken, met de naam van een widget bij Parameter.", ". You can still use this script, with a widget name at Parameter."); }
  for (;;) {
    const a = new Alert(); a.title = "FLOWW widgets"; a.message = msg + "\n\n" + L("Tik op een widget voor een voorbeeld.", "Tap a widget for a preview."); C.TYPES.forEach(t => a.addAction(en ? t.en : t.nl)); a.addCancelAction(L("Klaar", "Done"));
    const i = await a.presentSheet(); if (i < 0) return; await sizes(C.TYPES[i].k, en);
  }
}
async function sizes(type, en) { const a = new Alert(); a.title = en ? "Which size?" : "Welk formaat?"; (en ? ["Small", "Medium", "Large"] : ["Klein", "Middel", "Groot"]).forEach(s => a.addAction(s)); a.addCancelAction(en ? "Back" : "Terug"); const i = await a.presentSheet(); if (i < 0) return; const w = await make(type, ["small", "medium", "large"][i], "", false); await (i === 0 ? w.presentSmall() : i === 1 ? w.presentMedium() : w.presentLarge()); }

const PARAM = String(args.widgetParameter || "");
if (config.runsInWidget || config.runsInAccessoryWidget) {
  // het algemene script mag ook: zet dan de naam van de widget bij Parameter (standaard Account)
  const names = { account: "account", goud: "goud", gold: "goud", trade: "trade", signalen: "signalen", signals: "signalen", scanners: "scanners", test: "scanners", regels: "regels", rules: "regels", maand: "maand", month: "maand", vandaag: "vandaag", today: "vandaag", journaal: "journaal", journal: "journaal" };
  let type = TYPE; if (type === "menu") type = PARAM.toLowerCase().split(/[\s,]+/).map(x => names[x]).find(Boolean) || "account";
  Script.setWidget(await make(type, config.widgetFamily || "medium", PARAM, false));
} else if (TYPE === "menu") await menu();
else await sizes(TYPE, false);
Script.complete();
