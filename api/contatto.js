/**
 * Varco — modulo di contatto (Vercel Serverless Function).
 *
 * Riceve l'invio del modulo di contatti.html, lo valida lato server e lo
 * recapita a un bot Telegram con sendMessage. Ha sostituito Formspree: i dati
 * passano solo da questo server (Vercel) e da Telegram.
 *
 * Configurazione, su Vercel (Project Settings -> Environment Variables):
 *   TELEGRAM_BOT_TOKEN   token del bot, rilasciato da @BotFather
 *   TELEGRAM_CHAT_ID     chat (utente, gruppo o canale) che riceve i messaggi
 * Nessuno dei due va mai scritto in un file del repository. Vedi README.txt,
 * sezione "MODULO DI CONTATTO E BOT TELEGRAM".
 *
 * Se il CRM è collegato (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY, le stesse
 * variabili di api/crm-users.js) la richiesta diventa anche un lead nel CRM,
 * fonte "Sito". È un di più: se il CRM non è configurato o non risponde, il
 * messaggio su Telegram parte comunque e dice che il lead non è stato creato.
 *
 * Risponde in due modi, a seconda di chi chiama:
 *   - js/main.js chiede JSON (Accept: application/json) e mostra l'esito
 *     dentro la pagina;
 *   - senza JavaScript il browser invia il modulo in modo nativo e riceve una
 *     piccola pagina HTML di conferma o di errore.
 */

const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* Sovrascrivibile solo per i test in locale, dove un finto server prende il
   posto di Telegram. In produzione non va impostata. */
const TELEGRAM_API = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '');
const RATE_LIMIT_MAX = parseInt(process.env.VARCO_FORM_RATE_LIMIT_MAX || '5', 10);
const RATE_LIMIT_WINDOW = parseInt(process.env.VARCO_FORM_RATE_LIMIT_WINDOW || '3600', 10);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* Limiti di lunghezza. Gli stessi valori stanno nei maxlength di
   contatti.html: se cambi gli uni, cambia gli altri. Il totale resta sotto i
   4096 caratteri che Telegram accetta in un messaggio. */
const MAX = { nome: 120, azienda: 120, email: 160, telefono: 40, messaggio: 3000 };

/* Le due select: il client manda il codice, nel messaggio finisce
   l'etichetta. Un valore fuori elenco viene scartato, non inoltrato. */
const SERVIZI = {
  '360': 'Trasformazione Digitale 360°',
  'web-design': 'Web Design',
  'web-app': 'Web App',
  'ottimizzazione-sito': 'Ottimizzazione Sito Web',
  'social-media-marketing': 'Social Media Marketing',
  'campagne-ads': 'Campagne Ads',
  'seo': 'Ottimizzazione SEO',
  'video-ai': 'Video Promozionali con AI',
  'email-marketing': 'Email Marketing',
  'automazione-email': 'Automazione E-Mail',
  'agente-vocale': 'Agente Vocale per Chiamate',
  'chatbot': 'Chatbot',
};
const BUDGET = {
  'under-1500': 'Sotto 500 €',
  '1500-5000': '500 € – 1000 €',
  '5000-15000': '1000 € – 2000 €',
  'over-15000': 'Oltre 2000 €',
};

/* CRM (Supabase). La chiave service_role scavalca i permessi del database:
   sta solo nelle variabili d'ambiente di Vercel. */
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

async function sb(table, row) {
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + table, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(5000),
  });
  const data = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, data };
}

/* Crea il lead nel CRM. Restituisce 'creato', 'spento' (CRM non configurato)
   oppure 'errore'. Non lancia mai: il recapito su Telegram non deve dipendere
   da questo passaggio. */
