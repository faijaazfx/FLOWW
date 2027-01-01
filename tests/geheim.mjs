// Bewaker: deze opslag is openbaar. Deze test faalt als er iets persoonlijks of geheims in een bestand staat, of als de app bij het starten code van een andere site laadt.
// Gebruik: node tests/geheim.mjs   (zonder uitvoer van de gevonden waarde zelf)
import { execSync } from "node:child_process"; import { readFileSync } from "node:fs"; import { createHash } from "node:crypto";
const files = execSync("git ls-files -co --exclude-standard", { encoding: "utf8" }).split("\n").filter(Boolean), TXT = /\.(html|m?js|json|md|ya?ml|mq5|py|txt|css|webmanifest|ts|sql|pine|svg)$|^\.gitignore$/;
const RULES = [
  ["geheime Supabase-sleutel", /sb_secret_\w+/g], ["inlogtoken", /eyJ[\w-]{20,}\.[\w-]{10,}/g], ["GitHub-token", /gh[pousr]_\w{20,}|github_pat_\w{20,}/g], ["privésleutel", /-----BEGIN [A-Z ]*PRIVATE KEY|"d"\s*:\s*"[\w-]{40,}"/g],
  ["sleutel in een link", /[?&](?:key|apikey|token)=[\w-]{8,}/gi], ["wachtwoord of sleutel in de code", /(?:api[_-]?key|secret|token|passwd|password|wachtwoord)["']?\s*[:=]\s*["'][\w-]{12,}["']/gi], ["widgetsleutel", /\bfw_[0-9a-f]{20,}/g], ["EA-koppelcode", /\bflw_\w{12,}/gi],
  ["lange code", /\b[0-9a-f]{32,64}\b/g], ["e-mailadres", /[\w.+-]+@(?!example\.)[\w-]+\.(?!png|webp|js)[a-z]{2,}/gi], ["telefoonnummer", /\+31\s?6[\s\d]{8,}|\b06[- ]?\d{8}\b/g], ["bankrekening", /\bNL\d{2}[A-Z]{4}\d{10}\b/g],
  ["rekeningnummer van MetaTrader", /(?:login|log in|account(?:nummer)?|MT5|rekening)[^\n]{0,60}?\b\d{6,10}\b/gi], ["gebruikers-id", /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g],
];
const OK = [/^sb_publishable_/, /noreply@/];   // de openbare app-sleutel mag hier staan: daarmee alleen kom je nergens bij
const LIB = { "lib/supabase-2.110.1.js": "cP+QrKcaFzs7aIG1IzHGLKC5cjjlA05fYF2E7C0hqeDvsLKzwgYAS1cYhsDQB+L1" };   // ongewijzigde bestanden van anderen: controlegetal uit de officiële bron
const bad = []; let n = 0;
for (const f of files) { if (!TXT.test(f) || f === "tests/geheim.mjs") continue; const b = readFileSync(f);
  if (f in LIB) { if (createHash("sha384").update(b).digest("base64") !== LIB[f]) bad.push(`${f}: is gewijzigd ten opzichte van de officiële versie`); continue; }
  n++; const t = b.toString("utf8"); for (const [naam, re] of RULES) for (const m of t.matchAll(re)) if (!OK.some((o) => o.test(m[0]))) bad.push(`${f}, regel ${t.slice(0, m.index).split("\n").length}: ${naam}`); }
const html = readFileSync("index.html", "utf8"); for (const m of html.matchAll(/<script[^>]+src="(https?:)?\/\/[^"]+"/g)) bad.push("index.html: laadt bij het starten code van een andere site");
for (const m of html.matchAll(/\.src = "(https:\/\/cdn\.[^"]+)";(.{0,40})/g)) if (!/\.integrity = "sha384-/.test(m[2])) bad.push("index.html: hulpprogramma zonder controlecode: " + m[1]);
if (bad.length) { console.log([...new Set(bad)].join("\n") + `\n\n${bad.length} keer iets wat niet openbaar mag staan`); process.exit(1); }
console.log(`Niets persoonlijks of geheims in ${n} openbare bestanden`);
