/* Varco CRM — accesso ai dati.
 * Due adattatori con la stessa interfaccia:
 *   - demo:     localStorage, nessun server (config.js vuoto)
 *   - supabase: Postgres + Auth; i permessi li applica la Row Level Security
 * L'interfaccia e' volutamente piccola: se un giorno il backend cambia, si
 * riscrive solo questo file. */
(function () {
  "use strict";
  var CRM = window.CRM;
  var cfg = window.VARCO_CRM_CONFIG || {};
  var live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  /* ------------------------------------------------------------- demo ---- */
  var KEY = "varco-crm-demo-v1", SKEY = "varco-crm-demo-session";
  function demoStore() {
    var db;
    function load() {
      if (db) return db;
      try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
      if (!db || !db.leads) { db = CRM.seed(); save(); }
      CRM.TABLES.forEach(function (t) { if (!db[t]) db[t] = []; });
      return db;
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; /* memoria piena o navigazione privata: la demo resta in RAM */ } }
    function me() {
      var id = null; try { id = localStorage.getItem(SKEY); } catch (e) {}
      return load().profiles.find(function (p) { return p.id === id; }) || null;
    }
    /* Replica in piccolo le policy RLS dello schema, cosi' la demo del
       portale cliente mostra davvero solo cio' che il cliente vedrebbe. */
    function visible(table, row, who) {
      if (!who) return false;
      if (who.role === "staff") return true;
      if (who.role !== "client" || !who.client_id) return false;
      var mine = function (pid) { return load().projects.some(function (p) { return p.id === pid && p.client_id === who.client_id; }); };
      switch (table) {
        case "profiles": return row.id === who.id;
        case "clients": return row.id === who.client_id;
        case "projects": return row.client_id === who.client_id;
        case "milestones": return mine(row.project_id);
        case "tasks": case "updates": return row.client_visible && mine(row.project_id);
        case "reports": return row.published && mine(row.project_id);
        case "calendar_events": return row.client_visible && row.client_id === who.client_id;
        case "attachments": return mine(row.project_id) && (!row.update_id || load().updates.some(function (u) { return u.id === row.update_id && u.client_visible; }));
        default: return false;
      }
    }
    function strip(p) { var c = Object.assign({}, p); delete c.password; return c; }
    function needStaff() { var w = me(); if (!w || w.role !== "staff") throw new Error("Operazione riservata al team."); }
    return {
      mode: "demo",
      session: async function () { var p = me(); return p ? { user: { id: p.id, email: p.email }, profile: strip(p) } : null; },
      signIn: async function (email, password) {
        var p = load().profiles.find(function (x) { return x.email.toLowerCase() === String(email).trim().toLowerCase() && x.password === password; });
        if (!p) throw new Error("Email o password non corretti.");
        localStorage.setItem(SKEY, p.id);
      },
      signOut: async function () { localStorage.removeItem(SKEY); },
      changePassword: async function (pw) { var p = me(); p.password = pw; save(); },
      list: async function (table) {
        var who = me();
        return load()[table].filter(function (r) { return visible(table, r, who); }).map(function (r) { return table === "profiles" ? strip(r) : Object.assign({}, r); });
      },
      insert: async function (table, row) {
        var who = me();
        if (who.role !== "staff" && table !== "updates" && table !== "attachments") throw new Error("Operazione non consentita.");
        var r = Object.assign({ id: uuid(), created_at: new Date().toISOString() }, row);
        load()[table].push(r);
        if (!save() && table === "attachments") { load()[table].pop(); throw new Error("Spazio della demo esaurito: nella demo le foto stanno nel browser. Con il database collegato il limite non c'è."); }
        return Object.assign({}, r);
      },
      update: async function (table, id, patch) {
        needStaff();
        var r = load()[table].find(function (x) { return x.id === id; });
        if (!r) throw new Error("Elemento non trovato.");
        Object.assign(r, patch); save(); return table === "profiles" ? strip(r) : Object.assign({}, r);
      },
      remove: async function (table, id) {
        needStaff();
        var d = load(), kids = { leads: [["lead_events", "lead_id"]], clients: [["projects", "client_id"], ["calendar_events", "client_id"]], projects: [["milestones", "project_id"], ["tasks", "project_id"], ["updates", "project_id"], ["reports", "project_id"], ["attachments", "project_id"]], milestones: [["attachments", "milestone_id"]], updates: [["attachments", "update_id"]] };
        (function drop(t, rid) {
          (kids[t] || []).forEach(function (k) { d[k[0]].filter(function (x) { return x[k[1]] === rid; }).forEach(function (x) { drop(k[0], x.id); }); });
          d[t] = d[t].filter(function (x) { return x.id !== rid; });
        })(table, id);
        if (table === "clients") d.profiles = d.profiles.filter(function (p) { return p.client_id !== id; });
        save();
      },
      completeClientTask: async function (id, done) {
        var who = me(), t = load().tasks.find(function (x) { return x.id === id; });
        if (!t || t.side !== "cliente" || !visible("tasks", t, who)) throw new Error("Operazione non consentita.");
        t.done = done; t.done_at = done ? new Date().toISOString() : null; save(); return Object.assign({}, t);
      },
      createUser: async function (u) {
        needStaff();
        if (load().profiles.some(function (p) { return p.email.toLowerCase() === u.email.toLowerCase(); })) throw new Error("Esiste già un accesso con questa email.");
        var p = { id: uuid(), email: u.email, password: u.password, full_name: u.full_name, role: u.role, client_id: u.client_id || null };
        load().profiles.push(p); save(); return strip(p);
      },
      resetPassword: async function (userId, pw) { needStaff(); load().profiles.find(function (p) { return p.id === userId; }).password = pw; save(); },
      deleteUser: async function (userId) { needStaff(); if (userId === me().id) throw new Error("Non puoi rimuovere il tuo stesso accesso."); db.profiles = db.profiles.filter(function (p) { return p.id !== userId; }); save(); },
      /* Prenotazioni: nella demo gli orari liberi si calcolano qui, sul
         calendario salvato nel browser. Con il database li calcola il server. */
      bookingSlots: async function () {
        var who = me(), d = load(), s = Object.assign({}, CRM.BOOKING_DEFAULTS, d.booking_settings[0] || {});
        if (!who) throw new Error("Accesso richiesto.");
        if (!s.enabled) return { enabled: false, days: [] };
        var mm = function (t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }, pad = function (n) { return (n < 10 ? "0" : "") + n; }, iso = function (x) { return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
        var first = Date.now() + s.notice_hours * 3600000, days = [], day = new Date(); day.setHours(0, 0, 0, 0);
        for (var i = 0; i <= s.horizon_days; i++, day.setDate(day.getDate() + 1)) {
          if (s.days.indexOf(day.getDay() || 7) < 0) continue;
          var date = iso(day), busy = d.calendar_events.filter(function (e) { return e.date === date && e.time; }).map(function (e) { var a = mm(e.time); return [a, e.end_time ? mm(e.end_time) : a + s.slot_minutes]; }), times = [];
          for (var m = mm(s.start_time); m + s.slot_minutes <= mm(s.end_time); m += s.slot_minutes) {
            if (day.getTime() + m * 60000 >= first && !busy.some(function (b) { return b[0] < m + s.slot_minutes && b[1] > m; })) times.push(pad(Math.floor(m / 60)) + ":" + pad(m % 60));
          }
          if (times.length) days.push({ date: date, times: times });
        }
        return { enabled: true, slot_minutes: s.slot_minutes, days: days };
      },
      book: async function (b) {
        var who = me(), d = load();
        if (!who || who.role !== "client" || !who.client_id) throw new Error("La prenotazione è riservata ai clienti.");
        var day = (await this.bookingSlots()).days.find(function (x) { return x.date === b.date; });
        if (!day || day.times.indexOf(b.time) < 0) throw new Error("Questo orario non è più libero: scegline un altro.");
        var c = d.clients.find(function (x) { return x.id === who.client_id; }) || {}, s = Object.assign({}, CRM.BOOKING_DEFAULTS, d.booking_settings[0] || {}), end = +b.time.slice(0, 2) * 60 + +b.time.slice(3, 5) + s.slot_minutes;
        var r = { id: uuid(), created_at: new Date().toISOString(), title: (b.kind === "meet" ? "Videochiamata con " : "Chiamata con ") + (c.company || c.name), kind: b.kind, date: b.date, time: b.time, end_time: (end < 600 ? "0" : "") + Math.floor(end / 60) + ":" + (end % 60 < 10 ? "0" : "") + end % 60, link: "", notes: [String(b.note || "").trim(), "Prenotato dal cliente (" + who.full_name + ")."].filter(Boolean).join("\n"), lead_id: null, client_id: who.client_id, client_visible: true, booked_by: who.id, google_event_id: "" };
        d.calendar_events.push(r); save(); return { event: Object.assign({}, r), google: false };
      },
      cancelBooking: async function (id) {
        var who = me(), d = load(), e = d.calendar_events.find(function (x) { return x.id === id; });
        if (!e || !e.booked_by || (who.role !== "staff" && e.client_id !== who.client_id)) throw new Error("Appuntamento non trovato.");
        d.calendar_events = d.calendar_events.filter(function (x) { return x.id !== id; }); save();
      },
      googleStatus: async function () { return { demo: true, configured: false, connected: false }; },
      googleStart: async function () { throw new Error("Google Calendar si collega dopo aver attivato il database."); },
      googleDisconnect: async function () {},
      googleSync: async function () { throw new Error("Google Calendar non è collegato."); },
      googleDelete: async function () {},
      /* Nella demo la foto e' un data URL salvato nella riga stessa: niente server. */
      photoMax: 900,
      uploadPhoto: async function (projectId, blob) { return await new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(blob); }); },
      photoUrls: async function (paths) { var m = {}; paths.forEach(function (p) { m[p] = p; }); return m; },
      removePhotos: async function () {},
      resetDemo: function () { localStorage.removeItem(KEY); localStorage.removeItem(SKEY); db = null; }
    };
  }

  /* --------------------------------------------------------- supabase ---- */
  function supabaseStore() {
    var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey), BUCKET = "crm-files";
    function ok(res) {
      if (res.error) {
        var m = res.error.message || "Errore del server.";
        if (/Invalid login credentials/i.test(m)) m = "Email o password non corretti.";
        throw new Error(m);
      }
      return res.data;
    }
    async function admin(body) {
      var s = (await sb.auth.getSession()).data.session;
      var r = await fetch("/api/crm-users", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s ? s.access_token : "") }, body: JSON.stringify(body) });
      var j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok) throw new Error(j.error || "Gestione accessi non disponibile (HTTP " + r.status + "). Controlla le variabili d'ambiente su Vercel.");
      return j;
    }
    async function cal(body) {
      var s = (await sb.auth.getSession()).data.session;
      var r = await fetch("/api/crm-calendar", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s ? s.access_token : "") }, body: JSON.stringify(body) });
      var j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok) throw new Error(j.error || "Calendario non disponibile (HTTP " + r.status + ").");
      return j;
    }
    return {
      mode: "supabase",
      bookingSlots: function () { return cal({ action: "slots" }); },
      book: function (b) { return cal(Object.assign({ action: "book" }, b)); },
      cancelBooking: function (id) { return cal({ action: "cancel", id: id }); },
      googleStatus: function () { return cal({ action: "google_status" }); },
      googleStart: async function () { return (await cal({ action: "google_start" })).url; },
      googleDisconnect: function () { return cal({ action: "google_disconnect" }); },
      googleSync: async function (id) { return (await cal({ action: "google_sync", id: id })).event; },
      googleDelete: function (gid) { return cal({ action: "google_delete", google_event_id: gid }); },
      session: async function () {
        var s = ok(await sb.auth.getSession()).session;
        if (!s) return null;
        var profile = ok(await sb.from("profiles").select("*").eq("id", s.user.id).maybeSingle());
        return { user: { id: s.user.id, email: s.user.email }, profile: profile || { id: s.user.id, email: s.user.email, role: "pending", full_name: "" } };
      },
      signIn: async function (email, password) { ok(await sb.auth.signInWithPassword({ email: String(email).trim(), password: password })); },
      signOut: async function () { await sb.auth.signOut(); },
      changePassword: async function (pw) { ok(await sb.auth.updateUser({ password: pw })); },
      /* Il cliente non legge direttamente clients e calendar_events, che
         contengono note interne: passa da funzioni che restituiscono solo le
         colonne del portale. Per il team quelle funzioni sono vuote. */
      list: async function (table) {
        var rows = ok(await sb.from(table).select("*").limit(5000)), fn = { clients: "my_client", calendar_events: "my_events" }[table];
        return rows.length || !fn ? rows : ok(await sb.rpc(fn));
      },
      insert: async function (table, row) { return ok(await sb.from(table).insert(row).select().single()); },
      update: async function (table, id, patch) { return ok(await sb.from(table).update(patch).eq("id", id).select().single()); },
      remove: async function (table, id) { ok(await sb.from(table).delete().eq("id", id)); },
      completeClientTask: async function (id, done) { return ok(await sb.rpc("complete_client_task", { task_id: id, is_done: done })); },
      createUser: async function (u) { return (await admin(Object.assign({ action: "create" }, u))).profile; },
      resetPassword: async function (userId, pw) { await admin({ action: "reset", user_id: userId, password: pw }); },
      deleteUser: async function (userId) { await admin({ action: "delete", user_id: userId }); },
      /* Foto: bucket privato, una cartella per progetto. Si vedono solo con
         un link firmato, che Supabase rilascia a chi puo' leggere il file. */
      photoMax: 1600,
      uploadPhoto: async function (projectId, blob) { var path = projectId + "/" + uuid() + ".jpg"; ok(await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" })); return path; },
      photoUrls: async function (paths) { var m = {}; if (!paths.length) return m; ok(await sb.storage.from(BUCKET).createSignedUrls(paths, 86400)).forEach(function (x) { if (x.signedUrl) m[x.path] = x.signedUrl; }); return m; },
      removePhotos: async function (paths) { if (paths.length) ok(await sb.storage.from(BUCKET).remove(paths)); }
    };
  }

  CRM.uuid = uuid;
  CRM.store = live ? supabaseStore() : demoStore();
})();
