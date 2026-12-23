#!/usr/bin/env node
/* Video su misura per un prospect.
 *
 *   node tools/prospect-video.mjs video-prospect/da-piero/brief.json
 *   node tools/prospect-video.mjs brief.json --solo-anteprima     (solo i fermo immagine)
 *   node tools/prospect-video.mjs brief.json --riusa-schermate    (non rifotografa il sito)
 *   node tools/prospect-video.mjs brief.json --audio voce.mp3     (aggiunge una voce registrata)
 *
 * Legge un brief (vedi prompts/prospect-video.md), fotografa il sito del
 * prospect da computer e da telefono, compone le scene e scrive, accanto al
 * brief: video.mp4, copertina.png e anteprima/scena-N.png.
 *
 * Il video non parte da solo verso nessuno: e' un file. Una persona lo guarda,
 * corregge il brief se serve, lo rigenera e lo carica dove vuole.
 *
 * Servono Playwright (con Chromium) e ffmpeg. Nessun'altra dipendenza.
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1920, H = 1080, FPS = 30;
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const briefPath = args.find((a) => !a.startsWith("--") && a !== args[args.indexOf("--audio") + 1 || -1]);
const audio = flag("--audio") ? args[args.indexOf("--audio") + 1] : "";

function die(msg) { console.error("Errore: " + msg); process.exit(1); }
if (!briefPath) die("indica il file del brief. Esempio: node tools/prospect-video.mjs video-prospect/nome/brief.json");
if (!fs.existsSync(briefPath)) die("non trovo " + briefPath);
if (audio && !fs.existsSync(audio)) die("non trovo il file audio " + audio);

let brief;
try { brief = JSON.parse(fs.readFileSync(briefPath, "utf8")); } catch (e) { die("il brief non è un JSON valido: " + e.message); }
const dir = path.dirname(path.resolve(briefPath));

/* ------------------------------------------------------------ controlli -- */
const str = (v) => (v == null ? "" : String(v).trim());
const B = {
  company: str(brief.company), website: str(brief.website), contact_name: str(brief.contact_name),
  intro: str(brief.intro), offer: str(brief.offer), sender: str(brief.sender) || "Varco", phone: str(brief.phone) || "388 864 8509",
  findings: (Array.isArray(brief.findings) ? brief.findings : []).map((f) => ({ title: str(f.title), detail: str(f.detail), view: f.view === "desktop" ? "desktop" : "mobile", path: str(f.path) })).filter((f) => f.title),
  plan: (Array.isArray(brief.plan) ? brief.plan : []).map(str).filter(Boolean),
};
if (!B.company) die('nel brief manca "company".');
if (!B.findings.length) die('nel brief serve almeno un elemento in "findings": è ciò che rende il video loro e non di chiunque.');
const warn = [];
if (B.findings.length > 3) { warn.push("findings: ne uso 3 su " + B.findings.length + "."); B.findings.length = 3; }
if (B.plan.length > 3) { warn.push("plan: ne uso 3 su " + B.plan.length + "."); B.plan.length = 3; }
B.findings.forEach((f, i) => { if (f.title.length > 70) warn.push("findings[" + i + "].title è lungo (" + f.title.length + " caratteri): oltre 70 va su troppe righe."); if (f.detail.length > 200) warn.push("findings[" + i + "].detail è lungo (" + f.detail.length + " caratteri): oltre 200 non si legge in tempo."); });
B.plan.forEach((p, i) => { if (p.length > 90) warn.push("plan[" + i + "] è lungo (" + p.length + " caratteri)."); });
if (B.offer.length > 220) warn.push("offer è lungo (" + B.offer.length + " caratteri).");
if (/\d+\s?%|garant/i.test(B.offer + " " + B.plan.join(" "))) warn.push("nel piano o nell'offerta c'è una percentuale o una garanzia: non promettere risultati in cifre.");

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const site = B.website ? (/^https?:\/\//i.test(B.website) ? B.website : "https://" + B.website) : "";
const host = site ? new URL(site).host.replace(/^www\./, "") : "";

/* ----------------------------------------------------------- schermate -- */
const VIEWS = { desktop: { w: 1440, h: 900, max: 2700, dsf: 1 }, mobile: { w: 390, h: 844, max: 2400, dsf: 2 } };
async function shoot(browser, url, view, file) {
  const v = VIEWS[view];
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.dsf, isMobile: view === "mobile", hasTouch: view === "mobile", locale: "it-IT",
    userAgent: view === "mobile" ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" : undefined });
  const page = await ctx.newPage();
  try {
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await page.waitForTimeout(1500);
    // Il banner dei cookie coprirebbe proprio quello che vogliamo mostrare.
    for (const re of [/^\s*(rifiuta|rifiuto|nega|reject|decline|solo necessari)/i, /^\s*(accetta|accetto|accept|ok|ho capito|consenti)/i]) {
      const b = page.getByRole("button", { name: re }).first();
      if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(600); break; }
    }
    const full = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0));
    const h = Math.max(v.h, Math.min(full, v.max));
    await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width: v.w, height: h }, type: "jpeg", quality: 88 });
    return { file, w: v.w, h };
  } finally { await ctx.close(); }
}