async function creaLead(data, servizio, budget) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return 'spento';
  const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); // AAAA-MM-GG
  const lead = {
    name: data.nome,
    company: data.azienda,
    email: data.email,
    phone: data.telefono,
    source: 'sito',
    channel: 'modulo-contatti',
    source_detail: 'Modulo di contatto del sito',
    /* "360" non è un servizio del CRM: resta scritto nelle note. */
    services: servizio && servizio !== '360' ? [servizio] : [],
    stage: 'nuovo',
    next_action: 'Rispondere alla richiesta dal sito',
    next_action_date: oggi,
    notes: [
      data.messaggio,
      '',
      'Servizio indicato: ' + (servizio ? SERVIZI[servizio] : 'non ancora sicuro/a'),
      'Budget indicato: ' + (budget ? BUDGET[budget] : 'preferisce dirlo in call'),
    ].join('\n'),
  };
  try {
    let r = await sb('leads', lead);
    /* 23514 = vincolo CHECK violato: il database non conosce ancora la fonte
       "sito" (supabase/schema.sql non rieseguito). Il lead non si perde:
       entra come Organico · Sito, che esiste da sempre. */
    if (!r.ok && r.data && r.data.code === '23514') {
      r = await sb('leads', Object.assign({}, lead, { source: 'organico', channel: 'sito' }));
    }
    const id = r.ok && Array.isArray(r.data) && r.data[0] && r.data[0].id;
    if (!id) {
      console.error('[varco-contatto] CRM HTTP', r.status, r.data && r.data.message ? String(r.data.message).slice(0, 300) : '');
      return 'errore';
    }
    await sb('lead_events', { lead_id: id, kind: 'nota', body: 'Lead creato — modulo di contatto del sito', author_name: 'Sito' }).catch(() => null);
    return 'creato';
  } catch (e) {
    console.error('[varco-contatto] CRM non raggiungibile:', e && e.name);
    return 'errore';
  }
}

const WHATSAPP = 'scrivici su WhatsApp al +39 388 864 8509';

