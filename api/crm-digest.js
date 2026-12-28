/* Varco CRM — riepilogo del mattino su Telegram.
 *
 * Lo chiama il cron di Vercel (vercel.json, una volta al giorno). Legge dal
 * CRM appuntamenti, scadenze, follow-up e lead fermi e manda un messaggio
 * unico al bot Telegram gia' usato dal modulo di contatto.
 *
 * Variabili d'ambiente (Vercel):
 *   CRON_SECRET                 segreto del cron: Vercel lo manda da solo come
 *                               "Authorization: Bearer ...". Senza, la funzione
 *                               rifiuta ogni chiamata.
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   gia' presenti per il CRM
 *   TELEGRAM_BOT_TOKEN          gia' presente per il modulo di contatto
 *   CRM_DIGEST_CHAT_ID          facoltativa: chat che riceve il riepilogo.
 *                               Se manca si usa TELEGRAM_CHAT_ID.
 *   CRM_TIMEZONE                facoltativa, default Europe/Rome
 *
 * Solo lettura: non modifica nulla nel CRM e non scrive a clienti o lead.
 */
'use strict';

const crypto = require('crypto');

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TZ = process.env.CRM_TIMEZONE || 'Europe/Rome';
const TELEGRAM_API = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');
const CRM_URL = 'https://varcoagency.it/crm';
const MAX_ROWS = 8;        // righe per sezione, poi "+N altri"
const STALE_DAYS = 7;      // lead aperto senza prossima azione da piu' di N giorni

const SERVICES = {
  'web-design': 'Web design', 'web-app': 'Web app', 'ottimizzazione-sito': 'Ottimizzazione sito', 'seo': 'SEO',
  'social-media-marketing': 'Social', 'campagne-ads': 'Ads', 'email-marketing': 'Email marketing',
  'automazione-email': 'Automazione email', 'chatbot': 'Chatbot', 'agente-vocale': 'Agente vocale', 'video-ai': 'Video AI',
};

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function rows(path) {
  const r = await fetch(URL_BASE + '/rest/v1/' + path, {
    headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + SERVICE_KEY },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('supabase ' + path.split('?')[0] + ' ' + r.status);
  return r.json();
}

/* Data di calendario (YYYY-MM-DD) nel fuso dell'agenzia, spostata di n giorni. */
function day(offset, now) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const d = new Date(p + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + (offset || 0));
  return d.toISOString().slice(0, 10);
}
function longDate(iso) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso + 'T12:00:00Z'));
}
function shortDate(iso) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(iso + 'T12:00:00Z'));
}
const hm = (t) => (t ? String(t).slice(0, 5) : '');
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

function section(title, items) {
  if (!items.length) return [];
  const out = ['', title + ' (' + items.length + ')'];
  items.slice(0, MAX_ROWS).forEach((x) => out.push('• ' + x));
  if (items.length > MAX_ROWS) out.push('  +' + (items.length - MAX_ROWS) + ' altri');
  return out;
}

