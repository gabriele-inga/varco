/**
 * Varco CRM — prenotazioni dei clienti e Google Calendar (Vercel Serverless Function).
 *
 * Fa due cose che il browser non puo' fare da solo:
 *  - dire a un cliente quali orari sono liberi senza mostrargli il calendario
 *    del team, e registrare la sua prenotazione;
 *  - parlare con Google Calendar (impegni gia' presi, creazione dell'evento e
 *    del link Meet) con un'autorizzazione data una volta sola dal team.
 *
 * Nessun servizio esterno oltre a Google: l'accesso e' un normale OAuth sul
 * progetto Google Cloud dell'agenzia. Il token di aggiornamento resta nella
 * tabella crm_secrets, che nessun utente del CRM puo' leggere.
 *
 * Variabili d'ambiente su Vercel:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY      (le stesse di crm-users)
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET       (facoltative: senza, niente Google)
 *   CRM_TIMEZONE                                 (facoltativa, default Europe/Rome)
 *
 * GET  /api/crm-calendar?code=…&state=…   ritorno da Google dopo il consenso
 * POST /api/crm-calendar   Authorization: Bearer <token di sessione>
 *   cliente o team: { action: "slots" }
 *   cliente:        { action: "book", date, time, kind: "meet"|"chiamata", note }
 *                   { action: "cancel", id }
 *   team:           { action: "google_status" | "google_start" | "google_disconnect" }
 *                   { action: "google_sync", id }      crea o aggiorna l'evento su Google
 *                   { action: "google_delete", google_event_id }
 */

const crypto = require('crypto');

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const G_ID = process.env.GOOGLE_CLIENT_ID || '';
const G_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const TZ = process.env.CRM_TIMEZONE || 'Europe/Rome';
// Sovrascrivibili solo per le prove in locale.
const G_API = (process.env.GOOGLE_API_BASE || 'https://www.googleapis.com').replace(/\/+$/, '');
const G_TOKEN = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const G_AUTH = process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
const SCOPES = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFAULTS = { enabled: true, days: [1, 2, 3, 4, 5], start_time: '09:30', end_time: '18:00', slot_minutes: 30, notice_hours: 24, horizon_days: 21 };

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
function redirect(res, to) { res.statusCode = 302; res.setHeader('Location', to); res.setHeader('Cache-Control', 'no-store'); res.end(); }

async function sb(path, { method = 'GET', token = SERVICE_KEY, body, prefer } = {}) {
  const headers = { apikey: SERVICE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(URL_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await r.json(); } catch (e) { /* risposta senza corpo */ }
  return { ok: r.ok, status: r.status, data };
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return null; } }
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 10000) return null; }
  try { return JSON.parse(raw || '{}'); } catch (e) { return null; }
}

/* ------------------------------------------------------------- orari ---- */
// Tutti i conti si fanno in "ora di parete" del fuso dell'agenzia, espressa
// come millisecondi finti-UTC: cosi' 09:30 resta 09:30 anche col cambio d'ora.
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function wall(instant) { const p = {}; fmt.formatToParts(instant).forEach((x) => { p[x.type] = +x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); }
function instant(wallMs) { const off = wall(new Date(wallMs)) - wallMs; return new Date(wallMs - off); }
const hm = (t) => String(t || '').slice(0, 5);
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const wallOf = (date, time) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) + mins(time) * 60000;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const timeOf = (ms) => new Date(ms).toISOString().slice(11, 16);

async function settings() {
  const r = await sb('/rest/v1/booking_settings?select=*&limit=1');
  const s = Object.assign({}, DEFAULTS, (r.ok && r.data && r.data[0]) || {});
  s.start_time = hm(s.start_time); s.end_time = hm(s.end_time);
  s.slot_minutes = Math.min(240, Math.max(10, +s.slot_minutes || 30));
  return s;
}

