// FLOWW widgetvoorbeeld: bootst de bouwstenen van Scriptable na in de browser, zodat widget/core.js in de app precies hetzelfde tekent als op je beginscherm.
// Gebruik: await FlowwWidget.render(el, { type, family, param, data })
window.FlowwWidget = (() => {
  const BASE = new URL("widget/", document.baseURI).href, V = () => (typeof APP_VERSION !== "undefined" ? APP_VERSION : "1");
  class Color { constructor(h, a = 1) { this.hex = h; this.alpha = a; } get css() { const h = this.hex.replace("#", ""); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${this.alpha})`; } }
  class Size { constructor(w, h) { this.width = w; this.height = h; } } class Point { constructor(x, y) { this.x = x; this.y = y; } } class Rect { constructor(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; } }
  const FF = 'ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Nunito","Manrope",sans-serif', Font = new Proxy({}, { get: (_, k) => (z) => ({ z, w: /^heavy/.test(k) ? 800 : /^bold/.test(k) ? 700 : /^semibold/.test(k) ? 600 : /^medium/.test(k) ? 500 : 400 }) }), fcss = (f) => `${f.w} ${f.z}px ${FF}`;
  class Path { constructor() { this.p = new Path2D(); } move(q) { this.p.moveTo(q.x, q.y); } addLine(q) { this.p.lineTo(q.x, q.y); } addRect(r) { this.p.rect(r.x, r.y, r.width, r.height); } addEllipse(r) { this.p.ellipse(r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2, 0, 0, 7); } addRoundedRect(r, a) { const x = r.x, y = r.y, w = r.width, h = r.height, k = this.p; k.moveTo(x + a, y); k.arcTo(x + w, y, x + w, y + h, a); k.arcTo(x + w, y + h, x, y + h, a); k.arcTo(x, y + h, x, y, a); k.arcTo(x, y, x + w, y, a); k.closePath(); } closeSubpath() { this.p.closePath(); } }
  class DrawContext {
    constructor() { this.opaque = true; this.respectScreenScale = false; this._f = { z: 12, w: 400 }; this._al = "left"; this._tc = new Color("#000000"); }
    set size(s) { const k = this.k = 3; this._s = s; this.cv = document.createElement("canvas"); this.cv.width = Math.round(s.width * k); this.cv.height = Math.round(s.height * k); this.c = this.cv.getContext("2d"); this.c.scale(k, k); } get size() { return this._s; }
    setFillColor(x) { this.c.fillStyle = x.css; } setStrokeColor(x) { this.c.strokeStyle = x.css; } setLineWidth(v) { this.c.lineWidth = v; }
    fillRect(r) { this.c.fillRect(r.x, r.y, r.width, r.height); } fill(r) { this.fillRect(r); } strokeRect(r) { this.c.strokeRect(r.x, r.y, r.width, r.height); }
    fillEllipse(r) { const q = new Path(); q.addEllipse(r); this.c.fill(q.p); } strokeEllipse(r) { const q = new Path(); q.addEllipse(r); this.c.stroke(q.p); }
    addPath(p) { this._p = p; } fillPath() { this.c.fill(this._p.p); } strokePath() { this.c.lineJoin = "miter"; this.c.stroke(this._p.p); }
    setFont(f) { this._f = f; } setTextColor(x) { this._tc = x; } setTextAlignedLeft() { this._al = "left"; } setTextAlignedCenter() { this._al = "center"; } setTextAlignedRight() { this._al = "right"; }
    drawTextInRect(s, r) { const c = this.c; c.font = fcss(this._f); c.fillStyle = this._tc.css; c.textAlign = this._al; c.textBaseline = "alphabetic"; c.fillText(s, this._al === "center" ? r.x + r.width / 2 : this._al === "right" ? r.x + r.width : r.x, r.y + this._f.z * .97); }
    drawImageInRect(i, r) { this.c.drawImage(i.el, r.x, r.y, r.width, r.height); } getImage() { return { el: this.cv, size: this._s }; }
  }
  class LinearGradient {}
  class El { constructor(k) { this.kind = k; } }
  class Box extends El {
    constructor(v) { super("box"); this.vert = v; this.kids = []; this.pad = [0, 0, 0, 0]; this.align = "top"; }
    addText(s) { const x = new El("text"); x.s = s; x.lineLimit = 0; x.minimumScaleFactor = 1; for (const [k, a] of [["leftAlignText", "left"], ["centerAlignText", "center"], ["rightAlignText", "right"]]) x[k] = () => { x.al = a; }; this.kids.push(x); return x; }
    addImage(i) { const x = new El("img"); x.i = i; this.kids.push(x); return x; } addSpacer(n) { const x = new El("sp"); x.n = n ?? null; this.kids.push(x); return x; } addStack() { const x = new Box(false); this.kids.push(x); return x; }
    setPadding(...p) { this.pad = p; } useDefaultPadding() { this.pad = [16, 16, 16, 16]; } topAlignContent() { this.align = "top"; } centerAlignContent() { this.align = "center"; } bottomAlignContent() { this.align = "bottom"; } layoutHorizontally() { this.vert = false; } layoutVertically() { this.vert = true; }
  }
  class ListWidget extends Box { constructor() { super(true); this.root = true; } }
  // rekt een element mee in die richting? (zoals SwiftUI: een spacer zonder maat vult de ruimte)
  const flex = (b, vert) => b.kind === "sp" ? false : b.kind !== "box" ? false : (vert ? b.size?.height > 0 : b.size?.width > 0) ? false : b.kids.some(k => k.kind === "sp" ? k.n === null && b.vert === vert : flex(k, vert));
  function dom(x, par) {
    const e = document.createElement(x.url && !x.root ? "a" : "div"), s = e.style; s.boxSizing = "border-box"; if (x.url && !x.root) { e.dataset.url = x.url; s.color = "inherit"; s.textDecoration = "none"; }
    if (x.kind === "sp") { if (x.n === null) { s.flex = "1 1 0"; s.minWidth = s.minHeight = "0"; } else { s.flex = "none"; s[par.vert ? "height" : "width"] = x.n + "px"; } return e; }
    if (x.kind === "text") { const f = x.font; e.className = "fw-t"; e.textContent = x.s; s.font = fcss(f); s.lineHeight = "1.19"; s.color = x.textColor.css; s.minWidth = "0"; s.maxWidth = "100%"; s.flex = par.vert ? "none" : "0 1 auto"; if (x.al) s.textAlign = x.al; if (x.lineLimit === 1) { s.whiteSpace = "nowrap"; s.overflow = "hidden"; } else if (x.lineLimit > 1) { s.display = "-webkit-box"; s.webkitBoxOrient = "vertical"; s.webkitLineClamp = x.lineLimit; s.overflow = "hidden"; } e._min = x.minimumScaleFactor; e._z = f.z; return e; }
    if (x.kind === "img") { const z = x.imageSize || x.i.size, c = document.createElement("canvas"); c.width = Math.round(z.width * 3); c.height = Math.round(z.height * 3); c.getContext("2d").drawImage(x.i.el, 0, 0, c.width, c.height); c.style.cssText = `display:block;width:${z.width}px;height:${z.height}px`; s.flex = "none"; s.width = z.width + "px"; s.height = z.height + "px"; e.append(c); return e; }
    s.display = "flex"; s.flexDirection = x.vert ? "column" : "row"; s.padding = x.pad.map(v => v + "px").join(" ").replace(/^(\S+) (\S+) (\S+) (\S+)$/, "$1 $4 $3 $2"); s.minWidth = "0"; s.flex = "0 1 auto"; s.alignItems = x.vert ? "flex-start" : x.align === "center" ? "center" : x.align === "bottom" ? "flex-end" : "flex-start";
    const fw = flex(x, false), fh = flex(x, true); if (x.size?.width > 0) { s.width = x.size.width + "px"; s.flexShrink = "0"; if (!x.vert && !fw && !x.kids.some(k => (k.kind === "sp" && k.n === null) || flex(k, false))) s.justifyContent = "center"; } if (x.size?.height > 0) { s.height = x.size.height + "px"; s.flexShrink = "0"; if (x.vert && !x.kids.some(k => (k.kind === "sp" && k.n === null) || flex(k, true))) s.justifyContent = "center"; }
    if (par) { if (fw && !(x.size?.width > 0)) { if (par.vert) s.alignSelf = "stretch"; else s.flex = "1 1 0"; } if (fh && !(x.size?.height > 0)) { if (par.vert) s.flex = "1 1 0"; else s.alignSelf = "stretch"; } }
    if (x.backgroundColor) s.background = x.backgroundColor.css; if (x.cornerRadius) { s.borderRadius = x.cornerRadius + "px"; s.overflow = "hidden"; } if (x.kids.length === 0 && x.size) s.flex = "none";
    for (const k of x.kids) e.append(dom(k, x)); return e;
  }
  function fit(root) { for (const e of root.querySelectorAll(".fw-t")) { if (getComputedStyle(e).whiteSpace !== "nowrap") continue; let z = e._z; while (e.scrollWidth > e.clientWidth + .5 && z > e._z * e._min) { z -= .5; e.style.fontSize = z + "px"; } if (e.scrollWidth > e.clientWidth + 1) { e.style.textOverflow = "ellipsis"; e.dataset.cut = "1"; } } }
  let core = null; const imgs = new Map();
  const load = async () => { if (core) return core; const src = await fetch(BASE + "core.js?v=" + V(), { cache: "no-store" }).then(r => r.text()), m = { exports: {} }; const sc = document.createElement("script"); sc.textContent = "window.__fwCore = function (module, Color, Size, Point, Rect, Font, Path, DrawContext, LinearGradient, ListWidget) {" + src + "\n};"; document.head.append(sc); sc.remove(); window.__fwCore(m, Color, Size, Point, Rect, Font, Path, DrawContext, LinearGradient, ListWidget); return core = m.exports; };
  const img = (n) => { if (!imgs.has(n)) imgs.set(n, new Promise(res => { const i = new Image(); i.onload = () => res({ el: i, size: new Size(i.naturalWidth, i.naturalHeight) }); i.onerror = () => res(null); i.src = BASE + "img/" + n; })); return imgs.get(n); };
  async function render(el, o) {
    const c = await load(), sh = o.screenHeight || 844, [W, H] = c.dims(o.family, sh), w = await c.build({ ...o, img, screenHeight: sh, app: o.app || "" }), lock = /^accessory/.test(o.family), x = dom(w, null), k = o.scale || 1;
    x.style.width = o.family === "accessoryInline" ? "auto" : W + "px"; x.style.height = o.family === "accessoryInline" ? "auto" : H + "px"; x.style.position = "relative"; x.style.overflow = "hidden"; x.style.fontFamily = FF; x.style.textAlign = "left"; if (!lock) x.style.borderRadius = "24px"; if (lock && o.family !== "accessoryInline") x.style.justifyContent = "center"; if (o.family === "accessoryCircular") { x.style.borderRadius = "50%"; x.style.background = "rgba(255,255,255,.16)"; x.style.alignItems = "center"; }
    if (w.backgroundImage) { const b = w.backgroundImage.el; b.style.cssText = `position:absolute;inset:0;width:${W}px;height:${H}px;z-index:-1`; x.style.isolation = "isolate"; x.prepend(b); }
    const box = document.createElement("div"); box.style.cssText = `width:${lock && o.family === "accessoryInline" ? "auto" : W * k + "px"};height:${lock && o.family === "accessoryInline" ? "auto" : H * k + "px"};flex:none`; x.style.transformOrigin = "0 0"; if (k !== 1) x.style.transform = `scale(${k})`; box.append(x); el.replaceChildren(box); fit(x);
    return { w: W, h: H, over: Math.max(0, ...[...x.children].map(e => e.offsetTop + e.offsetHeight + (e.tagName === "CANVAS" ? -99 : 0))) - H + (lock ? 0 : w.pad[2]), cut: [...x.querySelectorAll("[data-cut]")].map(e => e.textContent), url: w.url, links: [...x.querySelectorAll("[data-url]")].map(e => e.dataset.url), text: x.innerText };
  }
  return { load, render, get core() { return core; } };
})();