/* Costruisce il testo. Tenuta separata dall'handler per poterla provare. */
function build(db, now) {
  const today = day(0, now), tomorrow = day(1, now);
  const staleBefore = new Date(now.getTime() - STALE_DAYS * 86400000).toISOString();
  const clients = {}, projects = {};
  db.clients.forEach((c) => { clients[c.id] = c.company || c.name; });
  db.projects.forEach((p) => { projects[p.id] = p; });
  const projLabel = (pid) => {
    const p = projects[pid]; if (!p) return '';
    return clip(clients[p.client_id] || '', 30) + ' · ' + (SERVICES[p.service] || p.service);
  };
  const late = (d) => (d < today ? ' (dal ' + shortDate(d) + ')' : '');
  const evLine = (e) => (hm(e.time) ? hm(e.time) + ' ' : '') + clip(e.title, 60) + (e.client_id && clients[e.client_id] ? ' — ' + clip(clients[e.client_id], 30) : '');

  const evToday = db.events.filter((e) => e.date === today).sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1).map(evLine);
  const evTomorrow = db.events.filter((e) => e.date === tomorrow).sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1).map(evLine);

  const active = (pid) => projects[pid] && projects[pid].status === 'attivo';
  const deadlines = [];
  db.tasks.forEach((t) => { if (!t.done && t.due_date && t.due_date <= today && active(t.project_id)) deadlines.push({ d: t.due_date, s: clip(t.title, 60) + (t.side === 'cliente' ? ' [attesa dal cliente]' : '') + ' — ' + projLabel(t.project_id) + late(t.due_date) }); });
  db.milestones.forEach((m) => { if (m.status !== 'fatto' && m.due_date && m.due_date <= today && active(m.project_id)) deadlines.push({ d: m.due_date, s: 'Fase: ' + clip(m.title, 50) + ' — ' + projLabel(m.project_id) + late(m.due_date) }); });
  db.projects.forEach((p) => { if (p.status === 'attivo' && p.due_date && p.due_date <= today) deadlines.push({ d: p.due_date, s: 'Consegna progetto — ' + projLabel(p.id) + late(p.due_date) }); });
  deadlines.sort((a, b) => (a.d < b.d ? -1 : 1));

  const open = db.leads.filter((l) => l.stage !== 'vinto' && l.stage !== 'perso');
  const who = (l) => clip(l.name + (l.company ? ' · ' + l.company : ''), 50);
  const leadDue = open.filter((l) => l.next_action_date && l.next_action_date <= today).sort((a, b) => (a.next_action_date < b.next_action_date ? -1 : 1))
    .map((l) => clip(l.next_action || 'Follow-up', 50) + ' — ' + who(l) + late(l.next_action_date));
  const leadNew = open.filter((l) => l.stage === 'nuovo' && !(l.next_action_date && l.next_action_date <= today)).map(who);
  const leadStale = open.filter((l) => l.stage !== 'nuovo' && !l.next_action_date && (l.stage_changed_at || l.created_at || '') < staleBefore).map(who);

  const followups = db.prospects.filter((p) => p.status === 'inviato' && p.followup_due && p.followup_due <= today)
    .sort((a, b) => (a.followup_due < b.followup_due ? -1 : 1)).map((p) => clip(p.company, 50) + late(p.followup_due));
  const count = (st) => db.prospects.filter((p) => p.status === st).length;
  const review = count('revisione'), ready = count('pronto');

  let out = ['Buongiorno. ' + longDate(today).replace(/^./, (c) => c.toUpperCase())];
  out = out.concat(
    section('OGGI IN AGENDA', evToday),
    section('SCADENZE DI OGGI E IN RITARDO', deadlines.map((x) => x.s)),
    section('LEAD DA RICONTATTARE', leadDue),
    section('LEAD NUOVI DA PRENDERE IN CARICO', leadNew),
    section('LEAD FERMI DA PIÙ DI ' + STALE_DAYS + ' GIORNI, SENZA PROSSIMA AZIONE', leadStale),
    section('FOLLOW-UP OUTREACH DA MANDARE', followups)
  );
  if (review || ready) out.push('', 'PROSPECT: ' + [review ? review + ' da rivedere' : '', ready ? ready + ' pronti da inviare' : ''].filter(Boolean).join(', '));
  out = out.concat(section('DOMANI', evTomorrow));
  if (out.length === 1) out.push('', 'Niente in agenda e nessuna scadenza aperta per oggi.');
  out.push('', CRM_URL);
  let text = out.join('\n');
  if (text.length > 3900) text = text.slice(0, 3850) + '\n…\n' + CRM_URL;   // limite Telegram: 4096
  return text;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const secret = process.env.CRON_SECRET || '';
  const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!secret || !got || !safeEqual(got, secret)) return res.status(401).json({ error: 'Non autorizzato.' });

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.CRM_DIGEST_CHAT_ID || process.env.TELEGRAM_CHAT_ID;
  if (!URL_BASE || !SERVICE_KEY || !token || !chatId) {
    console.error('[varco-digest] Non configurato: servono SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN e una chat.');
    return res.status(500).json({ error: 'Riepilogo non configurato.' });
  }

  const now = new Date();
  const until = day(1, now);
  let db;
  try {
    const [clients, projects, tasks, milestones, leads, prospects, events] = await Promise.all([
      rows('clients?select=id,name,company'),
      rows('projects?select=id,client_id,service,status,due_date'),
      rows('tasks?select=title,due_date,done,side,project_id&done=eq.false&due_date=lte.' + until),
      rows('milestones?select=title,status,due_date,project_id&status=neq.fatto&due_date=lte.' + until),
      rows('leads?select=name,company,stage,next_action,next_action_date,stage_changed_at,created_at&stage=not.in.(vinto,perso)'),
      rows('prospects?select=company,status,followup_due&status=in.(revisione,pronto,inviato)'),
      rows('calendar_events?select=title,date,time,client_id&date=gte.' + day(0, now) + '&date=lte.' + until),
    ]);
    db = { clients, projects, tasks, milestones, leads, prospects, events };
  } catch (e) {
    console.error('[varco-digest] Lettura CRM fallita:', e && e.message);
    return res.status(502).json({ error: 'Lettura del CRM non riuscita.' });
  }

  const text = build(db, now);
  let upstream;
  try {
    upstream = await fetch(TELEGRAM_API + '/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    /* Mai loggare l'URL: contiene il token del bot. */
    console.error('[varco-digest] Telegram non raggiungibile:', e && e.name);
    return res.status(502).json({ error: 'Telegram non risponde.' });
  }
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok || !result || result.ok !== true) {
    console.error('[varco-digest] Telegram HTTP', upstream.status, result && result.description ? String(result.description).slice(0, 300) : '');
    return res.status(502).json({ error: 'Telegram ha rifiutato il messaggio.' });
  }
  return res.status(200).json({ ok: true, chars: text.length });
};
module.exports.build = build;