/* ------------------------------------------------------------ Google ---- */
const googleConfigured = () => !!(G_ID && G_SECRET);
async function googleSecret() { const r = await sb('/rest/v1/crm_secrets?key=eq.google&select=value'); return (r.ok && r.data && r.data[0] && r.data[0].value) || null; }
async function googleToken() {
  if (!googleConfigured()) return null;
  const s = await googleSecret();
  if (!s || !s.refresh_token) return null;
  const r = await fetch(G_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: G_ID, client_secret: G_SECRET, grant_type: 'refresh_token', refresh_token: s.refresh_token }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error('Google ha rifiutato l\'accesso salvato (' + (j.error || r.status) + '). Ricollega Google Calendar dalle Impostazioni.'); e.google = true; throw e; }
  return j.access_token;
}
async function g(token, path, { method = 'GET', body } = {}) {
  const r = await fetch(G_API + '/calendar/v3' + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => null);
  if (!r.ok && !(method === 'DELETE' && (r.status === 404 || r.status === 410))) { const e = new Error('Google Calendar: ' + ((j && j.error && j.error.message) || 'errore ' + r.status)); e.google = true; throw e; }
  return j;
}
function googleBody(ev, slot, opts) {
  const b = { summary: ev.title, description: ev.notes || '' };
  if (ev.time) {
    const start = wallOf(ev.date, hm(ev.time)), end = ev.end_time ? wallOf(ev.date, hm(ev.end_time)) : start + slot * 60000;
    const iso = (ms) => dayOf(ms) + 'T' + timeOf(ms) + ':00';
    b.start = { dateTime: iso(start), timeZone: TZ }; b.end = { dateTime: iso(Math.max(end, start + 5 * 60000)), timeZone: TZ };
  } else { b.start = { date: ev.date }; b.end = { date: dayOf(wallOf(ev.date, '00:00') + 86400000) }; }
  if (opts.attendee) b.attendees = [{ email: opts.attendee }];
  if (opts.meet) b.conferenceData = { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } };
  return b;
}
// Crea o aggiorna l'evento su Google e riporta nel CRM id e link Meet.
async function pushToGoogle(token, ev, slot, attendee) {
  const meet = ev.kind === 'meet' && !ev.link;
  const body = googleBody(ev, slot, { meet, attendee });
  const q = '?conferenceDataVersion=1&sendUpdates=' + (attendee ? 'all' : 'none');
  const out = ev.google_event_id ? await g(token, '/calendars/primary/events/' + encodeURIComponent(ev.google_event_id) + q, { method: 'PATCH', body }) : await g(token, '/calendars/primary/events' + q, { method: 'POST', body });
  const patch = { google_event_id: out.id };
  if (meet && out.hangoutLink) patch.link = out.hangoutLink;
  const r = await sb('/rest/v1/calendar_events?id=eq.' + ev.id, { method: 'PATCH', body: patch, prefer: 'return=representation' });
  return (r.ok && r.data && r.data[0]) || Object.assign({}, ev, patch);
}

/* -------------------------------------------------------------- slot ---- */
async function freeSlots(s, gtoken, onlyDate) {
  const now = wall(new Date()), first = now + s.notice_hours * 3600000;
  const from = onlyDate || dayOf(now), to = onlyDate || dayOf(now + s.horizon_days * 86400000);
  const ev = await sb(`/rest/v1/calendar_events?select=date,time,end_time&date=gte.${from}&date=lte.${to}&time=not.is.null`);
  if (!ev.ok) throw new Error('Calendario non leggibile.');
  const busy = ev.data.map((e) => { const a = wallOf(e.date, hm(e.time)); return [a, e.end_time ? wallOf(e.date, hm(e.end_time)) : a + s.slot_minutes * 60000]; });
  if (gtoken) {
    const fb = await g(gtoken, '/freeBusy', { method: 'POST', body: { timeMin: instant(wallOf(from, '00:00')).toISOString(), timeMax: instant(wallOf(to, '00:00') + 86400000).toISOString(), items: [{ id: 'primary' }] } });
    (((fb.calendars || {}).primary || {}).busy || []).forEach((b) => busy.push([wall(new Date(b.start)), wall(new Date(b.end))]));
  }
  const days = [];
  for (let d = wallOf(from, '00:00'); d <= wallOf(to, '00:00'); d += 86400000) {
    const iso = new Date(d).getUTCDay() || 7;
    if (s.days.indexOf(iso) < 0) continue;
    const times = [];
    for (let m = mins(s.start_time); m + s.slot_minutes <= mins(s.end_time); m += s.slot_minutes) {
      const a = d + m * 60000, b = a + s.slot_minutes * 60000;
      if (a >= first && !busy.some((x) => x[0] < b && x[1] > a)) times.push(timeOf(a));
    }
    if (times.length) days.push({ date: dayOf(d), times });
  }
  return days;
}