/* -------------------------------------------------------------- scene -- */
function buildHtml(shots) {
  const u = (p) => pathToFileURL(p).href;
  const font = (f) => u(path.join(ROOT, "assets/fonts", f));
  const scenes = [];
  let t = 0;
  const add = (ms, cls, html) => { scenes.push({ s: t, d: ms, cls, html }); t += ms; };
  const read = (text, base) => Math.round(Math.min(11000, Math.max(base, 2200 + text.length * 62)));
  const up = (at, html, tag = "div", cls = "") => `<${tag} class="up ${cls}" style="--at:${at}ms">${html}</${tag}>`;
  // Riquadro con la schermata che scorre piano. boxW/boxH sono i pixel a video.
  const media = (shot, kind, boxW, boxH, dur) => {
    if (!shot) return `<div class="frame ${kind} none" style="width:${boxW}px;height:${boxH}px"><span>${esc(host || B.company)}</span></div>`;
    const scale = boxW / shot.w, dy = Math.max(0, Math.round(shot.h * scale - boxH));
    const run = Math.min(dy, Math.round(dur / 1000 * 90)); // mai piu' veloce di 90px al secondo
    return `<div class="frame ${kind}" style="width:${boxW}px;height:${boxH}px">${kind === "desktop" ? `<i class="bar"><b></b><b></b><b></b><em>${esc(host)}</em></i>` : ""}<div class="view"><img src="${u(shot.file)}" style="width:${boxW}px;--dy:-${run}px" alt=""></div></div>`;
  };

  add(4200, "intro", up(300, "Un video per", "p", "eyebrow") + up(600, esc(B.company), "h1") + up(1300, esc(B.intro || (B.contact_name ? "Ciao " + B.contact_name.split(" ")[0] + ", un minuto su cosa abbiamo visto." : "Cosa abbiamo visto, e cosa faremmo.")), "p", "lead"));
  if (shots.home) { const d = 6200; add(d, "site", up(200, "Abbiamo guardato " + esc(host), "p", "eyebrow") + `<div class="up" style="--at:500ms">${media(shots.home, "desktop", 1320, 742, d)}</div>`); }
  B.findings.forEach((f, i) => {
    const d = read(f.title + f.detail, 6000), shot = shots["f" + i];
    const kind = shot ? f.view : "mobile";
    add(d, "finding " + kind, `<div class="up m" style="--at:200ms">${kind === "mobile" ? media(shot, "mobile", 400, 820, d) : media(shot, "desktop", 980, 620, d)}</div><div class="txt">` + up(500, String(i + 1).padStart(2, "0") + " / " + String(B.findings.length).padStart(2, "0"), "p", "num") + up(750, esc(f.title), "h2") + (f.detail ? up(1300, esc(f.detail), "p", "body") : "") + "</div>");
  });
  if (B.plan.length) add(read(B.plan.join(" "), 6500), "plan", up(200, "Cosa faremmo", "p", "eyebrow") + "<ol>" + B.plan.map((p, i) => up(700 + i * 1100, `<b>${i + 1}</b><span>${esc(p)}</span>`, "li")).join("") + "</ol>");
  if (B.offer) add(read(B.offer, 6000), "offer", up(200, "La proposta", "p", "eyebrow") + up(600, esc(B.offer), "p", "big"));
  add(5200, "outro", `<img class="up logo" style="--at:200ms" src="${u(path.join(ROOT, "assets/logo/logo.svg"))}" alt="Varco">` + up(700, "Parliamone", "h2") + up(1200, esc(B.sender) + " · " + esc(B.phone), "p", "phone") + up(1700, "varcosystem.com", "p", "eyebrow"));

  const total = t;
  const body = scenes.map((sc, i) => `<section class="scene ${sc.cls}${i === scenes.length - 1 ? " last" : ""}" style="--s:${sc.s}ms;--d:${sc.d}ms">${sc.html}</section>`).join("\n");
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${font("inter-normal-latin.woff2")}) format("woff2");font-weight:100 900}
@font-face{font-family:Inter;src:url(${font("inter-normal-latin-ext.woff2")}) format("woff2");font-weight:100 900;unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20C0}
@font-face{font-family:"JetBrains Mono";src:url(${font("jetbrains-mono-normal-latin.woff2")}) format("woff2");font-weight:100 800}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#fff;color:#111418;font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.scene{position:absolute;inset:0;padding:120px 150px;display:flex;flex-direction:column;justify-content:center;opacity:0;animation:in 500ms ease var(--s) both,out 400ms ease calc(var(--s) + var(--d) - 400ms) forwards}
.scene.last{animation:in 500ms ease var(--s) both}
@keyframes in{from{opacity:0}to{opacity:1}}@keyframes out{from{opacity:1}to{opacity:0}}
.up{opacity:0;animation:up 750ms cubic-bezier(.2,.7,.2,1) calc(var(--s) + var(--at,0ms)) both}
@keyframes up{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.eyebrow,.num{font-family:"JetBrains Mono",monospace;font-size:26px;letter-spacing:.14em;text-transform:uppercase;color:#01497C}
h1{font-size:132px;line-height:1.02;font-weight:650;letter-spacing:-.035em;margin:26px 0 34px;max-width:1500px;text-wrap:balance}
h2{font-size:68px;line-height:1.1;font-weight:640;letter-spacing:-.028em;text-wrap:balance}
.lead{font-size:44px;line-height:1.3;color:#5A5A5A;max-width:1200px}
.body{font-size:38px;line-height:1.38;color:#3d4248;margin-top:30px;text-wrap:pretty}
.big{font-size:60px;line-height:1.22;font-weight:560;letter-spacing:-.02em;margin-top:34px;max-width:1500px;text-wrap:balance}
.frame{position:relative;border:2px solid #111418;border-radius:18px;overflow:hidden;background:#f4f6f8;display:flex;flex-direction:column}
.frame.mobile{border-radius:46px;border-width:3px}
.frame .bar{height:44px;flex:none;border-bottom:2px solid #111418;display:flex;align-items:center;gap:9px;padding:0 18px;background:#fff;font-style:normal}
.frame .bar b{width:12px;height:12px;border-radius:50%;border:2px solid #8A8A8A}.frame .bar em{margin-left:18px;font:normal 20px "JetBrains Mono",monospace;color:#5A5A5A}
.frame .view{flex:1;overflow:hidden}.frame img{display:block;height:auto;animation:scroll calc(var(--d) - 2200ms) ease-in-out calc(var(--s) + 1300ms) both}
@keyframes scroll{to{transform:translateY(var(--dy))}}
.frame.none{align-items:center;justify-content:center;font:26px "JetBrains Mono",monospace;color:#8A8A8A}
.site{align-items:center;justify-content:flex-start;padding-top:86px;gap:34px}
.finding{flex-direction:row;align-items:center;gap:110px}.finding .m{flex:none}.finding .txt{flex:1;min-width:0}.finding h2{margin-top:22px}
.finding.desktop{gap:80px;padding:120px 110px}
.plan ol{list-style:none;margin-top:46px;display:grid;gap:34px}.plan li{display:flex;align-items:flex-start;gap:34px;font-size:50px;line-height:1.22;font-weight:520;letter-spacing:-.015em}
.plan li b{flex:none;width:76px;height:76px;border-radius:50%;background:#01497C;color:#fff;display:grid;place-items:center;font:600 32px "JetBrains Mono",monospace}.plan li span{padding-top:7px}
.outro{align-items:center;text-align:center;gap:26px}.outro .logo{width:330px;height:auto;margin-bottom:28px}.outro h2{font-size:110px}.phone{font-size:58px;font-weight:600;color:#01497C}
.prog{position:absolute;left:0;bottom:0;height:8px;width:100%;background:#01497C;transform-origin:0 50%;animation:prog ${total}ms linear both}@keyframes prog{from{transform:scaleX(0)}to{transform:scaleX(1)}}
</style></head><body>${body}<i class="prog"></i></body></html>`;
  return { html, total, scenes };
}

/* --------------------------------------------------------------- main -- */
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { die("serve Playwright (npm install -g playwright, poi npx playwright install chromium)."); }
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
const shotDir = path.join(dir, "schermate");
fs.mkdirSync(shotDir, { recursive: true });
const shots = {};
if (site) {
  const want = [["home", "desktop", site]].concat(B.findings.map((f, i) => ["f" + i, f.view, f.path ? new URL(f.path, site).href : site]));
  const cache = {};
  for (const [key, view, url] of want) {
    const ck = view + " " + url, file = path.join(shotDir, key + ".jpg");
    if (cache[ck]) { shots[key] = cache[ck]; continue; }
    try {
      if (flag("--riusa-schermate") && fs.existsSync(file)) {
        const pg = await browser.newPage(); await pg.goto(pathToFileURL(file).href);
        const s = await pg.evaluate(() => ({ w: document.images[0].naturalWidth, h: document.images[0].naturalHeight })); await pg.close();
        const dsf = VIEWS[view].dsf; shots[key] = { file, w: s.w / dsf, h: s.h / dsf };
      } else { process.stdout.write("Schermata " + view + " di " + url + " … "); shots[key] = await shoot(browser, url, view, file); console.log("fatta"); }
      cache[ck] = shots[key];
    } catch (e) { console.log("non riuscita"); warn.push("schermata " + view + " di " + url + " non riuscita (" + e.message.split("\n")[0].slice(0, 90) + "): la scena esce senza immagine. Puoi mettere a mano un file in schermate/" + key + ".jpg e rilanciare con --riusa-schermate."); }
  }
} else warn.push('nel brief manca "website": il video esce senza schermate.');

const { html, total, scenes } = buildHtml(shots);
const htmlFile = path.join(dir, "scene.html");
fs.writeFileSync(htmlFile, html);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(htmlFile).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForLoadState("networkidle");
await page.evaluate(() => { window.__a = document.getAnimations(); window.__a.forEach((a) => a.pause()); window.seek = (t) => { window.__a.forEach((a) => { a.currentTime = t; }); }; });
const seek = (t) => page.evaluate((x) => window.seek(x), t);

const prevDir = path.join(dir, "anteprima");
fs.rmSync(prevDir, { recursive: true, force: true }); fs.mkdirSync(prevDir);
for (let i = 0; i < scenes.length; i++) { await seek(scenes[i].s + Math.min(scenes[i].d - 500, 4200)); await page.screenshot({ path: path.join(prevDir, "scena-" + (i + 1) + ".png") }); }
const cover = scenes.findIndex((s) => s.cls.startsWith("finding"));
fs.copyFileSync(path.join(prevDir, "scena-" + (cover + 1) + ".png"), path.join(dir, "copertina.png"));
console.log(scenes.length + " scene, " + (total / 1000).toFixed(1) + " secondi. Fermo immagine in " + path.relative(process.cwd(), prevDir) + "/");

if (!flag("--solo-anteprima")) {
  const out = path.join(dir, "video.mp4"), frames = Math.ceil(total / 1000 * FPS);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-"].concat(audio ? ["-i", audio, "-c:a", "aac", "-b:a", "160k", "-shortest"] : [], ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]), { stdio: ["pipe", "inherit", "inherit"] });
  ff.on("error", () => die("serve ffmpeg installato per scrivere il video."));
  for (let f = 0; f < frames; f++) {
    await seek(f * 1000 / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await once(ff.stdin, "drain");
    if (f % 150 === 0) process.stdout.write("\rVideo: " + Math.round(100 * f / frames) + "% ");
  }
  ff.stdin.end();
  const [code] = await once(ff, "close");
  if (code !== 0) die("ffmpeg si è fermato con un errore.");
  console.log("\rVideo: " + path.relative(process.cwd(), out) + " (" + (fs.statSync(out).size / 1048576).toFixed(1) + " MB)");
}
await browser.close();
if (warn.length) console.log("\nDa controllare:\n- " + warn.join("\n- "));
