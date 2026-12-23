/**
 * Varco CRM — gestione degli accessi (Vercel Serverless Function).
 *
 * Creare un utente, cambiargli la password o cancellarlo richiede la chiave
 * "service_role" di Supabase, che scavalca ogni permesso e quindi non puo'
 * stare nel browser. Questa funzione la tiene sul server e la usa solo dopo
 * aver verificato che chi chiama sia un utente del team (role = staff).
 *
 * Variabili d'ambiente su Vercel (Project Settings -> Environment Variables):
 *   SUPABASE_URL                es. https://abcd1234.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY   la chiave service_role / secret
 *
 * POST /api/crm-users   Authorization: Bearer <token di sessione dell'utente>
 *   { action: "create", email, password, full_name, role: "client"|"staff", client_id? }
 *   { action: "reset",  user_id, password }
 *   { action: "delete", user_id }
 */

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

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

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Metodo non consentito.' });
  if (!URL_BASE || !SERVICE_KEY) return send(res, 500, { error: 'Gestione accessi non configurata: mancano SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY su Vercel.' });

  // 1. Chi sta chiamando? Il token lo verifica Supabase, non noi.
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'Accesso richiesto.' });
  const who = await sb('/auth/v1/user', { token });
  if (!who.ok || !who.data || !who.data.id) return send(res, 401, { error: 'Sessione scaduta: esci e rientra.' });

  // 2. E' del team?
  const prof = await sb(`/rest/v1/profiles?id=eq.${who.data.id}&select=role`);
  if (!prof.ok || !Array.isArray(prof.data) || !prof.data[0] || prof.data[0].role !== 'staff') {
    return send(res, 403, { error: 'Operazione riservata al team.' });
  }

  const b = await readBody(req);
  if (!b) return send(res, 400, { error: 'Richiesta non valida.' });

  if (b.action === 'create') {
    const email = String(b.email || '').trim().toLowerCase();
    const password = String(b.password || '');
    const fullName = String(b.full_name || '').trim().slice(0, 120);
    const role = b.role === 'staff' ? 'staff' : 'client';
    const clientId = role === 'client' ? String(b.client_id || '') : null;
    if (!EMAIL.test(email)) return send(res, 400, { error: 'Email non valida.' });
    if (password.length < 8) return send(res, 400, { error: 'La password deve avere almeno 8 caratteri.' });
    if (role === 'client' && !UUID.test(clientId)) return send(res, 400, { error: 'Cliente non valido.' });

    const made = await sb('/auth/v1/admin/users', { method: 'POST', body: { email, password, email_confirm: true, user_metadata: { full_name: fullName } } });
    if (!made.ok || !made.data || !made.data.id) {
      const msg = (made.data && (made.data.msg || made.data.message || made.data.error_description)) || '';
      if (made.status === 422 || /already/i.test(msg)) return send(res, 409, { error: 'Esiste già un accesso con questa email.' });
      return send(res, 502, { error: 'Supabase ha rifiutato la creazione dell\'utente. ' + msg });
    }
    // Il trigger ha gia' creato il profilo "pending": qui gli diamo ruolo e cliente.
    const up = await sb('/rest/v1/profiles?on_conflict=id', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
      body: { id: made.data.id, email, full_name: fullName, role, client_id: clientId },
    });
    if (!up.ok || !Array.isArray(up.data) || !up.data[0]) {
      // Senza profilo l'utente resterebbe un accesso che non vede niente: meglio toglierlo.
      await sb(`/auth/v1/admin/users/${made.data.id}`, { method: 'DELETE' });
      return send(res, 502, { error: 'Utente non creato: impossibile assegnare il ruolo.' });
    }
    return send(res, 200, { profile: up.data[0] });
  }

  if (b.action === 'reset' || b.action === 'delete') {
    const id = String(b.user_id || '');
    if (!UUID.test(id)) return send(res, 400, { error: 'Utente non valido.' });
    if (b.action === 'delete') {
      if (id === who.data.id) return send(res, 400, { error: 'Non puoi rimuovere il tuo stesso accesso.' });
      const del = await sb(`/auth/v1/admin/users/${id}`, { method: 'DELETE' });
      if (!del.ok) return send(res, 502, { error: 'Impossibile rimuovere l\'accesso.' });
      return send(res, 200, { ok: true });
    }
    const password = String(b.password || '');
    if (password.length < 8) return send(res, 400, { error: 'La password deve avere almeno 8 caratteri.' });
    const upd = await sb(`/auth/v1/admin/users/${id}`, { method: 'PUT', body: { password } });
    if (!upd.ok) return send(res, 502, { error: 'Impossibile cambiare la password.' });
    return send(res, 200, { ok: true });
  }

  return send(res, 400, { error: 'Azione sconosciuta.' });
};