function origin(req) { const host = req.headers['x-forwarded-host'] || req.headers.host || ''; return (/^(localhost|127\.)/.test(host) ? 'http://' : 'https://') + host; }
const sign = (ts) => crypto.createHmac('sha256', G_SECRET).update('crm-google ' + ts).digest('hex');

module.exports = async function handler(req, res) {
  if (!URL_BASE || !SERVICE_KEY) return send(res, 500, { error: 'Calendario non configurato: mancano SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY su Vercel.' });
  const back = origin(req) + '/api/crm-calendar';

  /* Ritorno da Google dopo il consenso. Qui non c'e' sessione: vale lo "state"
     firmato, che viene rilasciato solo a un utente del team e scade in 10 minuti. */
  if (req.method === 'GET') {
    const q = new URL(req.url, 'http://x').searchParams, done = (msg) => redirect(res, '/crm#/impostazioni/google-' + msg);
    if (!googleConfigured() || !q.get('state')) return done('errore');
    const [ts, mac] = String(q.get('state')).split('.');
    const good = sign(ts);
    if (!mac || mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good)) || Date.now() - +ts > 600000) return done('scaduto');
    if (!q.get('code')) return done('annullato');
    const r = await fetch(G_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: G_ID, client_secret: G_SECRET, grant_type: 'authorization_code', code: q.get('code'), redirect_uri: back }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.refresh_token) return done('errore');
    const save = await sb('/rest/v1/crm_secrets?on_conflict=key', { method: 'POST', body: { key: 'google', value: { refresh_token: j.refresh_token, connected_at: new Date().toISOString() } }, prefer: 'resolution=merge-duplicates' });
    return done(save.ok ? 'ok' : 'errore');
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Metodo non consentito.' });

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'Accesso richiesto.' });
  const who = await sb('/auth/v1/user', { token });
  if (!who.ok || !who.data || !who.data.id) return send(res, 401, { error: 'Sessione scaduta: esci e rientra.' });
  const prof = await sb(`/rest/v1/profiles?id=eq.${who.data.id}&select=role,client_id,full_name`);
  const me = prof.ok && prof.data && prof.data[0];
  if (!me || (me.role !== 'staff' && !(me.role === 'client' && me.client_id))) return send(res, 403, { error: 'Operazione non consentita.' });
  const staff = me.role === 'staff';
  const b = await readBody(req);
  if (!b || typeof b.action !== 'string') return send(res, 400, { error: 'Richiesta non valida.' });

  try {
    const s = await settings();

    if (b.action === 'slots') {
      if (!s.enabled) return send(res, 200, { enabled: false, days: [] });
      let gt = null; try { gt = await googleToken(); } catch (e) { /* senza Google restano gli impegni del CRM */ }
      return send(res, 200, { enabled: true, slot_minutes: s.slot_minutes, days: await freeSlots(s, gt) });
    }

    if (b.action === 'book') {
      if (staff) return send(res, 403, { error: 'La prenotazione è riservata ai clienti: dal team usa "Nuovo evento".' });
      if (!s.enabled) return send(res, 409, { error: 'Le prenotazioni non sono attive in questo momento.' });
      if (!DAY.test(b.date || '') || !HM.test(b.time || '') || ['meet', 'chiamata'].indexOf(b.kind) < 0) return send(res, 400, { error: 'Scegli un giorno e un orario.' });
      let gt = null, gerr = ''; try { gt = await googleToken(); } catch (e) { gerr = e.message; }
      const day = (await freeSlots(s, gt, b.date))[0];
      if (!day || day.times.indexOf(b.time) < 0) return send(res, 409, { error: 'Questo orario non è più libero: scegline un altro.' });
      const cl = await sb(`/rest/v1/clients?id=eq.${me.client_id}&select=company,name,phone`), c = (cl.data && cl.data[0]) || {};
      const note = String(b.note || '').trim().slice(0, 1000), end = timeOf(wallOf(b.date, b.time) + s.slot_minutes * 60000);
      const row = { title: (b.kind === 'meet' ? 'Videochiamata con ' : 'Chiamata con ') + (c.company || c.name || 'cliente'), kind: b.kind, date: b.date, time: b.time, end_time: end, link: '', client_id: me.client_id, client_visible: true, booked_by: who.data.id,
        notes: [note, b.kind === 'chiamata' && c.phone ? 'Telefono: ' + c.phone : '', 'Prenotato dal cliente (' + (me.full_name || who.data.email) + ').'].filter(Boolean).join('\n') };
      const ins = await sb('/rest/v1/calendar_events', { method: 'POST', body: row, prefer: 'return=representation' });
      if (!ins.ok || !ins.data || !ins.data[0]) return send(res, 500, { error: 'Prenotazione non riuscita. Riprova.' });
      let ev = ins.data[0], warning = '';
      if (gt) { try { ev = await pushToGoogle(gt, ev, s.slot_minutes, who.data.email); } catch (e) { warning = e.message; } } else if (gerr) warning = gerr;
      return send(res, 200, { event: ev, google: !!ev.google_event_id, warning: staff ? warning : '' });
    }

    if (b.action === 'cancel') {
      if (!UUID.test(b.id || '')) return send(res, 400, { error: 'Richiesta non valida.' });
      const r = await sb(`/rest/v1/calendar_events?id=eq.${b.id}&select=*`), ev = r.data && r.data[0];
      if (!ev || !ev.booked_by || (!staff && ev.client_id !== me.client_id)) return send(res, 404, { error: 'Appuntamento non trovato.' });
      if (!staff && wallOf(ev.date, hm(ev.time) || '23:59') < wall(new Date())) return send(res, 409, { error: 'Questo appuntamento è già passato.' });
      if (ev.google_event_id) { try { const gt = await googleToken(); if (gt) await g(gt, '/calendars/primary/events/' + encodeURIComponent(ev.google_event_id) + '?sendUpdates=all', { method: 'DELETE' }); } catch (e) { /* si cancella comunque dal CRM */ } }
      const d = await sb('/rest/v1/calendar_events?id=eq.' + ev.id, { method: 'DELETE' });
      return d.ok ? send(res, 200, { ok: true }) : send(res, 500, { error: 'Annullamento non riuscito.' });
    }

    if (!staff) return send(res, 403, { error: 'Operazione riservata al team Varco.' });

    if (b.action === 'google_status') { const sec = googleConfigured() ? await googleSecret() : null; return send(res, 200, { configured: googleConfigured(), connected: !!(sec && sec.refresh_token), connected_at: (sec && sec.connected_at) || null, redirect_uri: back }); }
    if (b.action === 'google_start') {
      if (!googleConfigured()) return send(res, 409, { error: 'Mancano GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET su Vercel.' });
      const ts = String(Date.now());
      return send(res, 200, { url: G_AUTH + '?' + new URLSearchParams({ client_id: G_ID, redirect_uri: back, response_type: 'code', scope: SCOPES, access_type: 'offline', prompt: 'consent', state: ts + '.' + sign(ts) }) });
    }
    if (b.action === 'google_disconnect') { await sb('/rest/v1/crm_secrets?key=eq.google', { method: 'DELETE' }); return send(res, 200, { ok: true }); }
    if (b.action === 'google_sync') {
      if (!UUID.test(b.id || '')) return send(res, 400, { error: 'Richiesta non valida.' });
      const gt = await googleToken();
      if (!gt) return send(res, 409, { error: 'Google Calendar non è collegato.' });
      const r = await sb(`/rest/v1/calendar_events?id=eq.${b.id}&select=*`), ev = r.data && r.data[0];
      if (!ev) return send(res, 404, { error: 'Evento non trovato.' });
      return send(res, 200, { event: await pushToGoogle(gt, ev, s.slot_minutes, null) });
    }
    if (b.action === 'google_delete') {
      if (typeof b.google_event_id !== 'string' || !/^[\w-]{1,200}$/.test(b.google_event_id)) return send(res, 400, { error: 'Richiesta non valida.' });
      const gt = await googleToken();
      if (gt) await g(gt, '/calendars/primary/events/' + encodeURIComponent(b.google_event_id) + '?sendUpdates=all', { method: 'DELETE' });
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { error: 'Azione non riconosciuta.' });
  } catch (e) {
    return send(res, e.google ? 502 : 500, { error: e.google ? e.message : 'Errore del server. Riprova.' });
  }
};
