// FLOWW service worker: alleen pushmeldingen (geen caching, zodat updates altijd direct zichtbaar zijn).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Een nieuw signaal (tekst begint met "Entry " of "Order ") opent het snelscherm met Getraded / Niet getraded.
const isSignal = (d) => /#\/trade\//.test(d.url || "") && /^(Entry |Order )/.test(d.body || "");
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "FLOWW", body: e.data ? e.data.text() : "" }; }
  const sig = isSignal(d), url = sig ? String(d.url).replace("#/trade/", "#/snel/") : (d.url || "./");
  const opt = { body: d.body || "", icon: "icon-192-v4.png", badge: "icon-192-v4.png", tag: d.tag || undefined, renotify: !!d.tag, data: { url } };
  // knoppen in de melding (Android en desktop; iOS toont ze niet en opent dan het snelscherm)
  if (sig) opt.actions = [{ action: "take", title: "Getraded" }, { action: "skip", title: "Niet getraded" }];
  e.waitUntil(self.registration.showNotification(d.title || "FLOWW", opt));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  let u = (e.notification.data && e.notification.data.url) || "./";
  if ((e.action === "take" || e.action === "skip") && /#\/snel\//.test(u)) u = u + "/" + e.action;
  const url = new URL(u, self.registration.scope).href;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) { try { await c.navigate(url); return c.focus(); } catch { /* volgende */ } }
    return self.clients.openWindow(url);
  })());
});