function hostOf(url) {
  try { return new URL(url).host.toLowerCase(); } catch (e) { return ''; }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Campo a riga singola: niente a capo né caratteri di controllo, così un
   valore non può fingersi un'altra riga del messaggio. */
function line(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Testo libero: gli a capo restano, i caratteri di controllo no. */
function multiline(v) {
  return String(v == null ? '' : v)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function readBody(req) {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    const type = String(req.headers['content-type'] || '');
    if (type.includes('application/json')) {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    } else {
      body = Object.fromEntries(new URLSearchParams(body));
    }
  }
  return body && typeof body === 'object' ? body : {};
}

function page(title, text, ok) {
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)} — Varco</title>
<link rel="stylesheet" href="/css/style.min.css">
<style>body{background:#fff}</style>
</head>
<body>
<main id="main">
<section class="section"><div class="container prose-page">
<h1>${escapeHtml(title)}</h1>
<p class="lede">${escapeHtml(text)}</p>
<p>${ok
    ? '<a class="btn btn-primary" href="/">Torna alla home</a>'
    : '<a class="btn btn-primary" href="/contatti">Torna al modulo</a>'}</p>
${ok ? '' : '<p>Con il tasto &laquo;indietro&raquo; del browser ritrovi il modulo con quello che avevi scritto.</p>'}
</div></section>
</main>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  const wantsJson = String(req.headers.accept || '').includes('application/json');
  const reply = (code, msg, title) => {
    if (wantsJson) return res.status(code).json(code < 400 ? { ok: true, message: msg } : { error: msg });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    /* Il titolo della pagina dice già "Richiesta inviata": non ripeterlo. */
    return res.status(code).send(page(title || (code < 400 ? 'Richiesta inviata' : 'Invio non riuscito'), msg.replace(/^Richiesta inviata\.\s*/, ''), code < 400));
  };
  const SUCCESS = 'Richiesta inviata. Ti rispondiamo entro 24 ore all\'indirizzo che hai indicato.';

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(405, 'Metodo non consentito.');
  }

  /* Stessa origine o niente, come in api/chat.js: il modulo si invia solo
     dal sito, non da una pagina altrui né da uno script che non si presenta. */
  const selfHost = (req.headers.host || '').toLowerCase();
  const originHeader = req.headers.origin || req.headers.referer || '';
  const originHost = originHeader ? hostOf(originHeader) : '';
  if (!originHost || originHost !== selfHost) {
    return reply(403, 'Richiesta non consentita.');
  }

  const type = String(req.headers['content-type'] || '').toLowerCase();
  if (!type.includes('application/x-www-form-urlencoded') && !type.includes('application/json')) {
    return reply(415, 'Formato della richiesta non supportato.');
  }

  const body = readBody(req);

  /* Honeypot: il campo _gotcha è invisibile a una persona. Se arriva pieno è
     un bot: gli si risponde "inviato" e non si inoltra niente, così non ha
     motivo di riprovare in un altro modo. */
  if (line(body._gotcha)) return reply(200, SUCCESS);

  const data = {
    nome: line(body.nome),
    azienda: line(body.azienda),
    email: line(body.email),
    telefono: line(body.telefono),
    messaggio: multiline(body.messaggio),
  };
  const servizio = line(body.servizio);
  const budget = line(body.budget);

  const errors = [];
  if (!data.nome) errors.push('Nome e cognome: campo obbligatorio.');
  if (!data.email) errors.push('Email: campo obbligatorio.');
  else if (!EMAIL_RE.test(data.email)) errors.push('Controlla l\'indirizzo email: manca la @ o il dominio.');
  if (!data.messaggio) errors.push('Messaggio: campo obbligatorio.');
  if (line(body.consenso) !== 'si') errors.push('Devi accettare la privacy policy per inviare la richiesta.');
  for (const key of Object.keys(MAX)) {
    if (data[key].length > MAX[key]) errors.push(`Il campo "${key}" supera i ${MAX[key]} caratteri.`);
  }
  if (servizio && !SERVIZI[servizio]) errors.push('Servizio di interesse: valore non valido.');
  if (budget && !BUDGET[budget]) errors.push('Budget indicativo: valore non valido.');
  if (errors.length) return reply(400, errors.join(' '));

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('[varco-contatto] Modulo non configurato: mancano TELEGRAM_BOT_TOKEN e/o TELEGRAM_CHAT_ID nelle variabili d\'ambiente di Vercel.');
    return reply(500, 'Il modulo non è disponibile in questo momento: ' + WHATSAPP + '.');
  }

  /* Rate limit per IP, su file in /tmp: stesso meccanismo (e stessi limiti di
     affidabilità) di api/chat.js. Nel nome del file finisce solo un hash. */
  const xff = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(xff) ? xff[0] : (xff || '')).split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || '0.0.0.0';
  const now = Date.now() / 1000;
  const rlFile = path.join(os.tmpdir(), 'varco_form_' + crypto.createHash('md5').update('varco-form|' + ip).digest('hex') + '.txt');
  let hits = [];
  try {
    hits = fs.readFileSync(rlFile, 'utf8').split(',').map((t) => parseInt(t, 10)).filter((t) => t && now - t < RATE_LIMIT_WINDOW);
  } catch (e) { /* nessun file precedente: primo invio di questa finestra */ }
  if (hits.length >= RATE_LIMIT_MAX) return reply(429, 'Troppi invii in poco tempo. Riprova più tardi, oppure ' + WHATSAPP + '.');
  hits.push(Math.floor(now));
  try { fs.writeFileSync(rlFile, hits.join(',')); } catch (e) { /* non bloccante */ }

  const crm = await creaLead(data, servizio, budget);

  /* Testo semplice, senza parse_mode: Telegram non interpreta niente di
     quello che scrive il visitatore, quindi asterischi, underscore, parentesi
     o tag HTML non possono rompere il messaggio né farlo rifiutare. */
  const quando = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const text = [
    'Nuova richiesta dal sito Varco',
    '',
    'Nome: ' + data.nome,
    'Azienda: ' + (data.azienda || '—'),
    'Email: ' + data.email,
    'Telefono: ' + (data.telefono || '—'),
    'Servizio: ' + (servizio ? SERVIZI[servizio] : 'Non ancora sicuro/a'),
    'Budget: ' + (budget ? BUDGET[budget] : 'Preferisce dirlo in call'),
    '',
    'Messaggio:',
    data.messaggio,
    '',
    'Informativa privacy: accettata',
    'Ricevuta: ' + quando,
  ].concat(crm === 'creato' ? ['CRM: lead creato'] : crm === 'errore' ? ['CRM: lead NON creato, inseriscilo a mano'] : []).join('\n');

  let upstream;
  try {
    upstream = await fetch(TELEGRAM_API + '/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    /* Mai loggare l'URL: contiene il token del bot. */
    console.error('[varco-contatto] Telegram non raggiungibile:', e && e.name);
    return reply(502, 'Il servizio di recapito non risponde. Riprova tra poco, oppure ' + WHATSAPP + '.');
  }

  const result = await upstream.json().catch(() => null);
  if (!upstream.ok || !result || result.ok !== true) {
    console.error('[varco-contatto] Telegram HTTP', upstream.status, result && result.description ? String(result.description).slice(0, 300) : '');
    return reply(502, 'Il servizio di recapito ha rifiutato il messaggio. Riprova tra poco, oppure ' + WHATSAPP + '.');
  }

  return reply(200, SUCCESS);
};
