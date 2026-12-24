/* Varco CRM — interfaccia.
 * Vanilla JS, nessun build. I dati vengono caricati una volta dopo il login
 * e tenuti in memoria (S.db): ogni vista si ridisegna da li'. Ogni testo che
 * arriva dai dati passa da esc(): leggiamo anche messaggi scritti dai clienti. */
(function () {
  "use strict";
  var CRM = window.CRM, store = CRM.store;
  var app = document.getElementById("app");
  var S = { me: null, db: null, modal: null, urls: {},
    ui: { leadView: "kanban", q: "", fSource: "", fService: "", cService: "", proj: {}, tab: {}, agenda: "tutto", cal: null } };

  /* ------------------------------------------------------------ helper ---- */
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function today() { return CRM.isoDay(0); }
  function parse(d) { var p = String(d).slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function daysTo(d) { return Math.round((parse(d) - parse(today())) / 864e5); }
  function daysSince(tsv) { return Math.max(0, Math.floor((Date.now() - new Date(tsv).getTime()) / 864e5)); }
  function fmtDate(d) { return d ? parse(d).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: parse(d).getFullYear() === new Date().getFullYear() ? undefined : "numeric" }) : ""; }
  function fmtTs(t) { return new Date(t).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) + ", " + new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); }
  function fmtMonth(d) { var s = parse(d).toLocaleDateString("it-IT", { month: "long", year: "numeric" }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function rel(d) { var n = daysTo(d); return n === 0 ? "oggi" : n === 1 ? "domani" : n === -1 ? "ieri" : n > 0 ? "tra " + n + " giorni" : -n + " giorni fa"; }
  function money(v) { return v == null || v === "" ? "" : Number(v).toLocaleString("it-IT", { maximumFractionDigits: 0 }) + " €"; }
  function num(v) { return Number(v).toLocaleString("it-IT", { maximumFractionDigits: 2 }); }
  function svc(id) { return CRM.SERVICES.find(function (s) { return s.id === id; }) || { id: id, label: id, phases: [], metrics: [] }; }
  function stage(id) { return CRM.STAGES.find(function (s) { return s.id === id; }) || { id: id, label: id }; }
  function stageIdx(id) { return CRM.STAGES.findIndex(function (s) { return s.id === id; }); }
  function isOpen(l) { return l.stage !== "vinto" && l.stage !== "perso"; }
  function T(t) { return S.db[t]; }
  function get(t, id) { return T(t).find(function (r) { return r.id === id; }); }
  function by(key) { return function (a, b) { return a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0; }; }
  function chanLabel(l) { var s = CRM.SOURCES[l.source]; if (!s) return ""; var c = s.channels.find(function (x) { return x[0] === l.channel; }); return c ? c[1] : l.channel || ""; }
  function srcBadge(l) { var s = CRM.SOURCES[l.source]; return s ? '<span class="badge src-' + esc(l.source) + '">' + esc(s.label) + (l.channel ? " · " + esc(chanLabel(l).split(" (")[0]) : "") + "</span>" : ""; }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (v === sel ? " selected" : "") + ">" + esc(label) + "</option>"; }
  function field(label, html, cls) { return '<label class="field ' + (cls || "") + '"><span>' + label + "</span>" + html + "</label>"; }
  function input(name, val, extra) { return '<input name="' + name + '" value="' + esc(val == null ? "" : val) + '" ' + (extra || "") + ">"; }
  function empty(text) { return '<p class="empty">' + ico("inbox") + "<span>" + text + "</span></p>"; }
  /* Icone: SVG in linea, tratto 1.75 su griglia 24. Decorative: il nome
     accessibile lo porta sempre il testo o l'aria-label del controllo. */
  var ICONS = {
    grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    funnel: '<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6"/><path d="M18.5 14.8c1.7.8 2.7 2.5 3 5.200"/>',
    checks: '<path d="M4 6.5l1.5 1.5L8 5.5"/><path d="M4 12.5l1.5 1.5L8 11.5"/><path d="M4 18.5l1.5 1.5L8 17.5"/><path d="M12 7h8M12 13h8M12 19h8"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    chart: '<path d="M3 21h18"/><path d="M6 21v-8M12 21V5M18 21V10"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    logout: '<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><path d="M15 16l4-4-4-4M19 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    pencil: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    okc: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
    flag: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 3h5L16 13h5"/>'
  };
  function ico(name) { return '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (ICONS[name] || "") + "</svg>"; }
  function genPassword() { var a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", o = "", r = new Uint32Array(12); crypto.getRandomValues(r); for (var i = 0; i < 12; i++) o += a[r[i] % a.length]; return o; }

  var toastT;
  function toast(msg, bad) { var t = document.getElementById("toast"); t.textContent = msg; t.className = "toast show" + (bad ? " bad" : ""); clearTimeout(toastT); toastT = setTimeout(function () { t.className = "toast"; }, bad ? 6000 : 2600); }

  /* -------------------------------------------------------- mutazioni ---- */
  async function ins(t, row) { var r = await store.insert(t, row); T(t).push(r); return r; }
  async function upd(t, id, patch) { var r = await store.update(t, id, patch); var i = T(t).findIndex(function (x) { return x.id === id; }); if (i >= 0) T(t)[i] = r; return r; }
  async function del(t, id) {
    /* Le righe figlie le cancella il database a cascata; i file delle foto no. */
    var at = T("attachments"), paths = (t === "attachments" ? at.filter(function (a) { return a.id === id; }) : t === "milestones" ? at.filter(function (a) { return a.milestone_id === id; }) : t === "updates" ? at.filter(function (a) { return a.update_id === id; }) : t === "projects" ? at.filter(function (a) { return a.project_id === id; }) : t === "clients" ? at.filter(function (a) { var p = get("projects", a.project_id); return p && p.client_id === id; }) : []).map(function (a) { return a.path; });
    await store.remove(t, id);
    if (paths.length) try { await store.removePhotos(paths); } catch (e) { console.error(e); }
    await loadData();
  }
  async function loadData() {
    var db = {};
    await Promise.all(CRM.TABLES.map(async function (t) { try { db[t] = await store.list(t); } catch (e) { db[t] = []; if (S.me && S.me.role === "staff") toast("Impossibile leggere " + t + ": " + e.message, true); } }));
    S.db = db;
    S.google = { connected: false };
    if (S.me && S.me.role === "staff") { try { S.google = await store.googleStatus(); } catch (e) { S.google = { connected: false, error: e.message }; } }
    await signUrls();
  }
  /* ------------------------------------------------------------- foto ---- */
  async function signUrls() {
    var need = T("attachments").map(function (a) { return a.path; }).filter(function (p) { return !S.urls[p]; });
    if (need.length) try { Object.assign(S.urls, await store.photoUrls(need)); } catch (e) { console.error(e); }
  }
  /* Ridotta nel browser prima dell'invio: una foto da telefono pesa 4-8 MB,
     cosi' ne pesa qualche centinaio di KB e perde i dati EXIF (posizione). */
  async function shrink(file) {
    if (!/^image\//.test(file.type)) throw new Error("\u201c" + file.name + "\u201d non è un'immagine.");
    var bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw new Error("Impossibile leggere \u201c" + file.name + "\u201d: usa una foto JPG o PNG."); }
    var max = store.photoMax, k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error("Conversione della foto non riuscita.")); }, "image/jpeg", 0.82); });
  }
  /* Prima si preparano TUTTE le foto, poi si scrive: se una non si legge
     non resta un messaggio pubblicato a meta'. */
  async function preparePhotos(files) {
    files = Array.prototype.slice.call(files || []);
    if (files.length > 8) throw new Error("Massimo 8 foto per volta.");
    var out = [];
    for (var i = 0; i < files.length; i++) out.push({ blob: await shrink(files[i]), name: String(files[i].name || "foto").slice(0, 120) });
    return out;
  }
  async function addPhotos(photos, link) {
    for (var i = 0; i < photos.length; i++) {
      var path = await store.uploadPhoto(link.project_id, photos[i].blob);
      await ins("attachments", { project_id: link.project_id, milestone_id: link.milestone_id || null, update_id: link.update_id || null, path: path, name: photos[i].name, uploaded_by: S.me.id });
    }
    await signUrls();
  }
  function photosOf(key, id) { return T("attachments").filter(function (a) { return a[key] === id; }).sort(by("created_at")); }
  function thumbs(list) {
    return list.length ? '<div class="thumbs">' + list.map(function (a) { return '<button type="button" class="thumb" data-act="photo" data-id="' + a.id + '" aria-label="Apri la foto ' + esc(a.name) + '"><img src="' + esc(S.urls[a.path] || "") + '" alt="" loading="lazy" width="76" height="76"></button>'; }).join("") + "</div>" : "";
  }
  function filePick(label, attrs) { return '<label class="filebtn"><input type="file" accept="image/*" multiple ' + attrs + "><span>" + label + "</span></label>"; }
  function progress(pid) {
    var ms = T("milestones").filter(function (m) { return m.project_id === pid; });
    if (!ms.length) return 0;
    return Math.round(100 * ms.reduce(function (a, m) { return a + (m.status === "fatto" ? 1 : m.status === "in_corso" ? 0.5 : 0); }, 0) / ms.length);
  }
  function currentPhase(pid) {
    var ms = T("milestones").filter(function (m) { return m.project_id === pid; }).sort(by("position"));
    return ms.find(function (m) { return m.status === "in_corso"; }) || ms.find(function (m) { return m.status === "da_fare"; }) || null;
  }
  async function createProject(clientId, serviceId, title) {
    var s = svc(serviceId);
    var p = await ins("projects", { client_id: clientId, service: serviceId, title: title || s.label, status: "attivo", start_date: today(), due_date: null, reports_included: !!s.recurring, summary: "" });
    for (var i = 0; i < s.phases.length; i++) await ins("milestones", { project_id: p.id, title: s.phases[i], position: i, status: i === 0 ? "in_corso" : "da_fare", due_date: null, done_at: null });
    return p;
  }
  async function setStage(lead, to, reason) {
    if (lead.stage === to) return;
    var from = lead.stage, patch = { stage: to, stage_changed_at: new Date().toISOString(), lost_reason: to === "perso" ? reason || "" : "", lost_from: to === "perso" ? from : null };
    if (!isOpen({ stage: to })) { patch.next_action = ""; patch.next_action_date = null; }
    await upd("leads", lead.id, patch);
    await ins("lead_events", { lead_id: lead.id, kind: "fase", body: "Fase: " + stage(from).label + " → " + stage(to).label + (to === "perso" && reason ? " (" + reason + ")" : ""), author_name: S.me.full_name || S.me.email });
  }

  /* ------------------------------------------------------------ modal ---- */
  var dlg = document.createElement("dialog"); dlg.id = "modal"; document.body.appendChild(dlg);
  /* L'evento close arriva in ritardo: se nel frattempo e' stato aperto un
     altro pannello (salva lead -> riapri la scheda) non va azzerato. */
  function leaveLead() { var m = /^#\/(lead|prospect)\/.+/.exec(location.hash); if (m) history.replaceState(null, "", "#/" + m[1]); }
  dlg.addEventListener("close", function () { if (dlg.open) return; S.modal = null; dlg.innerHTML = ""; leaveLead(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  function openModal(fn, cls) { S.modal = { fn: fn, cls: cls || "" }; drawModal(); if (!dlg.open) dlg.showModal(); }
  function drawModal() { if (!S.modal) return; var y = dlg.scrollTop; dlg.className = S.modal.cls; dlg.innerHTML = '<button class="x" data-act="close" aria-label="Chiudi">' + ico("x") + "</button>" + S.modal.fn(); dlg.scrollTop = y; }
  /* Svuotato alla chiusura: non deve restare nel DOM niente della sessione precedente. */
  function closeModal() { if (dlg.open) dlg.close(); S.modal = null; dlg.innerHTML = ""; leaveLead(); }
  function refresh() { render(); drawModal(); }

  /* ----------------------------------------------------------- router ---- */
  function route() { return location.hash.replace(/^#\/?/, "").split("/").filter(Boolean); }
  window.addEventListener("hashchange", function () { if (!S.me && app.querySelector("form.login-card")) return; /* non ridisegnare il login mentre si scrive */ if (S.modal && route()[0] !== "lead" && route()[0] !== "prospect") closeModal(); render(); window.scrollTo(0, 0); });

  function render() {
    if (!S.me) { app.innerHTML = viewLogin(); return; }
    if (S.me.role === "client") { app.innerHTML = clientShell(); return; }
    if (S.me.role !== "staff") { app.innerHTML = '<div class="login"><div class="login-card"><h1>Accesso in attesa</h1><p class="dim">Il tuo account esiste ma non è ancora stato abilitato. Scrivi al tuo referente Varco.</p><button class="btn ghost" data-act="logout">Esci</button></div></div>'; return; }
    var r = route(), page = r[0] || "panoramica", body;
    if (page === "lead") body = viewLeads();
    else if (page === "prospect") body = viewProspects();
    else if (page === "clienti" && r[1]) body = viewClient(r[1]);
    else if (page === "clienti") body = viewClients();
    else if (page === "scadenze") body = viewAgenda();
    else if (page === "calendario") body = viewCalendar();
    else if (page === "statistiche") body = viewStats();
    else if (page === "impostazioni") body = viewSettings();
    else if (page === "anteprima" && r[1]) body = viewPreview(r[1]);
    else { page = "panoramica"; body = viewDashboard(); }
    var groups = [["", [["panoramica", "Panoramica", "grid"]]], ["Vendite", [["prospect", "Prospect", "target"], ["lead", "Lead", "funnel"]]],
      ["Lavoro", [["clienti", "Clienti", "users"], ["scadenze", "Scadenze", "checks"], ["calendario", "Calendario", "calendar"]]], ["Andamento", [["statistiche", "Statistiche", "chart"], ["impostazioni", "Impostazioni", "sliders"]]]];
    var late = agendaItems().filter(function (i) { return i.date <= today() && i.kind !== "evento"; }).length;
    var who = S.me.full_name || S.me.email || "", logo = '<img src="/assets/logo/logo-crm.svg" alt="Varco CRM" width="176" height="26">';
    app.innerHTML = '<div class="shell"><header class="topbar"><a class="logo" href="#/">' + logo + '</a><button class="icon" data-act="logout" aria-label="Esci" title="Esci">' + ico("logout") + '</button></header><aside class="side"><a class="logo" href="#/">' + logo + '</a><nav aria-label="Sezioni">' +
      groups.map(function (g) { return '<div class="nav-g">' + (g[0] ? '<p class="nav-h">' + g[0] + "</p>" : "") + g[1].map(function (n) { return '<a href="#/' + n[0] + '"' + (page === n[0] || (page === "anteprima" && n[0] === "clienti") ? ' aria-current="page"' : "") + ">" + ico(n[2]) + '<span class="nl">' + n[1] + "</span>" + (n[0] === "scadenze" && late ? '<span class="count" title="In ritardo o in scadenza oggi">' + late + "</span>" : "") + "</a>"; }).join("") + "</div>"; }).join("") +
      '</nav><div class="side-foot"><span class="avatar" aria-hidden="true">' + esc(who.charAt(0).toUpperCase()) + '</span><span class="who"><strong>' + esc(who) + '</strong><span>Team Varco</span></span><button class="icon" data-act="logout" aria-label="Esci" title="Esci">' + ico("logout") + '</button></div></aside><main class="main">' +
      (store.mode === "demo" ? '<div class="demo-bar">Modalità demo — i dati restano solo in questo browser. <a href="#/impostazioni">Come attivarlo davvero</a></div>' : "") + body + "</main></div>";
    if (page === "lead" && r[1] && get("leads", r[1]) && !S.modal) openLead(r[1]);
    if (page === "prospect" && r[1] && get("prospects", r[1]) && !S.modal) openProspect(r[1]);
  }

  /* ------------------------------------------------------------ login ---- */
  function viewLogin() {
    return '<div class="login"><form class="login-card" data-form="login"><img class="logo" src="/assets/logo/logo-crm.svg" alt="Varco CRM" width="243" height="36"><h1>Area riservata</h1>' +
      '<p class="dim">Per il team e per i clienti che seguono il proprio progetto.</p>' +
      field("Email", '<input name="email" type="email" autocomplete="username" required>') + field("Password", '<input name="password" type="password" autocomplete="current-password" required>') +
      '<button class="btn" type="submit">Entra</button>' +
      (store.mode === "demo" ? '<div class="demo-box"><strong>Modalità demo</strong><p>Dati di esempio, salvati solo in questo browser.</p><div class="row"><button type="button" class="btn ghost" data-act="demo" data-as="team">Entra come team</button><button type="button" class="btn ghost" data-act="demo" data-as="cliente">Entra come cliente</button></div></div>' : '<p class="dim small">Password dimenticata? Chiedi al tuo referente Varco di reimpostarla.</p>') +
      "</form></div>";
  }
  async function enter() { var s = await store.session(); S.me = s ? s.profile : null; if (S.me) await loadData(); render(); }

  /* ----------------------------------------------------------- agenda ---- */
  function hm(t) { return t ? String(t).slice(0, 5) : ""; }
  function eventSub(e) { var c = e.client_id && get("clients", e.client_id), l = e.lead_id && get("leads", e.lead_id), k = CRM.EVENT_TYPES.find(function (x) { return x[0] === e.kind; }); return [k ? k[1].split(" /")[0] : "", c ? c.company || c.name : l ? l.name + (l.company ? " · " + l.company : "") : ""].filter(Boolean).join(" · "); }
  /* Tutto cio' che ha una data: quello che il programma sa gia' (follow-up,
     scadenze, fasi, consegne) piu' gli eventi inseriti a mano. Gli eventi a
     mano passati compaiono solo nel calendario (all = true), non tra i ritardi. */
  function agendaItems(all) {
    var out = [];
    T("calendar_events").forEach(function (e) { if (all || e.date >= today()) out.push({ date: e.date, time: hm(e.time), end: hm(e.end_time), kind: "evento", id: e.id, title: e.title, sub: eventSub(e), link: e.link, notes: e.notes }); });
    T("prospects").forEach(function (p) { if (p.status === "inviato" && p.followup_due) out.push({ date: p.followup_due, kind: "prospect", title: "Follow-up outreach", sub: p.company, href: "#/prospect/" + p.id }); });
    T("leads").forEach(function (l) { if (isOpen(l) && l.next_action_date) out.push({ date: l.next_action_date, kind: "lead", title: l.next_action || "Follow-up", sub: l.name + (l.company ? " · " + l.company : ""), href: "#/lead/" + l.id }); });
    T("projects").forEach(function (p) {
      if (p.status !== "attivo") return;
      var c = get("clients", p.client_id) || {}, sub = (c.company || c.name || "") + " · " + p.title, href = "#/clienti/" + p.client_id;
      T("tasks").forEach(function (t) { if (t.project_id === p.id && !t.done && t.due_date) out.push({ date: t.due_date, kind: "task", id: t.id, title: t.title, sub: sub, href: href, side: t.side, pid: p.id }); });
      T("milestones").forEach(function (m) { if (m.project_id === p.id && m.status !== "fatto" && m.due_date) out.push({ date: m.due_date, kind: "fase", title: "Fase: " + m.title, sub: sub, href: href, pid: p.id }); });
      if (p.due_date) out.push({ date: p.due_date, kind: "consegna", title: "Consegna progetto", sub: sub, href: href, pid: p.id });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || "99") < (b.time || "99") ? -1 : (a.time || "99") > (b.time || "99") ? 1 : 0; });
  }
  function agendaRow(i) {
    var late = i.date < today() && i.kind !== "evento";
    if (i.kind === "evento") return '<li class="arow"><span class="dot k-evento"></span><button class="rowbtn" data-act="editEvent" data-id="' + i.id + '"><strong>' + esc(i.title) + '</strong><span class="dim">' + esc(i.sub) + "</span></button>" + (/^https?:\/\//.test(i.link || "") ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(i.link) + '">Apri link</a>' : "") + '<time class="mono">' + fmtDate(i.date) + (i.time ? " · " + i.time : " · " + rel(i.date)) + "</time></li>";
    return '<li class="arow' + (late ? " late" : "") + '">' +
      (i.kind === "task" ? '<input type="checkbox" data-chg="taskDone" data-id="' + i.id + '" aria-label="Segna come fatta">' : '<span class="dot k-' + i.kind + '"></span>') +
      '<a href="' + i.href + '"' + (i.kind === "task" || i.kind === "fase" || i.kind === "consegna" ? ' data-act="goProject" data-pid="' + i.pid + '"' : "") + '><strong>' + esc(i.title) + '</strong><span class="dim">' + esc(i.sub) + "</span></a>" +
      (i.side === "cliente" ? '<span class="badge soft">Attesa dal cliente</span>' : i.kind === "lead" ? '<span class="badge soft">Lead</span>' : i.kind === "prospect" ? '<span class="badge soft">Prospect</span>' : "") +
      '<time class="mono' + (late ? " bad" : "") + '">' + fmtDate(i.date) + " · " + rel(i.date) + "</time></li>";
  }

  /* -------------------------------------------------------- dashboard ---- */
  function viewDashboard() {
    var leads = T("leads"), open = leads.filter(isOpen), won = leads.filter(function (l) { return l.stage === "vinto"; }), lost = leads.filter(function (l) { return l.stage === "perso"; });
    var items = agendaItems(), soon = items.filter(function (i) { return daysTo(i.date) <= 7; });
    var active = T("projects").filter(function (p) { return p.status === "attivo"; });
    var activeClients = new Set(active.map(function (p) { return p.client_id; })).size;
    var pipe = open.reduce(function (a, l) { return a + (Number(l.value) || 0); }, 0);
    var conv = won.length + lost.length ? Math.round(100 * won.length / (won.length + lost.length)) + "%" : "—";
    function kpi(label, value, sub, href, icon) { return '<a class="kpi" href="' + href + '"><span class="kpi-top"><span class="label">' + label + '</span><span class="kpi-ico">' + ico(icon) + '</span></span><strong>' + value + '</strong><span class="dim">' + sub + "</span></a>"; }
    return '<header class="head"><div><h1>Panoramica</h1><p class="dim">' + new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) + '</p></div><button class="btn" data-act="newLead">' + ico("plus") + 'Nuovo lead</button></header>' +
      '<div class="kpis">' + kpi("Lead aperti", open.length, "in trattativa o da sentire", "#/lead", "funnel") + kpi("Valore pipeline", money(pipe) || "0 €", "stima dei lead aperti", "#/lead", "trend") +
      kpi("Conversione", conv, won.length + " vinti · " + lost.length + " persi", "#/statistiche", "okc") + kpi("Clienti attivi", activeClients, active.length + " progetti in corso", "#/clienti", "users") + "</div>" +
      '<div class="grid2"><section class="card"><div class="card-head"><h2>Da fare nei prossimi 7 giorni</h2><a href="#/scadenze">Tutte le scadenze</a></div>' +
      (soon.length ? '<ul class="alist">' + soon.slice(0, 9).map(agendaRow).join("") + "</ul>" : empty("Niente in scadenza: nessun follow-up e nessuna consegna nei prossimi 7 giorni.")) + "</section>" +
      '<section class="card"><div class="card-head"><h2>Lead aperti per fonte</h2><a href="#/statistiche">Statistiche</a></div>' + sourceBars(open) +
      '<div class="card-head sp"><h2>Progetti in corso</h2><a href="#/clienti">Clienti</a></div>' +
      (active.length ? '<ul class="plist">' + active.slice(0, 6).map(function (p) { var c = get("clients", p.client_id) || {}, ph = currentPhase(p.id); return '<li><a href="#/clienti/' + p.client_id + '" data-act="goProject" data-pid="' + p.id + '"><strong>' + esc(c.company || c.name) + '</strong><span class="dim">' + esc(svc(p.service).label) + (ph ? " · " + esc(ph.title) : "") + "</span></a>" + bar(progress(p.id)) + "</li>"; }).join("") + "</ul>" : empty("Nessun progetto attivo.")) +
      "</section></div>";
  }
  function bar(pct) { return '<span class="pbar" role="img" aria-label="Avanzamento ' + pct + '%"><i style="width:' + pct + '%"></i></span><span class="mono pct">' + pct + "%</span>"; }
  function sourceBars(leads) {
    var max = Math.max(1, Math.max.apply(null, Object.keys(CRM.SOURCES).map(function (k) { return leads.filter(function (l) { return l.source === k; }).length; })));
    return '<ul class="hbars">' + Object.keys(CRM.SOURCES).map(function (k) { var n = leads.filter(function (l) { return l.source === k; }).length; return "<li><span>" + CRM.SOURCES[k].label + '</span><span class="track"><i class="src-' + k + '" style="width:' + (100 * n / max) + '%"></i></span><span class="mono">' + n + "</span></li>"; }).join("") + "</ul>";
  }

  /* ------------------------------------------------------------- lead ---- */
  function leadMatch(l) {
    var u = S.ui;
    if (u.fSource && l.source !== u.fSource) return false;
    if (u.fService && (l.services || []).indexOf(u.fService) < 0) return false;
    if (u.q && (l.name + " " + l.company + " " + l.email + " " + l.source_detail).toLowerCase().indexOf(u.q.toLowerCase()) < 0) return false;
    return true;
  }
  function nextLine(l) {
    if (!isOpen(l)) return l.stage === "perso" && l.lost_reason ? '<div class="next dim">Motivo: ' + esc(l.lost_reason) + "</div>" : "";
    if (!l.next_action_date) return '<div class="next warn">Nessun prossimo passo</div>';
    var late = l.next_action_date < today();
    return '<div class="next' + (late ? " bad" : "") + '">' + esc(l.next_action || "Follow-up") + " · " + rel(l.next_action_date) + "</div>";
  }
  function leadCard(l) {
    return '<article class="lcard" draggable="true" tabindex="0" role="button" data-act="openLead" data-id="' + l.id + '"><div class="lcard-top"><strong>' + esc(l.name) + "</strong>" + (l.value ? '<span class="mono">' + money(l.value) + "</span>" : "") + "</div>" +
      (l.company ? '<div class="dim">' + esc(l.company) + "</div>" : "") + '<div class="tags">' + srcBadge(l) + (l.services || []).slice(0, 2).map(function (s) { return '<span class="chip">' + esc(svc(s).label) + "</span>"; }).join("") + ((l.services || []).length > 2 ? '<span class="chip">+' + (l.services.length - 2) + "</span>" : "") + "</div>" + nextLine(l) + "</article>";
  }
  function leadBody() {
    var list = T("leads").filter(leadMatch);
    if (!T("leads").length) return empty('Ancora nessun lead. Aggiungi il primo con "+ Nuovo lead".');
    if (S.ui.leadView === "elenco") {
      return '<div class="tablewrap"><table class="table"><thead><tr><th>Lead</th><th>Fonte</th><th>Servizi</th><th>Fase</th><th>Valore</th><th>Prossimo passo</th></tr></thead><tbody>' +
        list.slice().sort(function (a, b) { return stageIdx(a.stage) - stageIdx(b.stage); }).map(function (l) {
          return '<tr tabindex="0" data-act="openLead" data-id="' + l.id + '"><td><strong>' + esc(l.name) + '</strong><div class="dim">' + esc(l.company) + "</div></td><td>" + srcBadge(l) + "</td><td>" + (l.services || []).map(function (s) { return esc(svc(s).label); }).join(", ") + '</td><td><span class="badge st-' + l.stage + '">' + stage(l.stage).label + '</span></td><td class="mono">' + money(l.value) + "</td><td>" + nextLine(l) + "</td></tr>";
        }).join("") + "</tbody></table></div>" + (list.length ? "" : empty("Nessun lead corrisponde ai filtri."));
    }
    return '<div class="board">' + CRM.STAGES.map(function (st) {
      var col = list.filter(function (l) { return l.stage === st.id; }).sort(function (a, b) { return (a.next_action_date || "9999") < (b.next_action_date || "9999") ? -1 : 1; });
      var sum = col.reduce(function (a, l) { return a + (Number(l.value) || 0); }, 0);
      return '<section class="col" data-stage="' + st.id + '"><header><h2>' + st.label + '</h2><span class="mono">' + col.length + (sum ? " · " + money(sum) : "") + '</span></header><div class="col-body">' + col.map(leadCard).join("") + "</div></section>";
    }).join("") + "</div>";
  }
  function viewLeads() {
    var u = S.ui;
    return '<header class="head"><div><h1>Lead</h1><p class="dim">Dal primo contatto alla firma: trascina le schede tra le fasi.</p></div><div class="row"><button class="btn ghost" data-act="csv">Esporta CSV</button><button class="btn" data-act="newLead">' + ico("plus") + 'Nuovo lead</button></div></header>' +
      '<div class="toolbar"><input type="search" placeholder="Cerca nome, azienda, campagna…" value="' + esc(u.q) + '" data-inp="q" aria-label="Cerca lead">' +
      '<select data-chg="fSource" aria-label="Filtra per fonte">' + opt("", "Tutte le fonti", u.fSource) + Object.keys(CRM.SOURCES).map(function (k) { return opt(k, CRM.SOURCES[k].label, u.fSource); }).join("") + "</select>" +
      '<select data-chg="fService" aria-label="Filtra per servizio">' + opt("", "Tutti i servizi", u.fService) + CRM.SERVICES.map(function (s) { return opt(s.id, s.label, u.fService); }).join("") + "</select>" +
      '<div class="seg" role="group" aria-label="Vista"><button data-act="leadView" data-v="kanban" aria-pressed="' + (u.leadView === "kanban") + '">Funnel</button><button data-act="leadView" data-v="elenco" aria-pressed="' + (u.leadView === "elenco") + '">Elenco</button></div></div>' +
      '<div id="leadBody">' + leadBody() + "</div>";
  }
  function openLead(id) { openModal(function () { return leadDetail(id); }, "drawer"); if (route()[1] !== id) history.replaceState(null, "", "#/lead/" + id); }
  function leadDetail(id) {
    var l = get("leads", id); if (!l) return "<p>Lead non trovato.</p>";
    var src = CRM.SOURCES[l.source] || { label: "" }, idx = stageIdx(l.stage);
    var ev = T("lead_events").filter(function (e) { return e.lead_id === id; }).sort(by("created_at")).reverse();
    var wa = l.phone ? "https://wa.me/" + l.phone.replace(/[^\d]/g, "") : "";
    return '<header class="d-head"><h2>' + esc(l.name) + '</h2><p class="dim">' + esc(l.company) + "</p>" +
      '<div class="row wrap">' + (l.phone ? '<a class="btn ghost sm" href="tel:' + esc(l.phone) + '">Chiama</a><a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(wa) + '">WhatsApp</a>' : "") + (l.email ? '<a class="btn ghost sm" href="mailto:' + esc(l.email) + '">Email</a>' : "") + '<button class="btn ghost sm" data-act="editLead" data-id="' + id + '">Modifica</button></div></header>' +
      '<section><h3>Fase del funnel</h3><div class="steps">' + CRM.STAGES.map(function (st, i) { return '<button data-act="stage" data-id="' + id + '" data-to="' + st.id + '" class="' + (st.id === l.stage ? "on " : i < idx && isOpen(l) || (l.stage === "vinto" && i < 6) ? "past " : "") + "s-" + st.id + '">' + st.label + "</button>"; }).join("") + "</div>" +
      '<p class="dim small">In questa fase da ' + daysSince(l.stage_changed_at) + " giorni · creato il " + fmtDate(l.created_at) + (l.stage === "perso" && l.lost_reason ? " · perso per: " + esc(l.lost_reason) : "") + "</p>" +
      (l.client_id && get("clients", l.client_id) ? '<a class="btn sm" href="#/clienti/' + l.client_id + '">Apri la scheda cliente</a>' : l.stage === "vinto" || isOpen(l) ? '<button class="btn sm" data-act="convert" data-id="' + id + '">Converti in cliente</button>' : "") + "</section>" +
      '<section><h3>Da dove arriva</h3><dl class="dl"><dt>Fonte</dt><dd>' + srcBadge(l) + "</dd>" + (l.source_detail ? "<dt>" + esc(src.detail || "Dettaglio") + "</dt><dd>" + esc(l.source_detail) + "</dd>" : "") +
      "<dt>Interessato a</dt><dd>" + ((l.services || []).map(function (s) { return '<span class="chip">' + esc(svc(s).label) + "</span>"; }).join(" ") || "—") + "</dd><dt>Valore stimato</dt><dd class=\"mono\">" + (money(l.value) || "—") + "</dd>" + (l.notes ? "<dt>Note</dt><dd>" + esc(l.notes) + "</dd>" : "") + "</dl></section>" +
      (isOpen(l) ? '<section><h3>Prossimo passo</h3><form class="inline" data-form="next" data-id="' + id + '">' + input("next_action", l.next_action, 'placeholder="Es. richiamare, inviare preventivo" aria-label="Prossimo passo"') + input("next_action_date", l.next_action_date, 'type="date" aria-label="Quando"') + '<button class="btn sm">Salva</button></form></section>' : "") +
      '<section><h3>Cronologia</h3><form class="composer" data-form="event" data-id="' + id + '"><select name="kind" aria-label="Tipo di attività">' + CRM.EVENT_KINDS.map(function (k) { return opt(k[0], k[1], "nota"); }).join("") + '</select><textarea name="body" rows="2" required placeholder="Cosa è successo? Cosa vi siete detti?" aria-label="Testo dell\'attività"></textarea><button class="btn sm">Aggiungi</button></form>' +
      (ev.length ? '<ol class="timeline">' + ev.map(function (e) { var k = CRM.EVENT_KINDS.find(function (x) { return x[0] === e.kind; }); return '<li class="ev-' + esc(e.kind) + '"><div class="ev-meta"><span class="label">' + (k ? k[1] : "Cambio fase") + '</span><time class="dim">' + fmtTs(e.created_at) + "</time></div><p>" + esc(e.body) + "</p></li>"; }).join("") + "</ol>" : empty("Ancora nessuna attività registrata.")) + "</section>" +
      '<footer class="d-foot"><button class="link bad" data-act="delLead" data-id="' + id + '">Elimina lead</button></footer>';
  }
  function leadForm(l) {
    l = l || { source: "ads", channel: "meta", services: [] };
    var src = CRM.SOURCES[l.source];
    return "<h2>" + (l.id ? "Modifica lead" : "Nuovo lead") + '</h2><form class="form" data-form="lead" data-id="' + (l.id || "") + '">' +
      '<div class="g2">' + field("Nome e cognome *", input("name", l.name, "required")) + field("Azienda", input("company", l.company)) + field("Email", input("email", l.email, 'type="email"')) + field("Telefono", input("phone", l.phone, 'type="tel"')) + "</div>" +
      '<fieldset><legend>Da dove arriva *</legend><div class="seg big">' + Object.keys(CRM.SOURCES).map(function (k) { return '<label><input type="radio" name="source" value="' + k + '" data-chg="srcPick"' + (k === l.source ? " checked" : "") + "><span>" + CRM.SOURCES[k].label + "</span></label>"; }).join("") + "</div>" +
      '<div class="g2">' + field(l.source === "organico" ? "Quale canale" : l.source === "ads" ? "Piattaforma" : "Tipo", '<select name="channel">' + src.channels.map(function (c) { return opt(c[0], c[1], l.channel); }).join("") + "</select>") + field(esc(src.detail), input("source_detail", l.source_detail)) + "</div></fieldset>" +
      '<fieldset><legend>Servizi di interesse</legend><div class="checks">' + CRM.SERVICES.map(function (s) { return '<label><input type="checkbox" name="services" value="' + s.id + '"' + ((l.services || []).indexOf(s.id) >= 0 ? " checked" : "") + "><span>" + s.label + "</span></label>"; }).join("") + "</div></fieldset>" +
      '<div class="g3">' + field("Valore stimato (€)", input("value", l.value, 'type="number" min="0" step="50"')) + field("Prossimo passo", input("next_action", l.next_action, 'placeholder="Es. prima chiamata"')) + field("Entro il", input("next_action_date", l.next_action_date, 'type="date"')) + "</div>" +
      field("Note", '<textarea name="notes" rows="3">' + esc(l.notes) + "</textarea>") + '<div class="actions"><button type="button" class="btn ghost" data-act="close">Annulla</button><button class="btn">' + (l.id ? "Salva" : "Aggiungi lead") + "</button></div></form>";
  }

  /* ---------------------------------------------------------- clienti ---- */
  /* --------------------------------------------------------- prospect ---- */
  function pStage(id) { var x = CRM.PROSPECT_STAGES.find(function (s) { return s[0] === id; }); return x ? x[1] : id; }
  function outLabel(id) { var x = CRM.OUT_CHANNELS.find(function (s) { return s[0] === id; }); return x ? x[1] : id; }
  function handle(v) { return String(v || "").trim().replace(/^https?:\/\/(www\.|m\.)?(instagram|facebook|linkedin)\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, ""); }
  function siteUrl(v) { v = String(v || "").trim(); return !v ? "" : /^https?:\/\//i.test(v) ? v : "https://" + v; }
  /* Il link apre il canale gia' puntato sul destinatario, col testo quando il
     canale lo consente. Non spedisce niente: premere invio resta a una persona. */
  function channelLink(p, text) {
    var e = encodeURIComponent, h;
    switch (p.channel) {
      case "email": return p.email ? "mailto:" + e(p.email).replace(/%40/g, "@") + "?subject=" + e("Un video per " + p.company) + "&body=" + e(text) : "";
      case "instagram": h = handle(p.instagram); return h ? "https://ig.me/m/" + e(h) : "";
      case "facebook": h = handle(p.facebook); return h ? "https://m.me/" + e(h) : "";
      case "linkedin": return /^https:\/\//i.test(p.linkedin || "") ? p.linkedin : handle(p.linkedin) ? "https://www.linkedin.com/company/" + e(handle(p.linkedin)) : "";
      case "whatsapp": h = String(p.phone || "").replace(/[^\d]/g, ""); return h ? "https://wa.me/" + h + "?text=" + e(text) : "";
      case "telefono": return p.phone ? "tel:" + String(p.phone).replace(/[^\d+]/g, "") : "";
    }
    return "";
  }
  function fullText(p, which) { var t = which === "followup" ? p.followup_message : p.message; return (t || "") + (which !== "followup" && p.video_url && (t || "").indexOf(p.video_url) < 0 ? "\n\n" + p.video_url : ""); }
  function prospectMatch(p) {
    var u = S.ui;
    if (u.pStatus && p.status !== u.pStatus) return false;
    if (u.pService && (p.services || []).indexOf(u.pService) < 0) return false;
    if (u.pScore && !((p.score || 0) >= +u.pScore)) return false;
    if (u.pAds && (u.pAds === "si" ? p.ads_active !== true : p.ads_active !== false)) return false;
    if (u.pSite && (u.pSite === "si" ? p.has_site !== true : p.has_site !== false)) return false;
    if (u.pq && (p.company + " " + p.sector + " " + p.city + " " + p.province + " " + p.region + " " + p.contact_name).toLowerCase().indexOf(u.pq.toLowerCase()) < 0) return false;
    return true;
  }
  function prospectRows() {
    var order = CRM.PROSPECT_STAGES.map(function (s) { return s[0]; }), list = T("prospects").filter(prospectMatch).sort(function (a, b) { return order.indexOf(a.status) - order.indexOf(b.status) || (b.score || 0) - (a.score || 0) || a.company.localeCompare(b.company); }), total = list.length; list = list.slice(0, 300);
    if (!T("prospects").length) return empty('Ancora nessun prospect. Aggiungine uno a mano o importa la lista preparata dall\'agente di ricerca con "Importa".');
    if (!list.length) return empty("Nessun prospect corrisponde ai filtri.");
    return '<div class="tablewrap"><table class="table"><thead><tr><th>Azienda</th><th>Punti</th><th>Servizi</th><th>Sito · Social · Ads</th><th>Video</th><th>Stato</th><th>Follow-up</th></tr></thead><tbody>' + list.map(function (p) {
      var late = p.status === "inviato" && p.followup_due && p.followup_due <= today();
      return '<tr tabindex="0" data-act="openProspect" data-id="' + p.id + '"><td><strong>' + esc(p.company) + '</strong><div class="dim">' + esc([p.sector, p.city + (p.province ? " (" + p.province + ")" : "")].filter(Boolean).join(" · ")) + '</div></td><td class="mono">' + (p.score ? p.score + "/5" : '<span class="dim">—</span>') + "</td><td>" + (p.services || []).map(function (x) { return '<span class="chip">' + esc(svc(x).label) + "</span>"; }).join(" ") + '</td><td class="small">' + digitalLine(p) + "</td><td>" + (p.video_url ? "Sì" : '<span class="dim">—</span>') + '</td><td><span class="badge ps-' + esc(p.status) + '">' + esc(pStage(p.status)) + '</span></td><td class="mono' + (late ? " bad" : "") + '">' + (p.status === "inviato" && p.followup_due ? fmtDate(p.followup_due) + " · " + rel(p.followup_due) : "") + "</td></tr>";
    }).join("") + "</tbody></table></div>" + (total > list.length ? '<p class="dim small sp">Mostrati i primi ' + list.length + " di " + total + ": restringi con ricerca e filtri.</p>" : "");
  }
  function yn(v, yes, no) { return v === true ? yes : v === false ? no : '<span class="dim">?</span>'; }
  function bestSocial(p) { var best = null; CRM.SOCIALS.forEach(function (s) { var x = (p.social || {})[s[0]]; if (x && (x.level || 0) > 0 && (!best || (x.level || 0) > best.level || ((x.level || 0) === best.level && (x.followers || 0) > (best.followers || 0)))) best = { name: s[1], level: x.level || 0, followers: x.followers }; }); return best; }
  function digitalLine(p) {
    var b = bestSocial(p), any = p.has_site != null || p.ads_active != null || Object.keys(p.social || {}).length;
    if (!any) return '<span class="dim">non analizzato</span>';
    return "Sito " + yn(p.has_site, "sì", "<strong>no</strong>") + " · " + (b ? esc(b.name) + " " + b.level + "/3" : "social <strong>no</strong>") + " · Ads " + yn(p.ads_active, "sì", "no");
  }
  /* Quanti prospect ha ogni servizio: serve a non concentrare tutto su due o
     tre servizi, visto che l'obiettivo e' un caso studio per ciascuno. */
  function coverage() {
    var all = T("prospects").filter(function (p) { return p.status !== "scartato"; }), max = 1;
    var rows = CRM.SERVICES.map(function (s) { var a = all.filter(function (p) { return (p.services || [])[0] === s.id; }).length, b = all.filter(function (p) { return (p.services || []).indexOf(s.id) > 0; }).length; max = Math.max(max, a + b); return { s: s, a: a, b: b }; });
    return '<details class="card cov"' + (S.ui.pCov ? " open" : "") + '><summary data-act="pCov">Copertura per servizio <span class="dim small">— quanti prospect ha ogni servizio come scelta principale (pieno) o secondaria (chiaro)</span></summary><ul class="hbars wide">' + rows.map(function (r) { return '<li><button class="link" data-act="pSvc" data-v="' + r.s.id + '">' + esc(r.s.label) + '</button><span class="track"><i style="width:' + Math.round(100 * r.a / max) + '%"></i><i class="sec" style="width:' + Math.round(100 * r.b / max) + '%"></i></span><span class="mono">' + r.a + (r.b ? " + " + r.b : "") + "</span></li>"; }).join("") + "</ul></details>";
  }
  function digitalBlock(p) {
    var any = p.has_site != null || p.ads_active != null || p.google_reviews != null || Object.keys(p.social || {}).length || p.score;
    if (!any) return "";
    var soc = CRM.SOCIALS.map(function (s) { var x = (p.social || {})[s[0]]; if (!x) return ""; return "<li><span>" + s[1] + "</span><span>" + esc(CRM.SOCIAL_LEVELS[x.level || 0] || "") + (x.followers != null ? " · " + Number(x.followers).toLocaleString("it-IT") + " follower" : "") + (x.last_post ? " · ultimo post " + fmtDate(x.last_post) : "") + "</span></li>"; }).join("");
    var fit = Object.keys(p.service_fit || {}).filter(function (k) { return CRM.SERVICES.some(function (s) { return s.id === k; }); }).sort(function (a, b) { return p.service_fit[b] - p.service_fit[a]; });
    return '<section><h3>Scheda digitale' + (p.checked_at ? ' <span class="dim">· verificata il ' + fmtDate(p.checked_at) + "</span>" : "") + '</h3><ul class="dl2">' +
      (p.score ? "<li><span>Punteggio</span><span><strong>" + p.score + "/5</strong></span></li>" : "") +
      "<li><span>Sito</span><span>" + yn(p.has_site, "Sì", "No") + (p.site_notes ? " · " + esc(p.site_notes) : "") + "</span></li>" + soc +
      "<li><span>Inserzioni Meta</span><span>" + yn(p.ads_active, "Attive" + (p.ads_count ? " (" + p.ads_count + ")" : ""), "Nessuna attiva") + "</span></li>" +
      (p.google_reviews != null ? "<li><span>Google</span><span>" + p.google_reviews + " recensioni" + (p.google_rating ? " · " + String(p.google_rating).replace(".", ",") + " stelle" : "") + "</span></li>" : "") + "</ul>" +
      (fit.length ? '<p class="label sp">Quanto è adatto a ogni servizio</p><div class="tags">' + fit.map(function (k) { return '<span class="chip">' + esc(svc(k).label) + " " + p.service_fit[k] + "/5</span>"; }).join("") + "</div>" : "") + "</section>";
  }
  function viewProspects() {
    var u = S.ui, all = T("prospects"), n = function (st) { return all.filter(function (p) { return p.status === st; }).length; };
    var sent = all.filter(function (p) { return p.sent_at; }).length, due = all.filter(function (p) { return p.status === "inviato" && p.followup_due && p.followup_due <= today(); }).length;
    function kpi(label, value, sub, st) { return '<button class="kpi" data-act="pStatus" data-v="' + st + '"><span class="label">' + label + "</span><strong>" + value + '</strong><span class="dim">' + sub + "</span></button>"; }
    return '<header class="head"><div><h1>Prospect</h1><p class="dim">Aziende da contattare con un video su misura. Il CRM prepara messaggio e canale: l\'invio lo fa sempre una persona, dal proprio account.</p></div><div class="row wrap"><button class="btn ghost" data-act="pImport">Importa</button><button class="btn" data-act="newProspect">' + ico("plus") + 'Nuovo prospect</button></div></header>' +
      '<div class="kpis">' + kpi("Da rivedere", n("revisione"), "video e messaggio da approvare", "revisione") + kpi("Pronti da inviare", n("pronto"), "approvati, in attesa di invio", "pronto") + kpi("Follow-up da fare", due, "inviati, senza risposta", "inviato") + kpi("Risposte", n("risposta"), sent ? Math.round(100 * n("risposta") / sent) + "% dei " + sent + " inviati" : "ancora nessun invio", "risposta") + "</div>" +
      '<div class="toolbar"><input type="search" placeholder="Cerca azienda, settore, città…" value="' + esc(u.pq || "") + '" data-inp="pq" aria-label="Cerca prospect">' +
      '<select data-chg="pStatusSel" aria-label="Filtra per stato">' + opt("", "Tutti gli stati", u.pStatus || "") + CRM.PROSPECT_STAGES.map(function (s) { return opt(s[0], s[1] + " (" + n(s[0]) + ")", u.pStatus || ""); }).join("") + "</select>" +
      '<select data-chg="pService" aria-label="Filtra per servizio">' + opt("", "Tutti i servizi", u.pService || "") + CRM.SERVICES.map(function (x) { return opt(x.id, x.label, u.pService || ""); }).join("") + "</select>" +
      '<select data-chg="pFilter" data-k="pScore" aria-label="Punteggio minimo">' + opt("", "Ogni punteggio", u.pScore || "") + [5, 4, 3].map(function (n) { return opt(String(n), "Da " + n + " in su", u.pScore || ""); }).join("") + "</select>" +
      '<select data-chg="pFilter" data-k="pSite" aria-label="Sito">' + opt("", "Sito: tutti", u.pSite || "") + opt("no", "Senza sito", u.pSite || "") + opt("si", "Con sito", u.pSite || "") + "</select>" +
      '<select data-chg="pFilter" data-k="pAds" aria-label="Inserzioni">' + opt("", "Ads: tutti", u.pAds || "") + opt("no", "Non fa ads", u.pAds || "") + opt("si", "Fa ads", u.pAds || "") + "</select></div>" + coverage() + '<div id="prospectBody">' + prospectRows() + "</div>";
  }
  function openProspect(id) { openModal(function () { return prospectDetail(id); }, "drawer"); if (route()[1] !== id) history.replaceState(null, "", "#/prospect/" + id); }
  function prospectDetail(id) {
    var p = get("prospects", id); if (!p) return "<p>Prospect non trovato.</p>";
    var site = siteUrl(p.website), st = p.status, canSend = st === "pronto" || st === "inviato" || st === "followup";
    var which = st === "inviato" ? "followup" : "message", link = channelLink(p, fullText(p, which)), lead = p.lead_id && get("leads", p.lead_id);
    var contacts = [p.contact_name, p.email, p.phone, p.instagram && "IG " + p.instagram, p.facebook && "FB " + p.facebook, p.linkedin && "LinkedIn"].filter(Boolean).map(esc).join(" · ");
    var sendBox = "";
    if (canSend) {
      sendBox = '<section class="sendbox"><h3>' + (st === "pronto" ? "Invio" : st === "inviato" ? "Follow-up" : "Dopo il follow-up") + "</h3>" +
        (st === "pronto" ? '<p class="dim small">Copia il testo, apri il canale e invia tu. Poi segna come inviato: il follow-up entra da solo nel calendario.</p>' : st === "inviato" ? '<p class="small">Inviato il ' + fmtDate(p.sent_at) + '. Follow-up previsto per il <input type="date" class="inl" value="' + esc(p.followup_due || "") + '" data-chg="pDue" data-id="' + id + '" aria-label="Data del follow-up"></p>' : '<p class="small">Follow-up inviato il ' + fmtDate(p.followup_sent_at) + ". Se non risponde, resta la telefonata.</p>") +
        '<div class="row wrap">' + (st !== "followup" ? '<button class="btn ghost sm" data-act="pCopy" data-id="' + id + '" data-which="' + which + '">Copia ' + (which === "followup" ? "il follow-up" : "il messaggio") + "</button>" + (link ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(link) + '">Apri ' + esc(outLabel(p.channel)) + "</a>" : '<span class="dim small">Manca il recapito per ' + esc(outLabel(p.channel)) + ": aggiungilo da Modifica.</span>") : (p.phone ? '<a class="btn ghost sm" href="tel:' + esc(String(p.phone).replace(/[^\d+]/g, "")) + '">Chiama</a>' : "")) +
        (st === "pronto" ? '<button class="btn sm" data-act="pSent" data-id="' + id + '">Segna come inviato</button>' : st === "inviato" ? '<button class="btn sm" data-act="pFollowSent" data-id="' + id + '">Segna follow-up inviato</button>' : "") +
        (st !== "pronto" ? '<button class="btn sm" data-act="pReplied" data-id="' + id + '">Ha risposto → crea lead</button>' : "") + "</div></section>";
    }
    return '<header class="d-head"><h2>' + esc(p.company) + '</h2><p class="dim">' + esc([p.sector, p.city].filter(Boolean).join(" · ")) + "</p>" + (contacts ? '<p class="small">' + contacts + "</p>" : "") +
      '<div class="row wrap">' + (site ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(site) + '">Apri il sito</a>' : "") + (p.video_url && /^https?:\/\//.test(p.video_url) ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(p.video_url) + '">Guarda il video</a>' : "") + '<button class="btn ghost sm" data-act="editProspect" data-id="' + id + '">Modifica</button><button class="btn ghost sm" data-act="pBrief" data-id="' + id + '">Copia scheda per il video</button></div></header>' +
      '<section><h3>Stato</h3><div class="steps">' + CRM.PROSPECT_STAGES.map(function (x) { return '<button data-act="pStage" data-id="' + id + '" data-to="' + x[0] + '" class="' + (x[0] === st ? "on s-" + (st === "risposta" ? "vinto" : st === "scartato" ? "perso" : st) : "") + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      (lead ? '<a class="btn sm" href="#/lead/' + lead.id + '">Apri il lead</a>' : "") + (st === "scartato" && p.discard_reason ? '<p class="dim small">Motivo: ' + esc(p.discard_reason) + "</p>" : "") + "</section>" + sendBox +
      digitalBlock(p) + '<section><h3>Cosa abbiamo trovato</h3>' + (p.research ? '<p class="pre">' + esc(p.research) + "</p>" : '<p class="dim small">Nessuna ricerca ancora.</p>') + (p.angle ? '<p class="angle"><span class="label">Aggancio</span>' + esc(p.angle) + "</p>" : "") +
      '<div class="tags">' + (p.services || []).map(function (x) { return '<span class="chip">' + esc(svc(x).label) + "</span>"; }).join("") + "</div>" + (p.video_url ? "" : '<p class="dim small sp">Nessun video collegato: incolla il link da Modifica.</p>') + "</section>" +
      '<section><h3>Messaggio</h3><form class="form tight" data-form="pMsg" data-id="' + id + '">' + field("Primo messaggio — via " + esc(outLabel(p.channel)), '<textarea name="message" rows="7" placeholder="Il testo che accompagna il video.">' + esc(p.message) + "</textarea>") + field("Follow-up (qualcosa di nuovo, solo per loro)", '<textarea name="followup_message" rows="4">' + esc(p.followup_message) + "</textarea>") +
      '<div class="actions"><button class="btn ghost sm" name="go" value="save">Salva</button>' + (st === "trovato" ? '<button class="btn sm" name="go" value="review">Salva e manda in revisione</button>' : st === "revisione" ? '<button class="btn sm" name="go" value="approve">Approva</button>' : "") + "</div></form></section>" +
      (p.notes ? "<section><h3>Note</h3><p class=\"pre\">" + esc(p.notes) + "</p></section>" : "") +
      '<footer class="d-foot row between">' + (st !== "scartato" && st !== "risposta" ? '<button class="link" data-act="pDiscard" data-id="' + id + '">Scarta</button>' : "<span></span>") + '<button class="link bad" data-act="delProspect" data-id="' + id + '">Elimina</button></footer>';
  }
  function prospectForm(p) {
    p = p || { channel: "email", services: [] };
    return simpleForm(p.id ? "Modifica prospect" : "Nuovo prospect", "prospect", p.id, '<div class="g2">' + field("Azienda *", input("company", p.company, "required")) + field("Sito", input("website", p.website, 'placeholder="esempio.it"')) + field("Settore", input("sector", p.sector)) + field("Città", input("city", p.city)) + field("Provincia (sigla)", input("province", p.province, 'maxlength="4" placeholder="CN"')) + field("Punteggio (1–5)", input("score", p.score, 'type="number" min="1" max="5"')) + field("Referente", input("contact_name", p.contact_name)) + field("Telefono", input("phone", p.phone, 'type="tel"')) + field("Email", input("email", p.email, 'type="email"')) + field("Instagram", input("instagram", p.instagram, 'placeholder="@profilo"')) + field("Facebook", input("facebook", p.facebook, 'placeholder="nome della pagina"')) + field("LinkedIn", input("linkedin", p.linkedin, 'placeholder="https://www.linkedin.com/company/…"')) + "</div>" +
      '<fieldset><legend>Servizi che potrebbero servirgli</legend><div class="checks">' + CRM.SERVICES.map(function (x) { return '<label><input type="checkbox" name="services" value="' + x.id + '"' + ((p.services || []).indexOf(x.id) >= 0 ? " checked" : "") + "><span>" + x.label + "</span></label>"; }).join("") + "</div></fieldset>" +
      '<div class="g2">' + field("Canale per contattarli", '<select name="channel">' + CRM.OUT_CHANNELS.map(function (c) { return opt(c[0], c[1], p.channel); }).join("") + "</select>") + field("Link al video", input("video_url", p.video_url, 'type="url" placeholder="https://"')) + "</div>" +
      field("Cosa abbiamo trovato", '<textarea name="research" rows="4">' + esc(p.research) + "</textarea>") + field("Aggancio: perché proprio loro", input("angle", p.angle)) + field("Note interne", '<textarea name="notes" rows="2">' + esc(p.notes) + "</textarea>"));
  }
  function importForm() {
    return simpleForm("Importa prospect", "pImport", "", '<p class="dim">Incolla qui la lista prodotta dall\'agente di ricerca (formato JSON, descritto in <code>prompts/prospect-ricerca.md</code>) oppure scegli il file. Le aziende già presenti vengono saltate.</p>' + filePick("Scegli un file .json", 'data-chg="pFile" accept=".json,application/json" aria-label="File JSON"').replace('accept="image/*" multiple ', "") +
      field("Lista in JSON", '<textarea name="json" rows="10" required placeholder=\'[{"company": "Nome azienda", "website": "esempio.it", "services": ["seo"], "channel": "email", "research": "…"}]\'></textarea>'), "Importa");
  }
  async function setProspect(id, patch) { return upd("prospects", id, patch); }

  function viewClients() {
    var u = S.ui, projects = T("projects");
    var clients = T("clients").filter(function (c) { return !u.cService || projects.some(function (p) { return p.client_id === c.id && p.service === u.cService; }); }).sort(function (a, b) { return (a.company || a.name).localeCompare(b.company || b.name); });
    var chips = '<button data-act="cService" data-v="" aria-pressed="' + !u.cService + '">Tutti <span class="mono">' + T("clients").length + "</span></button>" + CRM.SERVICES.map(function (s) {
      var n = new Set(projects.filter(function (p) { return p.service === s.id; }).map(function (p) { return p.client_id; })).size;
      return '<button data-act="cService" data-v="' + s.id + '" aria-pressed="' + (u.cService === s.id) + '"' + (n ? "" : ' class="zero"') + ">" + s.label + ' <span class="mono">' + n + "</span></button>";
    }).join("");
    return '<header class="head"><div><h1>Clienti</h1><p class="dim">Divisi per servizio: ogni servizio attivo è un progetto con le sue fasi.</p></div><button class="btn" data-act="newClient">' + ico("plus") + 'Nuovo cliente</button></header><div class="filterchips">' + chips + "</div>" +
      (clients.length ? '<div class="cgrid">' + clients.map(function (c) {
        var ps = projects.filter(function (p) { return p.client_id === c.id && (!u.cService || p.service === u.cService); });
        return '<div class="ccard"><a class="cmain" href="#/clienti/' + c.id + '"><h2>' + esc(c.company || c.name) + '</h2><p class="dim">' + esc(c.company ? c.name : c.email) + "</p>" +
          (ps.length ? "<ul>" + ps.map(function (p) { var ph = currentPhase(p.id); return '<li><div class="pl-top"><span>' + esc(svc(p.service).label) + '</span><span class="dim">' + (p.status === "completato" ? "Completato" : p.status === "in_pausa" ? "In pausa" : ph ? esc(ph.title) : "") + "</span></div>" + bar(progress(p.id)) + "</li>"; }).join("") + "</ul>" : '<p class="dim small">Nessun progetto ancora.</p>') + "</a>" + clientLinks(c, ps.map(function (p) { return p.service; })) + "</div>";
      }).join("") + "</div>" : empty(T("clients").length ? "Nessun cliente con questo servizio." : "Ancora nessun cliente. Converti un lead vinto oppure aggiungine uno a mano."));
  }
  /* Link del cliente. Accetta l'indirizzo intero oppure, per i social, il solo
     nome del profilo; restituisce sempre un http(s) o stringa vuota. */
  function linkUrl(def, v) {
    v = String(v || "").trim(); if (!v) return "";
    if (!/^https?:\/\//i.test(v)) v = def[2] && (v.charAt(0) === "@" || !/\/|^www\./i.test(v)) ? def[2] + encodeURIComponent(v.replace(/^@/, "")) : "https://" + v;
    try { var u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.indexOf(".") > 0 ? u.href : ""; } catch (e) { return ""; }
  }
  function clientLinks(c, services) {
    var l = c.links || {}, defs = CRM.CLIENT_LINKS.filter(function (d) { return linkUrl(d, l[d[0]]); });
    if (services) defs.sort(function (a, b) { var r = function (d) { return d[3].some(function (s) { return services.indexOf(s) >= 0; }) ? 0 : 1; }; return r(a) - r(b); });
    return defs.length ? '<div class="clinks">' + defs.map(function (d) { return '<a href="' + esc(linkUrl(d, l[d[0]])) + '" target="_blank" rel="noopener noreferrer">' + d[1] + " ↗</a>"; }).join("") + "</div>" : "";
  }
  function projTabs(pid) { return [["avanzamento", "Avanzamento"], ["scadenze", "Scadenze"], ["aggiornamenti", "Aggiornamenti"], ["report", "Report"]].map(function (t) { return '<button role="tab" data-act="tab" data-pid="' + pid + '" data-v="' + t[0] + '" aria-selected="' + ((S.ui.tab[pid] || "avanzamento") === t[0]) + '">' + t[1] + tabCount(pid, t[0]) + "</button>"; }).join(""); }
  function tabCount(pid, t) {
    var n = t === "scadenze" ? T("tasks").filter(function (x) { return x.project_id === pid && !x.done; }).length : 0;
    return n ? ' <span class="count">' + n + "</span>" : "";
  }
  function viewClient(id) {
    var c = get("clients", id); if (!c) return empty("Cliente non trovato.") + '<a class="back" href="#/clienti">' + ico("back") + "Clienti</a>";
    var ps = T("projects").filter(function (p) { return p.client_id === id; }).sort(by("created_at"));
    var sel = ps.find(function (p) { return p.id === S.ui.proj[id]; }) || ps[0];
    var acc = T("profiles").filter(function (p) { return p.client_id === id; }).length;
    var html = '<a class="back" href="#/clienti">' + ico("back") + 'Clienti</a><header class="head"><div><h1>' + esc(c.company || c.name) + '</h1><p class="dim">' + [c.company ? esc(c.name) : "", c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "", c.phone ? '<a href="tel:' + esc(c.phone) + '">' + esc(c.phone) + "</a>" : "", c.source && CRM.SOURCES[c.source] ? "arrivato da " + CRM.SOURCES[c.source].label : ""].filter(Boolean).join(" · ") + "</p>" + clientLinks(c, ps.map(function (p) { return p.service; })) + (c.notes ? '<p class="note">' + esc(c.notes) + "</p>" : "") + "</div>" +
      '<div class="row wrap"><a class="btn ghost" href="#/anteprima/' + id + '">Vedi come il cliente</a><button class="btn ghost" data-act="access" data-id="' + id + '">Accesso cliente' + (acc ? ' <span class="count ok">' + acc + "</span>" : "") + '</button><button class="btn ghost" data-act="editClient" data-id="' + id + '">Modifica</button></div></header>';
    html += '<div class="ptabs">' + ps.map(function (p) { return '<button data-act="proj" data-cid="' + id + '" data-pid="' + p.id + '" aria-pressed="' + (sel && sel.id === p.id) + '"><span>' + esc(svc(p.service).label) + '</span><span class="mono">' + progress(p.id) + "%</span></button>"; }).join("") + '<button class="add" data-act="newProject" data-id="' + id + '">+ Servizio</button></div>';
    if (!sel) return html + empty('Nessun servizio attivo per questo cliente. Aggiungine uno con "+ Servizio": le fasi tipiche vengono create da sole.');
    var p = sel, tab = S.ui.tab[p.id] || "avanzamento";
    html += '<section class="card proj"><div class="card-head"><div><h2>' + esc(p.title) + '</h2><p class="dim">' + esc(svc(p.service).label) + (p.start_date ? " · avviato il " + fmtDate(p.start_date) : "") + (p.due_date ? " · consegna " + fmtDate(p.due_date) + " (" + rel(p.due_date) + ")" : "") + "</p></div>" +
      '<div class="row"><select data-chg="projStatus" data-id="' + p.id + '" aria-label="Stato del progetto">' + opt("attivo", "Attivo", p.status) + opt("in_pausa", "In pausa", p.status) + opt("completato", "Completato", p.status) + '</select><button class="btn ghost sm" data-act="editProject" data-id="' + p.id + '">Modifica</button></div></div>' +
      '<div class="bigbar">' + bar(progress(p.id)) + '</div><div class="tabs" role="tablist">' + projTabs(p.id) + "</div>";
    if (tab === "avanzamento") html += tabPhases(p);
    else if (tab === "scadenze") html += tabTasks(p);
    else if (tab === "aggiornamenti") html += tabUpdates(p);
    else html += tabReports(p);
    return html + "</section>";
  }
  var ST_LABEL = { da_fare: "Da fare", in_corso: "In corso", fatto: "Fatto" };
  function tabPhases(p) {
    var ms = T("milestones").filter(function (m) { return m.project_id === p.id; }).sort(by("position"));
    return (p.summary ? '<p class="summary">' + esc(p.summary) + "</p>" : '<p class="dim small">Aggiungi da "Modifica" una frase su dove siamo: è la prima cosa che il cliente legge nel portale.</p>') +
      '<ol class="phases">' + ms.map(function (m, i) {
        return '<li class="ph-' + m.status + '"><button class="state" data-act="phase" data-id="' + m.id + '" title="Clicca per cambiare stato">' + ST_LABEL[m.status] + '</button><span class="ph-title">' + esc(m.title) + "</span>" +
          '<input type="date" value="' + esc(m.due_date || "") + '" data-chg="phaseDate" data-id="' + m.id + '" aria-label="Scadenza della fase ' + esc(m.title) + '">' +
          '<span class="ph-tools">' + (i ? '<button class="icon" data-act="phaseUp" data-id="' + m.id + '" aria-label="Sposta su" title="Sposta su">' + ico("up") + "</button>" : "") + '<button class="icon" data-act="phaseRename" data-id="' + m.id + '" aria-label="Rinomina" title="Rinomina">' + ico("pencil") + '</button><button class="icon" data-act="phaseDel" data-id="' + m.id + '" aria-label="Elimina fase" title="Elimina fase">' + ico("x") + "</button></span>" + filePick("+ Foto", 'data-chg="phasePhotos" data-id="' + m.id + '" aria-label="Aggiungi foto alla fase ' + esc(m.title) + '"') + thumbs(photosOf("milestone_id", m.id)) + "</li>";
      }).join("") + '</ol><form class="inline" data-form="phaseAdd" data-id="' + p.id + '">' + input("title", "", 'placeholder="Aggiungi una fase" required aria-label="Nuova fase"') + '<button class="btn ghost sm">Aggiungi</button></form>';
  }
  function taskRow(t, staff) {
    var late = !t.done && t.due_date && t.due_date < today();
    return '<li class="trow' + (t.done ? " done" : "") + '"><input type="checkbox" ' + (t.done ? "checked " : "") + 'data-chg="taskDone" data-id="' + t.id + '" aria-label="Fatta: ' + esc(t.title) + '"><span class="t-title">' + esc(t.title) + "</span>" +
      (staff && t.side === "cliente" ? '<span class="badge soft">Cliente</span>' : "") + (staff && !t.client_visible ? '<span class="badge int">Interna</span>' : "") +
      (t.due_date ? '<time class="mono' + (late ? " bad" : "") + '">' + fmtDate(t.due_date) + (t.done ? "" : " · " + rel(t.due_date)) + "</time>" : "") + (staff ? '<button class="icon" data-act="editTask" data-id="' + t.id + '" aria-label="Modifica scadenza" title="Modifica">' + ico("pencil") + "</button>" : "") + "</li>";
  }
  function tabTasks(p) {
    var ts = T("tasks").filter(function (t) { return t.project_id === p.id; }).sort(function (a, b) { return a.done - b.done || ((a.due_date || "9999") < (b.due_date || "9999") ? -1 : 1); });
    return '<form class="inline taskadd" data-form="taskAdd" data-id="' + p.id + '">' + input("title", "", 'placeholder="Nuova scadenza o cosa da fare" required aria-label="Titolo"') + input("due_date", "", 'type="date" aria-label="Data"') +
      '<select name="side" aria-label="A carico di"><option value="varco">A carico nostro</option><option value="cliente">Attesa dal cliente</option></select><label class="check"><input type="checkbox" name="client_visible" checked> Visibile al cliente</label><button class="btn sm">Aggiungi</button></form>' +
      (ts.length ? '<ul class="tlist">' + ts.map(function (t) { return taskRow(t, true); }).join("") + "</ul>" : empty("Nessuna scadenza. Quelle \"attese dal cliente\" compaiono nel suo portale come cose da fare."));
  }
  function updateItem(u, staff) {
    return '<li class="up ' + (u.author_role === "client" ? "from-client" : "from-staff") + (u.client_visible ? "" : " internal") + '"><div class="ev-meta"><strong>' + esc(u.author_name || (u.author_role === "client" ? "Cliente" : "Varco")) + "</strong>" + (staff && !u.client_visible ? '<span class="badge int">Nota interna</span>' : "") + '<time class="dim">' + fmtTs(u.created_at) + "</time>" + (staff ? '<button class="icon" data-act="delUpdate" data-id="' + u.id + '" aria-label="Elimina">×</button>' : "") + "</div>" + (u.body ? "<p>" + esc(u.body) + "</p>" : "") + thumbs(photosOf("update_id", u.id)) + "</li>";
  }
  function tabUpdates(p) {
    var us = T("updates").filter(function (u) { return u.project_id === p.id; }).sort(by("created_at")).reverse();
    return '<form class="composer" data-form="update" data-id="' + p.id + '"><textarea name="body" rows="3" placeholder="Scrivi un aggiornamento: cosa è stato fatto, cosa succede adesso." aria-label="Aggiornamento"></textarea><div class="row">' + filePick("Allega foto", 'data-chg="pickPhotos" aria-label="Allega foto"') + '<label class="check"><input type="checkbox" name="client_visible" checked> Visibile al cliente</label><button class="btn sm">Pubblica</button></div></form>' +
      (us.length ? '<ul class="feed">' + us.map(function (u) { return updateItem(u, true); }).join("") + "</ul>" : empty("Nessun aggiornamento. I messaggi che il cliente scrive dal portale arrivano qui."));
  }
  function tabReports(p) {
    var rs = T("reports").filter(function (r) { return r.project_id === p.id; }).sort(by("period")).reverse();
    return '<div class="row between"><label class="check"><input type="checkbox" data-chg="reportsIncl" data-id="' + p.id + '"' + (p.reports_included ? " checked" : "") + '> Report inclusi in questo servizio</label><button class="btn sm" data-act="newReport" data-id="' + p.id + '">' + ico("plus") + 'Nuovo report</button></div>' +
      (p.reports_included ? "" : '<p class="dim small">Con i report non inclusi il cliente non vede la sezione Report e statistiche nel portale.</p>') +
      (rs.length ? '<ul class="rlist">' + rs.map(function (r) { return '<li><button class="rrow" data-act="editReport" data-id="' + r.id + '"><strong>' + fmtMonth(r.period) + '</strong><span class="dim">' + esc(r.title) + " · " + (r.metrics || []).length + ' metriche</span></button><span class="badge ' + (r.published ? "ok" : "int") + '">' + (r.published ? "Pubblicato" : "Bozza") + "</span></li>"; }).join("") + "</ul>" + statsBlock(rs.slice().reverse()) : empty("Nessun report. I numeri che inserisci diventano i grafici di andamento nel portale del cliente."));
  }

  /* -------------------------------------------------- report: grafici ---- */
  function statsBlock(reports) {
    var series = {}, order = [];
    reports.forEach(function (r) { (r.metrics || []).forEach(function (m) { if (m.value === "" || m.value == null || isNaN(Number(m.value))) return; if (!series[m.label]) { series[m.label] = []; order.push(m.label); } series[m.label].push({ period: r.period, value: Number(m.value) }); }); });
    if (!order.length) return "";
    return '<div class="mgrid">' + order.map(function (label) {
      var pts = series[label].slice(-6), last = pts[pts.length - 1], prev = pts[pts.length - 2], max = Math.max.apply(null, pts.map(function (x) { return x.value; })) || 1;
      var delta = prev && prev.value ? (last.value - prev.value) / Math.abs(prev.value) * 100 : null;
      return '<figure class="metric"><figcaption class="label">' + esc(label) + '</figcaption><strong class="mono">' + num(last.value) + "</strong>" +
        (delta == null ? '<span class="dim small">' + fmtMonth(last.period) + "</span>" : '<span class="dim small">' + (delta > 0 ? "▲ +" : delta < 0 ? "▼ " : "= ") + num(Math.round(delta * 10) / 10) + "% sul mese prima</span>") +
        '<div class="cols" role="img" aria-label="Andamento di ' + esc(label) + ": " + pts.map(function (x) { return fmtMonth(x.period) + " " + num(x.value); }).join(", ") + '">' + pts.map(function (x, i) { return '<span title="' + fmtMonth(x.period) + ": " + num(x.value) + '"><i' + (i === pts.length - 1 ? ' class="last"' : "") + ' style="height:' + Math.max(4, 100 * x.value / max) + '%"></i><em>' + parse(x.period).toLocaleDateString("it-IT", { month: "short" }) + "</em></span>"; }).join("") + "</div></figure>";
    }).join("") + "</div>";
  }

  /* --------------------------------------------------------- scadenze ---- */
  function viewAgenda() {
    var f = S.ui.agenda, items = agendaItems().filter(function (i) { return f === "tutto" || (f === "eventi" ? i.kind === "evento" : f === "lead" ? i.kind === "lead" || i.kind === "prospect" : i.kind !== "lead" && i.kind !== "evento" && i.kind !== "prospect"); });
    var groups = [["In ritardo", function (i) { return daysTo(i.date) < 0; }], ["Oggi", function (i) { return daysTo(i.date) === 0; }], ["Prossimi 7 giorni", function (i) { var n = daysTo(i.date); return n > 0 && n <= 7; }], ["Più avanti", function (i) { return daysTo(i.date) > 7; }]];
    return '<header class="head"><div><h1>Scadenze</h1><p class="dim">Follow-up dei lead, fasi, consegne e cose attese dai clienti: tutto in un elenco.</p></div><div class="seg" role="group" aria-label="Filtro">' + [["tutto", "Tutto"], ["clienti", "Clienti"], ["lead", "Lead e prospect"], ["eventi", "Eventi"]].map(function (o) { return '<button data-act="agenda" data-v="' + o[0] + '" aria-pressed="' + (f === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div></header>" +
      (items.length ? groups.map(function (g) { var it = items.filter(g[1]); return it.length ? '<section class="card"><div class="card-head"><h2>' + g[0] + ' <span class="mono dim">' + it.length + '</span></h2></div><ul class="alist">' + it.map(agendaRow).join("") + "</ul></section>" : ""; }).join("") : empty("Nessuna scadenza aperta."));
  }

  /* ------------------------------------------------------- calendario ---- */
  var DOW = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"], KIND_LABEL = { lead: "Follow-up lead", task: "Scadenza", fase: "Fase", consegna: "Consegna", evento: "Evento", prospect: "Follow-up outreach" };
  function isoOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  /* Tre viste: mese (griglia), settimana e giorno (griglia oraria). La vista
     scelta resta salvata nel browser. "sel" e' sempre il giorno selezionato:
     settimana e giorno si costruiscono attorno a lui. */
  var CAL_VIEWS = [["giorno", "Giorno"], ["settimana", "Settimana"], ["mese", "Mese"]], HOUR_PX = 48;
  function calState() {
    if (!S.ui.cal) { var v = null; try { v = localStorage.getItem("varco-crm-cal-view"); } catch (e) { /* storage non disponibile */ } S.ui.cal = { ym: today().slice(0, 7), sel: today(), view: CAL_VIEWS.some(function (x) { return x[0] === v; }) ? v : "mese" }; }
    return S.ui.cal;
  }
  function addDays(iso, n) { var d = parse(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function weekOf(iso) { var d = parse(iso), start = addDays(iso, -((d.getDay() + 6) % 7)), out = []; for (var i = 0; i < 7; i++) out.push(addDays(start, i)); return out; }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3, 5); }
  function isLate(i) { return i.date < today() && i.kind !== "evento"; }
  function calChip(i) {
    var cls = 'cchip k-' + i.kind + (isLate(i) ? " late" : ""), txt = (i.time ? '<b class="mono">' + i.time + "</b> " : "") + esc(i.title), tip = ' title="' + esc(i.title + (i.sub ? " — " + i.sub : "")) + '"';
    if (i.kind === "evento") return '<button class="' + cls + '" data-act="editEvent" data-id="' + i.id + '"' + tip + ">" + txt + "</button>";
    return '<a class="' + cls + '" href="' + i.href + '"' + (i.pid ? ' data-act="goProject" data-pid="' + i.pid + '"' : "") + tip + ">" + txt + "</a>";
  }
  function monthGrid(c, byDay) {
    var y = +c.ym.slice(0, 4), m = +c.ym.slice(5, 7), first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, days = new Date(y, m, 0).getDate(), cells = Math.ceil((off + days) / 7) * 7, grid = "";
    for (var n = 0; n < cells; n++) {
      var d = new Date(y, m - 1, n - off + 1), iso = isoOf(d), out = d.getMonth() !== m - 1, it = byDay[iso] || [];
      grid += '<div class="day' + (out ? " out" : "") + (iso === today() ? " today" : "") + (iso === c.sel ? " sel" : "") + '" role="gridcell"><button class="daybtn" data-act="calDay" data-d="' + iso + '" aria-label="' + d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) + ", " + it.length + ' elementi" aria-pressed="' + (iso === c.sel) + '"><span class="num">' + d.getDate() + "</span>" +
        it.slice(0, 3).map(function (i) { return '<span class="cchip k-' + i.kind + (isLate(i) ? " late" : "") + '">' + (i.time ? '<b class="mono">' + i.time + "</b> " : "") + esc(i.title) + "</span>"; }).join("") + (it.length > 3 ? '<span class="more">+' + (it.length - 3) + " altri</span>" : "") +
        (it.length ? '<span class="dots" aria-hidden="true">' + it.slice(0, 4).map(function (i) { return '<i class="k-' + i.kind + '"></i>'; }).join("") + "</span>" : "") + "</button></div>";
    }
    return '<div class="dow" aria-hidden="true">' + DOW.map(function (x) { return "<span>" + x + "</span>"; }).join("") + '</div><div class="month" role="grid">' + grid + "</div>";
  }
  /* Griglia oraria per uno o piu' giorni. In alto cio' che non ha un orario
     (follow-up, scadenze, fasi, consegne, eventi senza ora); sotto gli eventi
     con orario, affiancati quando si sovrappongono. Ogni ora vuota e' un
     pulsante che apre "Nuovo evento" gia' compilato con giorno e ora. */
  function timeGrid(days, c, byDay) {
    var h0 = 8, h1 = 20, cols = days.map(function (iso) {
      var it = byDay[iso] || [], timed = it.filter(function (i) { return i.time; }).map(function (i) { var st = mins(i.time), en = i.end && mins(i.end) > st ? mins(i.end) : st + 60; return { i: i, st: st, en: en }; });
      timed.forEach(function (e) { h0 = Math.min(h0, Math.floor(e.st / 60)); h1 = Math.max(h1, Math.ceil(e.en / 60)); });
      /* colonne affiancate dentro ogni gruppo di eventi che si toccano */
      var group = [], gEnd = -1, lanes = [];
      function close() { group.forEach(function (e) { e.n = lanes.length; }); group = []; lanes = []; }
      timed.forEach(function (e) { if (e.st >= gEnd && group.length) close(); var k = lanes.findIndex(function (end) { return end <= e.st; }); if (k < 0) k = lanes.length; lanes[k] = e.en; e.k = k; group.push(e); gEnd = Math.max(gEnd, e.en); });
      close();
      return { iso: iso, allday: it.filter(function (i) { return !i.time; }), timed: timed };
    });
    h1 = Math.min(24, h1);
    var hours = []; for (var h = h0; h < h1; h++) hours.push(h);
    var now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    var head = cols.map(function (d) { var x = parse(d.iso); return '<button class="tg-dh' + (d.iso === today() ? " today" : "") + (d.iso === c.sel ? " sel" : "") + '" data-act="calDay" data-d="' + d.iso + '" aria-pressed="' + (d.iso === c.sel) + '" aria-label="' + x.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) + '"><span>' + DOW[(x.getDay() + 6) % 7] + '</span><strong class="num">' + x.getDate() + "</strong></button>"; }).join("");
    var all = cols.map(function (d) { return '<div class="tg-cell">' + d.allday.map(calChip).join("") + "</div>"; }).join("");
    var body = cols.map(function (d) {
      var x = parse(d.iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
      return '<div class="tg-col' + (d.iso === today() ? " today" : "") + '">' + hours.map(function (h) { var t = String(h).padStart(2, "0") + ":00"; return '<button class="tg-slot" data-act="newEvent" data-d="' + d.iso + '" data-t="' + t + '" aria-label="Nuovo evento ' + x + " alle " + t + '"></button>'; }).join("") +
        d.timed.map(function (e) { var top = (e.st - h0 * 60) / 60 * HOUR_PX, hgt = Math.max(22, (e.en - e.st) / 60 * HOUR_PX - 2); return '<button class="tg-ev' + (e.en - e.st < 45 ? " short" : "") + '" data-act="editEvent" data-id="' + e.i.id + '" style="top:' + top + "px;height:" + hgt + "px;left:calc(" + (100 * e.k / e.n) + "% + 2px);width:calc(" + (100 / e.n) + '% - 4px)" title="' + esc(e.i.title + (e.i.sub ? " — " + e.i.sub : "")) + '"><b class="mono">' + e.i.time + (e.i.end ? "–" + e.i.end : "") + "</b><span>" + esc(e.i.title) + "</span></button>"; }).join("") +
        (d.iso === today() && nowMin >= h0 * 60 && nowMin < h1 * 60 ? '<i class="tg-now" style="top:' + ((nowMin - h0 * 60) / 60 * HOUR_PX) + 'px" aria-hidden="true"></i>' : "") + "</div>";
    }).join("");
    return '<div class="tg" style="--tg-cols:' + cols.length + '"><div class="tg-row tg-head"><span class="tg-gut"></span>' + head + '</div><div class="tg-row tg-all"><span class="tg-gut">Senza orario</span>' + all + '</div>' +
      '<div class="tg-row tg-body" style="--tg-h:' + HOUR_PX + 'px"><div class="tg-gut tg-hours" aria-hidden="true">' + hours.map(function (h) { return "<span>" + String(h).padStart(2, "0") + ":00</span>"; }).join("") + "</div>" + body + "</div></div>";
  }
  /* Su schermi stretti sette colonne orarie non si leggono: la settimana
     diventa un elenco giorno per giorno. */
  function weekList(days, c, byDay) {
    return '<div class="wlist">' + days.map(function (iso) { var it = byDay[iso] || [], x = parse(iso); return '<section class="wday' + (iso === today() ? " today" : "") + '"><button class="wday-h" data-act="calDay" data-d="' + iso + '" data-view="giorno"><strong>' + x.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "short" }) + '</strong><span class="dim">' + (it.length ? it.length + (it.length === 1 ? " elemento" : " elementi") : "libero") + "</span></button>" + (it.length ? '<ul class="alist">' + it.map(agendaRow).join("") + "</ul>" : "") + "</section>"; }).join("") + "</div>";
  }
  function viewCalendar() {
    var c = calState(), narrow = window.matchMedia("(max-width:700px)").matches;
    var byDay = {}; agendaItems(true).forEach(function (i) { (byDay[i.date] = byDay[i.date] || []).push(i); });
    var week = weekOf(c.sel), selD = parse(c.sel), title, main, unit = c.view === "mese" ? "Mese" : c.view === "settimana" ? "Settimana" : "Giorno";
    if (c.view === "mese") { title = fmtMonth(c.ym + "-01"); main = monthGrid(c, byDay); }
    else if (c.view === "settimana") {
      var a = parse(week[0]), z = parse(week[6]);
      title = a.getDate() + (a.getMonth() !== z.getMonth() ? " " + a.toLocaleDateString("it-IT", { month: "short" }) : "") + " – " + z.getDate() + " " + z.toLocaleDateString("it-IT", { month: "short", year: "numeric" });
      main = narrow ? weekList(week, c, byDay) : timeGrid(week, c, byDay);
    } else { title = selD.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); title = title.charAt(0).toUpperCase() + title.slice(1); main = timeGrid([c.sel], c, byDay); }
    var sel = byDay[c.sel] || [], side = !(c.view === "settimana" && narrow);
    return '<header class="head"><div><h1>Calendario</h1><p class="dim">Meet e appuntamenti inseriti a mano, più tutto ciò che nel CRM ha già una data.</p></div><div class="row wrap"><button class="btn ghost" data-act="ics">' + ico("download") + 'Esporta .ics</button><button class="btn" data-act="newEvent" data-d="' + c.sel + '">' + ico("plus") + "Nuovo evento</button></div></header>" +
      '<div class="calwrap' + (side ? "" : " solo") + '"><section class="card cal"><div class="cal-head"><div class="row"><button class="icon" data-act="calNav" data-v="-1" aria-label="' + unit + ' precedente">' + ico("left") + '</button><button class="icon" data-act="calNav" data-v="1" aria-label="' + unit + ' successivo">' + ico("right") + '</button><h2 aria-live="polite">' + title + '</h2></div><div class="row"><button class="btn ghost sm" data-act="calNav" data-v="0">Oggi</button>' +
      '<div class="seg" role="group" aria-label="Vista del calendario">' + CAL_VIEWS.map(function (v) { return '<button data-act="calView" data-v="' + v[0] + '" aria-pressed="' + (c.view === v[0]) + '">' + v[1] + "</button>"; }).join("") + "</div></div></div>" + main +
      '<ul class="legend">' + [["evento", "Inseriti a mano"], ["lead", "Follow-up lead"], ["prospect", "Follow-up outreach"], ["task", "Scadenze"], ["fase", "Fasi"], ["consegna", "Consegne"]].map(function (k) { return '<li><i class="k-' + k[0] + '"></i>' + k[1] + "</li>"; }).join("") + "</ul></section>" +
      (side ? '<section class="card dayp"><div class="card-head"><h2>' + selD.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }) + '</h2><button class="btn ghost sm" data-act="newEvent" data-d="' + c.sel + '">' + ico("plus") + "Aggiungi</button></div>" +
      (sel.length ? '<ul class="alist">' + sel.map(agendaRow).join("") + "</ul>" : empty("Niente in programma per questo giorno.")) + "</section>" : "") + "</div>";
  }
  function eventForm(e, date, time) {
    var isNew = !e; e = e || { date: date || today(), kind: "meet", client_visible: false, time: time || "", end_time: time ? String(Math.min(23, +time.slice(0, 2) + 1)).padStart(2, "0") + time.slice(2) : "" };
    var link = e.client_id ? "c:" + e.client_id : e.lead_id ? "l:" + e.lead_id : "";
    return simpleForm(isNew ? "Nuovo evento" : "Modifica evento", "calEvent", e.id, field("Titolo *", input("title", e.title, 'required placeholder="Es. Call con il cliente, consegna bozza…"')) +
      '<div class="g2">' + field("Tipo", '<select name="kind">' + CRM.EVENT_TYPES.map(function (k) { return opt(k[0], k[1], e.kind); }).join("") + "</select>") + field("Giorno *", input("date", e.date, 'type="date" required')) + field("Dalle", input("time", hm(e.time), 'type="time"')) + field("Alle", input("end_time", hm(e.end_time), 'type="time"')) + "</div>" +
      field("Link (Meet, Zoom…)", input("link", e.link, 'type="url" placeholder="https://"')) +
      field("Collegato a", '<select name="rel">' + opt("", "Nessuno", link) + '<optgroup label="Clienti">' + T("clients").map(function (c) { return opt("c:" + c.id, c.company || c.name, link); }).join("") + '</optgroup><optgroup label="Lead aperti">' + T("leads").filter(function (l) { return isOpen(l) || "l:" + l.id === link; }).map(function (l) { return opt("l:" + l.id, l.name + (l.company ? " · " + l.company : ""), link); }).join("") + "</optgroup></select>") +
      field("Note", '<textarea name="notes" rows="2">' + esc(e.notes) + "</textarea>") + '<label class="check"><input type="checkbox" name="client_visible"' + (e.client_visible ? " checked" : "") + "> Mostra al cliente nel suo portale (se collegato a un cliente)</label>" + (e.booked_by ? '<p class="dim small">Prenotato dal cliente dal suo portale.</p>' : "") +
      (S.google.connected ? (e.google_event_id ? '<p class="dim small">È anche su Google Calendar: le modifiche vengono riportate lì.</p>' : '<label class="check"><input type="checkbox" name="gcal"' + (isNew ? " checked" : "") + "> Metti anche su Google Calendar (per le videochiamate senza link crea il link Meet)</label>") : ""), isNew ? "Aggiungi" : null, isNew ? null : "delEvent");
  }
  function exportIcs() {
    var q = function (v) { return String(v || "").replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r?\n/g, "\\n"); }, cmp = function (d) { return d.replace(/-/g, ""); }, stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    var next = function (d) { var x = parse(d); x.setDate(x.getDate() + 1); return cmp(isoOf(x)); };
    var out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Varco//CRM//IT", "CALSCALE:GREGORIAN"];
    agendaItems(true).forEach(function (i, n) {
      out.push("BEGIN:VEVENT", "UID:" + (i.id || i.kind + "-" + n + "-" + i.date) + "@varco-crm", "DTSTAMP:" + stamp);
      if (i.time) { out.push("DTSTART:" + cmp(i.date) + "T" + i.time.replace(":", "") + "00"); out.push("DTEND:" + cmp(i.date) + "T" + (i.end && i.end > i.time ? i.end : i.time).replace(":", "") + "00"); }
      else out.push("DTSTART;VALUE=DATE:" + cmp(i.date), "DTEND;VALUE=DATE:" + next(i.date));
      out.push("SUMMARY:" + q(i.title), "DESCRIPTION:" + q([KIND_LABEL[i.kind], i.sub, i.notes, i.link].filter(Boolean).join(" — ")));
      if (/^https?:\/\//.test(i.link || "")) out.push("URL:" + i.link);
      out.push("END:VEVENT");
    });
    out.push("END:VCALENDAR");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([out.join("\r\n")], { type: "text/calendar;charset=utf-8" })); a.download = "calendario-varco-" + today() + ".ics"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ------------------------------------------------------ statistiche ---- */
  function viewStats() {
    var leads = T("leads");
    if (!leads.length) return '<header class="head"><h1>Statistiche</h1></header>' + empty("Le statistiche compaiono quando ci sono dei lead.");
    var reached = function (l) { return l.stage === "perso" ? Math.max(0, stageIdx(l.lost_from || "nuovo")) : stageIdx(l.stage); };
    var funnel = CRM.STAGES.slice(0, 7).map(function (st, i) { return { label: st.label, n: leads.filter(function (l) { return reached(l) >= i; }).length }; });
    function row(label, list, sub) {
      var w = list.filter(function (l) { return l.stage === "vinto"; }), lo = list.filter(function (l) { return l.stage === "perso"; }).length, closed = w.length + lo;
      return "<tr" + (sub ? ' class="sub"' : "") + "><td>" + label + '</td><td class="mono">' + list.length + '</td><td class="mono">' + list.filter(isOpen).length + '</td><td class="mono">' + w.length + '</td><td class="mono">' + lo + '</td><td class="mono">' + (closed ? Math.round(100 * w.length / closed) + "%" : "—") + '</td><td class="mono">' + (money(w.reduce(function (a, l) { return a + (Number(l.value) || 0); }, 0)) || "—") + "</td></tr>";
    }
    var srcRows = Object.keys(CRM.SOURCES).map(function (k) {
      var list = leads.filter(function (l) { return l.source === k; });
      return row('<span class="badge src-' + k + '">' + CRM.SOURCES[k].label + "</span>", list) + CRM.SOURCES[k].channels.map(function (c) { var sub = list.filter(function (l) { return l.channel === c[0]; }); return sub.length ? row(esc(c[1]), sub, true) : ""; }).join("");
    }).join("");
    var won = leads.filter(function (l) { return l.stage === "vinto"; }), avg = won.length ? Math.round(won.reduce(function (a, l) { return a + (new Date(l.stage_changed_at) - new Date(l.created_at)) / 864e5; }, 0) / won.length) : null;
    var lost = {}; leads.forEach(function (l) { if (l.stage === "perso") lost[l.lost_reason || "Non indicato"] = (lost[l.lost_reason || "Non indicato"] || 0) + 1; });
    var svcCount = CRM.SERVICES.map(function (s) { return { label: s.label, n: leads.filter(function (l) { return (l.services || []).indexOf(s.id) >= 0; }).length }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; });
    function hb(list) { var max = Math.max.apply(null, list.map(function (x) { return x.n; }).concat(1)); return '<ul class="hbars wide">' + list.map(function (x, i) { return "<li><span>" + esc(x.label) + '</span><span class="track"><i style="width:' + (100 * x.n / max) + '%"></i></span><span class="mono">' + x.n + (x.pct != null && i ? ' <small class="dim">' + x.pct + "%</small>" : "") + "</span></li>"; }).join("") + "</ul>"; }
    funnel.forEach(function (f, i) { f.pct = i && funnel[i - 1].n ? Math.round(100 * f.n / funnel[i - 1].n) : null; });
    return '<header class="head"><div><h1>Statistiche</h1><p class="dim">Quali canali portano clienti, e dove si fermano gli altri.</p></div></header>' +
      '<div class="grid2"><section class="card"><div class="card-head"><h2>Funnel</h2><span class="dim small">lead arrivati almeno a ogni fase · % sulla fase prima</span></div>' + hb(funnel) + (avg != null ? '<p class="dim small">Tempo medio dal primo contatto alla firma: <strong class="mono">' + avg + " giorni</strong></p>" : "") + "</section>" +
      '<section class="card"><div class="card-head"><h2>Servizi più richiesti</h2></div>' + (svcCount.length ? hb(svcCount) : empty("Nessun servizio indicato sui lead.")) +
      (Object.keys(lost).length ? '<div class="card-head sp"><h2>Perché perdiamo</h2></div>' + hb(Object.keys(lost).map(function (k) { return { label: k, n: lost[k] }; }).sort(function (a, b) { return b.n - a.n; })) : "") + "</section></div>" +
      '<section class="card"><div class="card-head"><h2>Risultati per fonte e canale</h2></div><div class="tablewrap"><table class="table stat"><thead><tr><th>Fonte</th><th>Lead</th><th>Aperti</th><th>Vinti</th><th>Persi</th><th>Conversione</th><th>Valore vinto</th></tr></thead><tbody>' + srcRows + "</tbody></table></div></section>";
  }

  /* ----------------------------------------------------- impostazioni ---- */
  function viewSettings() {
    var staff = T("profiles").filter(function (p) { return p.role === "staff"; }), clients = T("profiles").filter(function (p) { return p.role === "client"; });
    var gret = { "google-ok": "Google Calendar collegato.", "google-annullato": "Collegamento a Google annullato.", "google-scaduto": "Richiesta scaduta: riprova a collegare Google Calendar.", "google-errore": "Collegamento a Google non riuscito. Controlla le credenziali su Vercel e l'indirizzo di ritorno autorizzato." }[route()[1]];
    return '<header class="head"><h1>Impostazioni</h1></header>' + (gret ? '<p class="notice' + (route()[1] === "google-ok" ? "" : " bad") + '">' + gret + "</p>" : "") +
      (store.mode === "demo" ? '<section class="card"><div class="card-head"><h2>Stai usando la demo</h2></div><p>Tutto quello che vedi funziona, ma i dati vivono solo in questo browser: nessun altro li vede e i clienti non possono accedere davvero. Per attivare il CRM serve collegare il database (una ventina di minuti, piano gratuito): i passi sono in <code>crm/README.md</code> nel repository.</p><button class="btn ghost" data-act="resetDemo">Ripristina i dati demo</button></section>' : "") +
      '<section class="card"><div class="card-head"><h2>Team</h2></div><ul class="ulist">' + staff.map(function (p) { return "<li><span><strong>" + esc(p.full_name || "—") + '</strong> <span class="dim">' + esc(p.email) + "</span></span>" + (p.id === S.me.id ? '<span class="badge soft">Tu</span>' : '<button class="link bad" data-act="delUser" data-id="' + p.id + '">Rimuovi</button>') + "</li>"; }).join("") + "</ul>" +
      '<form class="inline" data-form="staffAdd">' + input("full_name", "", 'placeholder="Nome" required aria-label="Nome"') + input("email", "", 'type="email" placeholder="Email" required aria-label="Email"') + '<button class="btn sm">Aggiungi collega</button></form></section>' +
      '<section class="card"><div class="card-head"><h2>Accessi dei clienti</h2></div>' + (clients.length ? '<ul class="ulist">' + clients.map(function (p) { var c = get("clients", p.client_id); return "<li><span><strong>" + esc(p.full_name || "—") + '</strong> <span class="dim">' + esc(p.email) + "</span></span>" + (c ? '<a href="#/clienti/' + c.id + '">' + esc(c.company || c.name) + "</a>" : '<button class="link bad" data-act="delUser" data-id="' + p.id + '">Rimuovi (cliente eliminato)</button>') + "</li>"; }).join("") + "</ul>" : empty("Nessun cliente ha ancora un accesso. Si creano dalla scheda del cliente, con \"Accesso cliente\".")) + "</section>" +
      bookingCard() + googleCard() +
      '<section class="card"><div class="card-head"><h2>La tua password</h2></div><form class="inline" data-form="myPassword">' + input("password", "", 'type="password" minlength="8" required placeholder="Nuova password (min. 8 caratteri)" autocomplete="new-password" aria-label="Nuova password"') + '<button class="btn ghost sm">Cambia password</button></form></section>';
  }
  function bookingCard() {
    var s = Object.assign({}, CRM.BOOKING_DEFAULTS, T("booking_settings")[0] || {}), names = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
    return '<section class="card"><div class="card-head"><h2>Prenotazioni dei clienti</h2></div><p class="dim">Dal loro pannello i clienti possono fissare una videochiamata o una telefonata negli orari liberi. Gli orari già occupati nel calendario' + (S.google.connected ? " e su Google Calendar" : "") + ' non vengono proposti.</p><form class="form" data-form="bookingSettings">' +
      '<label class="check"><input type="checkbox" name="enabled"' + (s.enabled ? " checked" : "") + '> Prenotazioni attive</label><fieldset><legend>Giorni</legend><div class="checks">' + names.map(function (n, i) { return '<label><input type="checkbox" name="days" value="' + (i + 1) + '"' + (s.days.indexOf(i + 1) >= 0 ? " checked" : "") + "><span>" + n + "</span></label>"; }).join("") + "</div></fieldset>" +
      '<div class="g2">' + field("Dalle", input("start_time", hm(s.start_time), 'type="time" required')) + field("Alle", input("end_time", hm(s.end_time), 'type="time" required')) + field("Durata di un incontro", '<select name="slot_minutes">' + [15, 20, 30, 45, 60, 90].map(function (m) { return opt(String(m), m + " minuti", String(s.slot_minutes)); }).join("") + "</select>") + field("Preavviso minimo (ore)", input("notice_hours", s.notice_hours, 'type="number" min="0" max="720" required')) + field("Prenotabile fino a (giorni)", input("horizon_days", s.horizon_days, 'type="number" min="1" max="90" required')) + '</div><div class="actions"><button class="btn ghost sm">Salva disponibilità</button></div></form></section>';
  }
  function googleCard() {
    var g = S.google || {}, body;
    if (g.demo) body = '<p class="dim">Disponibile dopo aver collegato il database. Una volta attivo, gli incontri prenotati dai clienti finiscono nel tuo Google Calendar con il link Meet già creato, e gli impegni che hai su Google non vengono proposti come orari liberi.</p>';
    else if (g.error) body = '<p class="bad">' + esc(g.error) + '</p><p class="dim small">Controlla che la funzione <code>/api/crm-calendar</code> sia pubblicata e che le variabili d\'ambiente siano impostate su Vercel.</p>';
    else if (!g.configured) body = '<p class="dim">Non ancora configurato. Servono due variabili su Vercel (<code>GOOGLE_CLIENT_ID</code> e <code>GOOGLE_CLIENT_SECRET</code>): i passi sono in <code>crm/README.md</code>. Indirizzo di ritorno da autorizzare su Google:</p><pre class="mono small">' + esc(g.redirect_uri || "") + "</pre>";
    else if (!g.connected) body = '<p class="dim">Collega l\'account Google del team: gli incontri prenotati dai clienti finiranno lì con il link Meet, e gli impegni già presenti non verranno proposti come orari liberi.</p><button class="btn" data-act="gConnect">Collega Google Calendar</button>';
    else body = '<p><span class="badge ps-risposta">Collegato</span> <span class="dim">' + (g.connected_at ? "dal " + fmtDate(g.connected_at) : "") + '</span></p><p class="dim">Le prenotazioni dei clienti e gli eventi che scegli tu vengono creati su Google Calendar, con link Meet per le videochiamate.</p><button class="link bad" data-act="gDisconnect">Scollega</button>';
    return '<section class="card"><div class="card-head"><h2>Google Calendar e Meet</h2></div>' + body + "</section>";
  }
  function credsBox(u, pw) {
    var url = location.origin + "/crm", text = "Area riservata Varco\n" + url + "\nEmail: " + u.email + "\nPassword: " + pw;
    return '<div class="creds"><p><strong>Accesso creato.</strong> La password si vede solo adesso: copiala e mandala al destinatario.</p><pre id="credsText">' + esc(text) + '</pre><button class="btn sm" data-act="copyCreds">Copia</button></div>';
  }
  function accessModal(cid) {
    var c = get("clients", cid), list = T("profiles").filter(function (p) { return p.client_id === cid; });
    return "<h2>Accesso al portale — " + esc(c.company || c.name) + '</h2><p class="dim">Con queste credenziali il cliente entra da <span class="mono">' + esc(location.host) + '/crm</span> e vede solo i propri progetti: avanzamento, scadenze, aggiornamenti e report pubblicati.</p>' + (S.ui.creds || "") +
      (list.length ? '<ul class="ulist">' + list.map(function (p) { return "<li><span><strong>" + esc(p.full_name || "—") + '</strong> <span class="dim">' + esc(p.email) + '</span></span><span class="row"><button class="link" data-act="resetPw" data-id="' + p.id + '">Nuova password</button><button class="link bad" data-act="delUser" data-id="' + p.id + '">Rimuovi</button></span></li>'; }).join("") + "</ul>" : "") +
      '<form class="form" data-form="clientAccess" data-id="' + cid + '"><div class="g2">' + field("Nome", input("full_name", list.length ? "" : c.name, "required")) + field("Email", input("email", list.length ? "" : c.email, 'type="email" required')) + '</div><div class="actions"><button class="btn">Crea accesso</button></div></form>';
  }

  /* -------------------------------------------------- portale cliente ---- */
  function portal(cid, preview) {
    var c = get("clients", cid); if (!c) return empty("Il tuo account non è ancora collegato a un progetto. Scrivi al tuo referente Varco.");
    var ps = T("projects").filter(function (p) { return p.client_id === cid; }).sort(by("created_at"));
    if (!ps.length) return '<h1 class="hello">Ciao ' + esc(c.name.split(" ")[0]) + "</h1>" + empty("Stiamo preparando il tuo progetto: lo trovi qui appena parte.");
    var sel = ps.find(function (p) { return p.id === S.ui.proj[cid]; }) || ps[0], p = sel;
    var ms = T("milestones").filter(function (m) { return m.project_id === p.id; }).sort(by("position"));
    var tasks = T("tasks").filter(function (t) { return t.project_id === p.id && t.client_visible; });
    var mine = tasks.filter(function (t) { return t.side === "cliente"; }).sort(function (a, b) { return a.done - b.done || ((a.due_date || "9999") < (b.due_date || "9999") ? -1 : 1); }), todo = mine.filter(function (t) { return !t.done; }).length, ours = tasks.filter(function (t) { return t.side !== "cliente" && !t.done && t.due_date; }).map(function (t) { return { title: t.title, date: t.due_date }; })
      .concat(T("calendar_events").filter(function (e) { return e.client_id === cid && e.client_visible && e.date >= today(); }).map(function (e) { return { title: e.title, date: e.date, time: hm(e.time), link: e.link, id: e.id, booked: !!e.booked_by }; })).sort(by("date"));
    var ups = T("updates").filter(function (u) { return u.project_id === p.id && u.client_visible; }).sort(by("created_at")).reverse();
    var reps = T("reports").filter(function (r) { return r.project_id === p.id && r.published; }).sort(by("period"));
    var ph = currentPhase(p.id), pct = progress(p.id);
    var html = '<h1 class="hello">Ciao ' + esc(c.name.split(" ")[0]) + '</h1><p class="dim lead-p">Qui trovi in ogni momento a che punto siamo con ' + (ps.length > 1 ? "i tuoi progetti" : "il tuo progetto") + ".</p>";
    if (ps.length > 1) html += '<div class="ptabs">' + ps.map(function (x) { return '<button data-act="proj" data-cid="' + cid + '" data-pid="' + x.id + '" aria-pressed="' + (x.id === p.id) + '"><span>' + esc(svc(x.service).label) + '</span><span class="mono">' + progress(x.id) + "%</span></button>"; }).join("") + "</div>";
    html += '<section class="card hero"><span class="label">' + esc(svc(p.service).label) + (p.status === "in_pausa" ? " · in pausa" : p.status === "completato" ? " · completato" : "") + "</span><h2>" + esc(p.title) + "</h2>" + (p.summary ? '<p class="summary">' + esc(p.summary) + "</p>" : "") +
      '<div class="hero-stats"><div><span class="label">Avanzamento</span><strong class="mono">' + pct + '%</strong></div><div><span class="label">Fase attuale</span><strong>' + (ph ? esc(ph.title) : "Completato") + "</strong></div>" + (p.due_date ? '<div><span class="label">Consegna prevista</span><strong>' + fmtDate(p.due_date) + "</strong></div>" : "") + '</div><span class="pbar big" role="img" aria-label="Avanzamento ' + pct + '%"><i style="width:' + pct + '%"></i></span></section>';
    html += '<div class="grid2"><section class="card"><div class="card-head"><h2>Le fasi del lavoro</h2></div><ol class="track">' + ms.map(function (m) { return '<li class="ph-' + m.status + '"><span class="node"></span><div><strong>' + esc(m.title) + '</strong><span class="dim">' + (m.status === "fatto" ? "Completata" + (m.done_at ? " il " + fmtDate(m.done_at) : "") : m.status === "in_corso" ? "In corso" + (m.due_date ? " · prevista per il " + fmtDate(m.due_date) : "") : m.due_date ? "Prevista per il " + fmtDate(m.due_date) : "Da iniziare") + "</span>" + thumbs(photosOf("milestone_id", m.id)) + "</div></li>"; }).join("") + "</ol></section><div class=\"stack\">" +
      '<section class="card' + (todo ? " need" : "") + '"><div class="card-head"><h2>Cosa ci serve da te</h2></div>' + (mine.length ? '<ul class="tlist">' + mine.map(function (t) { return taskRow(t, false); }).join("") + '</ul><p class="dim small">' + (todo ? "Spunta una voce quando l\'hai fatta: ci arriva subito." : "Tutto fatto, grazie. Niente in sospeso da parte tua.") + "</p>" : empty("Niente in sospeso da parte tua.")) + "</section>" +
      '<section class="card"><div class="card-head"><h2>Prossime scadenze</h2></div>' + (ours.length ? '<ul class="dlist">' + ours.slice(0, 6).map(function (t) { return "<li><span>" + esc(t.title) + (/^https?:\/\//.test(t.link || "") ? ' <a target="_blank" rel="noopener" href="' + esc(t.link) + '">Partecipa</a>' : "") + (t.booked && !preview ? ' <button class="link" data-act="bookCancel" data-id="' + t.id + '">Annulla</button>' : "") + '</span><time class="mono">' + fmtDate(t.date) + " · " + (t.time || rel(t.date)) + "</time></li>"; }).join("") + "</ul>" : empty("Nessuna scadenza in calendario.")) + "</section>" +
      '<section class="card bookcard"><div class="card-head"><h2>Parliamone</h2></div><p class="dim">Scegli tu giorno e ora per una videochiamata o una telefonata con noi.</p><button class="btn" data-act="bookOpen"' + (preview ? " disabled" : "") + ">Fissa un incontro</button></section></div></div>";
    if (p.reports_included) html += '<section class="card"><div class="card-head"><h2>Report e statistiche</h2></div>' + (reps.length ? statsBlock(reps) + '<ul class="reports">' + reps.slice().reverse().map(function (r) { return "<li><div><strong>" + fmtMonth(r.period) + (r.title ? " — " + esc(r.title) : "") + "</strong>" + (r.summary ? "<p>" + esc(r.summary) + "</p>" : "") + "</div>" + (/^https?:\/\//.test(r.url) ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(r.url) + '">Apri il report completo</a>' : "") + "</li>"; }).join("") + "</ul>" : empty("Il primo report arriva alla fine del primo mese di lavoro.")) + "</section>";
    html += '<section class="card"><div class="card-head"><h2>Aggiornamenti</h2></div>' + (preview ? "" : '<form class="composer" data-form="clientMsg" data-id="' + p.id + '"><textarea name="body" rows="2" placeholder="Hai una domanda o una richiesta? Scrivila qui." aria-label="Messaggio"></textarea><div class="row">' + filePick("Allega foto", 'data-chg="pickPhotos" aria-label="Allega foto"') + '<button class="btn sm">Invia</button></div></form>') +
      (ups.length ? '<ul class="feed">' + ups.map(function (u) { return updateItem(u, false); }).join("") + "</ul>" : empty("Ancora nessun aggiornamento.")) + "</section>";
    return html;
  }
  function bookModal() {
    var b = S.ui.book, kinds = [["meet", "Videochiamata", "Google Meet"], ["chiamata", "Telefonata", "Ti chiamiamo noi"]];
    if (!b.enabled || !b.days.length) return "<h2>Fissa un incontro</h2>" + empty(b.enabled ? "Nelle prossime settimane non ci sono orari liberi. Scrivici dagli Aggiornamenti e troviamo un momento." : "Le prenotazioni non sono attive in questo momento. Scrivici dagli Aggiornamenti e troviamo un momento.");
    var day = b.days.find(function (d) { return d.date === b.date; }) || b.days[0];
    return '<h2>Fissa un incontro</h2><form class="form" data-form="book"><div class="pick kinds">' + kinds.map(function (k) { return '<button type="button" data-act="bookKind" data-v="' + k[0] + '" aria-pressed="' + (b.kind === k[0]) + '"><strong>' + k[1] + '</strong><span class="dim">' + k[2] + "</span></button>"; }).join("") + "</div>" +
      '<div><span class="flabel">Giorno</span><div class="pick days">' + b.days.map(function (d) { var x = new Date(d.date + "T12:00:00"); return '<button type="button" data-act="bookDay" data-v="' + d.date + '" aria-pressed="' + (d.date === day.date) + '"><span class="dim">' + DOW[(x.getDay() + 6) % 7] + "</span><strong>" + x.getDate() + '</strong><span class="dim">' + fmtDate(d.date).replace(/^\d+\s*/, "") + "</span></button>"; }).join("") + "</div></div>" +
      '<div><span class="flabel">Orario (' + (b.slot_minutes || 30) + ' minuti)</span><div class="pick times">' + day.times.map(function (t) { return '<button type="button" data-act="bookTime" data-v="' + t + '" aria-pressed="' + (b.time === t) + '">' + t + "</button>"; }).join("") + "</div></div>" +
      field("Di cosa vuoi parlare? (facoltativo)", '<textarea name="note" rows="2" maxlength="1000">' + esc(b.note || "") + "</textarea>") +
      '<div class="actions"><button type="button" class="btn ghost" data-act="close">Annulla</button><button class="btn"' + (b.time ? "" : " disabled") + ">" + (b.time ? "Conferma " + fmtDate(day.date) + " alle " + b.time : "Scegli un orario") + "</button></div></form>";
  }
  function bookPick(key, v) { var b = S.ui.book, ta = dlg.querySelector("[name=note]"); if (ta) b.note = ta.value; b[key] = v; if (key === "date") b.time = ""; drawModal(); }
  function clientShell() {
    return '<div class="portal"><header class="p-head"><img src="/assets/logo/logo.svg" alt="Varco" width="94" height="32"><div class="row"><button class="btn ghost sm" data-act="myPw">' + ico("key") + '<span class="hide-s">Cambia password</span></button><button class="btn ghost sm" data-act="logout">' + ico("logout") + '<span class="hide-s">Esci</span></button></div></header>' +
      (store.mode === "demo" ? '<div class="demo-bar">Modalità demo — così vede il portale un cliente.</div>' : "") + '<main class="p-main">' + portal(S.me.client_id, false) + "</main></div>";
  }
  function viewPreview(cid) {
    return '<div class="preview-bar"><a class="back" href="#/clienti/' + cid + '">' + ico("back") + 'Torna alla scheda</a><span>Anteprima: è quello che vede il cliente (note interne e bozze escluse).</span></div><div class="portal embedded"><div class="p-main">' + portal(cid, true) + "</div></div>";
  }

  /* ----------------------------------------------------------- azioni ---- */
  function simpleForm(title, name, id, fieldsHtml, btn, delAct) {
    return "<h2>" + title + '</h2><form class="form" data-form="' + name + '" data-id="' + (id || "") + '">' + fieldsHtml + '<div class="actions">' + (delAct ? '<button type="button" class="link bad" data-act="' + delAct + '" data-id="' + id + '">Elimina</button>' : "") + '<button type="button" class="btn ghost" data-act="close">Annulla</button><button class="btn">' + (btn || "Salva") + "</button></div></form>";
  }
  function clientLinkFields(c) {
    var l = c.links || {}, mine = c.id ? T("projects").filter(function (p) { return p.client_id === c.id; }).map(function (p) { return p.service; }) : [];
    var useful = function (d) { return d[3].some(function (s) { return mine.indexOf(s) >= 0; }); };
    var defs = CRM.CLIENT_LINKS.slice().sort(function (a, b) { return (useful(a) ? 0 : 1) - (useful(b) ? 0 : 1); });
    return '<fieldset class="linkset"><legend>Link <span class="dim small">— compaiono sulla card del cliente. Per i social basta il nome del profilo.</span></legend><div class="g2">' + defs.map(function (d) { return field(d[1] + (useful(d) ? " · utile per i suoi servizi" : ""), input("link_" + d[0], l[d[0]], 'placeholder="' + (d[2] ? "@nomeprofilo o indirizzo" : "esempio.it") + '" inputmode="url"')); }).join("") + "</div></fieldset>";
  }
  function clientForm(c) { c = c || {}; return simpleForm(c.id ? "Modifica cliente" : "Nuovo cliente", "client", c.id, '<div class="g2">' + field("Azienda", input("company", c.company)) + field("Referente *", input("name", c.name, "required")) + field("Email", input("email", c.email, 'type="email"')) + field("Telefono", input("phone", c.phone, 'type="tel"')) + "</div>" + clientLinkFields(c) + field("Note interne", '<textarea name="notes" rows="3">' + esc(c.notes) + "</textarea>"), null, c.id ? "delClient" : null); }
  function projectForm(p, cid) {
    var isNew = !p; p = p || { status: "attivo", service: CRM.SERVICES[0].id };
    return simpleForm(isNew ? "Aggiungi un servizio" : "Modifica progetto", isNew ? "projectNew" : "project", isNew ? cid : p.id,
      (isNew ? field("Servizio *", '<select name="service">' + CRM.SERVICES.map(function (s) { return opt(s.id, s.label, p.service); }).join("") + "</select>") : "") + field("Titolo del progetto", input("title", p.title, isNew ? 'placeholder="Lascia vuoto per usare il nome del servizio"' : "required")) +
      (isNew ? '<p class="dim small">Le fasi tipiche del servizio vengono create da sole: poi le puoi rinominare, spostare o togliere.</p>' : '<div class="g2">' + field("Data di avvio", input("start_date", p.start_date, 'type="date"')) + field("Consegna prevista", input("due_date", p.due_date, 'type="date"')) + "</div>" + field("A che punto siamo (lo legge il cliente)", '<textarea name="summary" rows="3">' + esc(p.summary) + "</textarea>")), isNew ? "Aggiungi" : null, isNew ? null : "delProject");
  }
  function taskForm(t) { return simpleForm("Modifica scadenza", "task", t.id, field("Titolo", input("title", t.title, "required")) + '<div class="g2">' + field("Data", input("due_date", t.due_date, 'type="date"')) + field("A carico di", '<select name="side">' + opt("varco", "Noi", t.side) + opt("cliente", "Il cliente", t.side) + "</select>") + '</div><label class="check"><input type="checkbox" name="client_visible"' + (t.client_visible ? " checked" : "") + "> Visibile al cliente</label>", null, "delTask"); }
  function reportForm(r, p) {
    var isNew = !r, prev = T("reports").filter(function (x) { return x.project_id === p.id; }).sort(by("period")).pop();
    var labels = isNew ? (prev && (prev.metrics || []).length ? prev.metrics.map(function (m) { return m.label; }) : svc(p.service).metrics) : [];
    var rows = (isNew ? labels.map(function (l) { return { label: l, value: "" }; }) : (r.metrics || []).slice()).concat([{ label: "", value: "" }, { label: "", value: "" }]);
    var d = new Date(); d.setMonth(d.getMonth() - 1); r = r || { period: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01", title: "Report " + svc(p.service).label, published: false };
    return simpleForm(isNew ? "Nuovo report" : "Modifica report", "report", isNew ? "new:" + p.id : r.id, '<div class="g2">' + field("Mese di riferimento *", input("period", String(r.period).slice(0, 7), 'type="month" required')) + field("Titolo", input("title", r.title)) + "</div>" +
      field("In sintesi: cosa è andato bene e cosa no", '<textarea name="summary" rows="3">' + esc(r.summary) + "</textarea>") + field("Link al report completo (PDF, Drive, Looker…)", input("url", r.url, 'type="url" placeholder="https://"')) +
      '<fieldset><legend>Numeri del mese</legend><p class="dim small">Usa sempre gli stessi nomi: il portale li collega mese su mese per disegnare l\'andamento.</p><div class="mrows">' + rows.map(function (m) { return '<div class="mrow">' + input("m_label", m.label, 'placeholder="Metrica" aria-label="Metrica"') + input("m_value", m.value, 'type="number" step="any" placeholder="Valore" aria-label="Valore"') + "</div>"; }).join("") + "</div></fieldset>" +
      '<label class="check"><input type="checkbox" name="published"' + (r.published ? " checked" : "") + "> Pubblicato (visibile al cliente)</label>", null, isNew ? null : "delReport");
  }
  function confirmDo(msg, fn) { if (window.confirm(msg)) run(fn); }
  async function run(fn) { try { await fn(); refresh(); } catch (e) { console.error(e); toast(e.message || "Qualcosa è andato storto.", true); refresh(); } }

  var A = {
    close: closeModal,
    logout: function () { run(async function () { await store.signOut(); S.me = null; S.db = null; S.urls = {}; closeModal(); location.hash = "#/"; }); },
    demo: function (d) { run(async function () { await store.signIn(d.as === "team" ? "team@demo.varco" : "cliente@demo.varco", "demo"); await enter(); }); },
    resetDemo: function () { confirmDo("Ripristinare i dati demo? Le modifiche fatte qui vanno perse.", async function () { store.resetDemo(); S.me = null; location.hash = "#/"; }); },
    newLead: function () { S.ui.draft = null; openModal(function () { return leadForm(S.ui.draft); }); },
    editLead: function (d) { S.ui.draft = Object.assign({}, get("leads", d.id)); openModal(function () { return leadForm(S.ui.draft); }); },
    openLead: function (d) { openLead(d.id); },
    leadView: function (d) { S.ui.leadView = d.v; render(); },
    stage: function (d) { moveLead(d.id, d.to); },
    convert: function (d) { openModal(function () { return convertForm(d.id); }); },
    delLead: function (d) { confirmDo("Eliminare questo lead e la sua cronologia?", async function () { closeModal(); await del("leads", d.id); }); },
    csv: exportCsv,
    cService: function (d) { S.ui.cService = d.v; render(); },
    newClient: function () { openModal(function () { return clientForm(); }); },
    editClient: function (d) { openModal(function () { return clientForm(get("clients", d.id)); }); },
    delClient: function (d) { confirmDo("Eliminare il cliente con tutti i suoi progetti, scadenze e report? Non si può annullare.", async function () { closeModal(); await del("clients", d.id); location.hash = "#/clienti"; }); },
    access: function (d) { S.ui.creds = ""; openModal(function () { return accessModal(d.id); }); },
    proj: function (d) { S.ui.proj[d.cid] = d.pid; render(); },
    goProject: function (d) { var p = get("projects", d.pid); if (p) S.ui.proj[p.client_id] = p.id; },
    tab: function (d) { S.ui.tab[d.pid] = d.v; render(); },
    newProject: function (d) { openModal(function () { return projectForm(null, d.id); }); },
    editProject: function (d) { openModal(function () { return projectForm(get("projects", d.id)); }); },
    delProject: function (d) { confirmDo("Eliminare questo progetto con fasi, scadenze, aggiornamenti e report?", async function () { closeModal(); await del("projects", d.id); }); },
    phase: function (d) { var m = get("milestones", d.id), next = { da_fare: "in_corso", in_corso: "fatto", fatto: "da_fare" }[m.status]; run(function () { return upd("milestones", m.id, { status: next, done_at: next === "fatto" ? new Date().toISOString() : null }); }); },
    phaseUp: function (d) { var m = get("milestones", d.id), list = T("milestones").filter(function (x) { return x.project_id === m.project_id; }).sort(by("position")), i = list.indexOf(m), o = list[i - 1]; if (!o) return; run(async function () { var a = m.position, b = o.position; if (a === b) a = b + 1; await upd("milestones", m.id, { position: b }); await upd("milestones", o.id, { position: a }); }); },
    phaseRename: function (d) { var m = get("milestones", d.id), t = window.prompt("Nome della fase", m.title); if (t && t.trim()) run(function () { return upd("milestones", m.id, { title: t.trim() }); }); },
    phaseDel: function (d) { confirmDo("Togliere questa fase?", function () { return del("milestones", d.id); }); },
    editTask: function (d) { openModal(function () { return taskForm(get("tasks", d.id)); }); },
    delTask: function (d) { run(async function () { closeModal(); await del("tasks", d.id); }); },
    delUpdate: function (d) { confirmDo("Eliminare questo messaggio?", function () { return del("updates", d.id); }); },
    newReport: function (d) { openModal(function () { return reportForm(null, get("projects", d.id)); }); },
    editReport: function (d) { var r = get("reports", d.id); openModal(function () { return reportForm(r, get("projects", r.project_id)); }); },
    delReport: function (d) { confirmDo("Eliminare questo report?", async function () { closeModal(); await del("reports", d.id); }); },
    pStatus: function (d) { S.ui.pStatus = S.ui.pStatus === d.v ? "" : d.v; render(); },
    pCov: function () { S.ui.pCov = !S.ui.pCov; render(); },
    pSvc: function (d) { S.ui.pService = S.ui.pService === d.v ? "" : d.v; S.ui.pCov = true; render(); },
    newProspect: function () { openModal(function () { return prospectForm(); }); },
    editProspect: function (d) { openModal(function () { return prospectForm(get("prospects", d.id)); }); },
    openProspect: function (d) { openProspect(d.id); },
    pImport: function () { openModal(importForm); },
    pStage: function (d) { var p = get("prospects", d.id); if (!p || p.status === d.to) return; if (d.to === "risposta" && !p.lead_id) return A.pReplied(d); if (d.to === "scartato") return A.pDiscard(d); if (d.to === "inviato" && !p.sent_at) return A.pSent(d); run(function () { return setProspect(d.id, { status: d.to }); }); },
    pCopy: function (d) { var t = fullText(get("prospects", d.id), d.which); if (!t.trim()) return toast("Il messaggio è vuoto: scrivilo prima.", true); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiato."); }, function () { toast("Copia non riuscita: seleziona il testo a mano.", true); }); },
    pBrief: function (d) { var p = get("prospects", d.id), t = JSON.stringify({ company: p.company, website: p.website, contact_name: p.contact_name, sector: p.sector, city: p.city, services: p.services, research: p.research, angle: p.angle }, null, 2); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Scheda copiata: incollala all'agente video."); }, function () { toast("Copia non riuscita.", true); }); },
    pSent: function (d) { run(async function () { await setProspect(d.id, { status: "inviato", sent_at: new Date().toISOString(), followup_due: CRM.isoDay(5) }); toast("Segnato come inviato. Follow-up in calendario tra 5 giorni."); }); },
    pFollowSent: function (d) { run(function () { return setProspect(d.id, { status: "followup", followup_sent_at: new Date().toISOString(), followup_due: null }); }); },
    pReplied: function (d) { confirmDo("Creare un lead da questo prospect? Passa nel funnel dei lead come Organico.", async function () {
      var p = get("prospects", d.id), ch = { instagram: 1, facebook: 1, linkedin: 1, email: 1 }[p.channel] ? p.channel : "altro";
      var l = await ins("leads", { name: p.contact_name || p.company, company: p.company, email: p.email || "", phone: p.phone || "", source: "organico", channel: ch, source_detail: "Outreach con video personalizzato", services: p.services || [], stage: "contattato", stage_changed_at: new Date().toISOString(), value: null, next_action: "Rispondere e proporre l'audit", next_action_date: today(), lost_reason: "", lost_from: null, notes: p.research || "", client_id: null });
      await ins("lead_events", { lead_id: l.id, kind: "nota", body: "Lead creato da prospect: ha risposto all'outreach via " + outLabel(p.channel) + ".", author_name: S.me.full_name || S.me.email });
      await setProspect(p.id, { status: "risposta", lead_id: l.id, followup_due: null });
      closeModal(); location.hash = "#/lead/" + l.id;
    }); },
    pDiscard: function (d) { var r = window.prompt("Perché lo scartiamo? (facoltativo)", ""); if (r === null) return; run(function () { return setProspect(d.id, { status: "scartato", discard_reason: r.trim(), followup_due: null }); }); },
    delProspect: function (d) { confirmDo("Eliminare questo prospect?", async function () { closeModal(); await del("prospects", d.id); }); },
    agenda: function (d) { S.ui.agenda = d.v; render(); },
    calDay: function (d) { var c = calState(); c.sel = d.d; c.ym = d.d.slice(0, 7); if (d.view) A.calView({ v: d.view }); else render(); },
    calView: function (d) { var c = calState(); c.view = d.v; c.ym = c.sel.slice(0, 7); try { localStorage.setItem("varco-crm-cal-view", d.v); } catch (e) { /* storage non disponibile */ } render(); },
    calNav: function (d) {
      var c = calState();
      if (d.v === "0") c.sel = today();
      else if (c.view === "mese") { var x = new Date(+c.ym.slice(0, 4), +c.ym.slice(5, 7) - 1 + (+d.v), 1); c.ym = isoOf(x).slice(0, 7); render(); return; }
      else c.sel = addDays(c.sel, (c.view === "settimana" ? 7 : 1) * (+d.v));
      c.ym = c.sel.slice(0, 7); render();
    },
    newEvent: function (d) { openModal(function () { return eventForm(null, d.d, d.t); }); },
    editEvent: function (d) { openModal(function () { var e = get("calendar_events", d.id); return e ? eventForm(e) : "<p>Evento non trovato.</p>"; }); },
    delEvent: function (d) { confirmDo("Eliminare questo evento?", async function () { var e = get("calendar_events", d.id); closeModal(); if (e && e.google_event_id) { try { await store.googleDelete(e.google_event_id); } catch (x) { toast("Eliminato dal CRM, ma non da Google Calendar: " + x.message, true); } } await del("calendar_events", d.id); }); },
    ics: exportIcs,
    photo: function (d) { openModal(function () { var a = get("attachments", d.id); if (!a) return "<p>Foto non trovata.</p>"; return '<figure class="lightbox"><img src="' + esc(S.urls[a.path] || "") + '" alt="' + esc(a.name) + '"><figcaption><span class="dim small">' + esc(a.name) + " · " + fmtTs(a.created_at) + "</span>" + (S.me.role === "staff" ? '<button class="link bad" data-act="delPhoto" data-id="' + a.id + '">Elimina foto</button>' : "") + "</figcaption></figure>"; }, "wide"); },
    delPhoto: function (d) { confirmDo("Eliminare questa foto?", async function () { closeModal(); await del("attachments", d.id); }); },
    delUser: function (d) { confirmDo("Rimuovere questo accesso? La persona non potrà più entrare.", async function () { await store.deleteUser(d.id); await loadData(); toast("Accesso rimosso."); }); },
    resetPw: function (d) { var u = get("profiles", d.id), pw = genPassword(); confirmDo("Generare una nuova password per " + u.email + "? Quella attuale smette di funzionare.", async function () { await store.resetPassword(u.id, pw); S.ui.creds = credsBox(u, pw); }); },
    copyCreds: function () { var t = document.getElementById("credsText").textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copiato."); }, function () { toast("Seleziona il testo e copialo a mano.", true); }); },
    bookOpen: function () { run(async function () { var r = await store.bookingSlots(); S.ui.book = { enabled: r.enabled, days: r.days || [], slot_minutes: r.slot_minutes, kind: "meet", date: r.days && r.days[0] ? r.days[0].date : "", time: "", note: "" }; openModal(bookModal); }); },
    bookKind: function (d) { bookPick("kind", d.v); },
    bookDay: function (d) { bookPick("date", d.v); },
    bookTime: function (d) { bookPick("time", d.v); },
    bookCancel: function (d) { confirmDo("Annullare questo appuntamento?", async function () { await store.cancelBooking(d.id); S.db.calendar_events = T("calendar_events").filter(function (e) { return e.id !== d.id; }); toast("Appuntamento annullato."); }); },
    gConnect: function () { run(async function () { location.href = await store.googleStart(); }); },
    gDisconnect: function () { confirmDo("Scollegare Google Calendar? Gli eventi già creati restano su Google.", async function () { await store.googleDisconnect(); S.google = await store.googleStatus(); }); },
    myPw: function () { openModal(function () { return simpleForm("Cambia password", "myPassword", "", field("Nuova password (min. 8 caratteri)", input("password", "", 'type="password" minlength="8" required autocomplete="new-password"'))); }); }
  };
  function moveLead(id, to) {
    var l = get("leads", id); if (!l || l.stage === to) return;
    if (to === "perso") return openModal(function () { return simpleForm("Perché l'abbiamo perso?", "lost", id, field("Motivo", '<select name="reason">' + CRM.LOST_REASONS.map(function (r) { return opt(r, r, ""); }).join("") + "</select>") + '<p class="dim small">Serve alle statistiche: dopo qualche mese si vede dove si perde di più.</p>', "Segna come perso"); });
    if (to === "vinto" && !l.client_id) return openModal(function () { return convertForm(id); });
    run(function () { return setStage(l, to); });
  }
  function convertForm(id) {
    var l = get("leads", id);
    return simpleForm("Converti in cliente", "convert", id, '<p class="dim">Creiamo la scheda cliente e un progetto per ogni servizio scelto, con le fasi tipiche già pronte. Il lead passa a "Vinto".</p><div class="g2">' + field("Azienda", input("company", l.company)) + field("Referente *", input("name", l.name, "required")) + "</div>" +
      '<fieldset><legend>Servizi venduti</legend><div class="checks">' + CRM.SERVICES.map(function (s) { return '<label><input type="checkbox" name="services" value="' + s.id + '"' + ((l.services || []).indexOf(s.id) >= 0 ? " checked" : "") + "><span>" + s.label + "</span></label>"; }).join("") + "</div></fieldset>", "Crea cliente e progetti");
  }
  function exportCsv() {
    var cols = ["Nome", "Azienda", "Email", "Telefono", "Fonte", "Canale", "Dettaglio fonte", "Servizi", "Fase", "Valore", "Prossimo passo", "Entro il", "Motivo perdita", "Creato il"];
    var q = function (v) { v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var rows = T("leads").filter(leadMatch).map(function (l) { return [l.name, l.company, l.email, l.phone, (CRM.SOURCES[l.source] || {}).label, chanLabel(l), l.source_detail, (l.services || []).map(function (s) { return svc(s).label; }).join(", "), stage(l.stage).label, l.value, l.next_action, l.next_action_date, l.lost_reason, String(l.created_at).slice(0, 10)].map(q).join(";"); });
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + cols.map(q).join(";") + "\n" + rows.join("\n")], { type: "text/csv;charset=utf-8" })); a.download = "lead-varco-" + today() + ".csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  var F = {
    login: async function (v) { await store.signIn(v.email, v.password); await enter(); },
    lead: async function (v, form) {
      var id = form.dataset.id, row = { name: v.name.trim(), company: v.company.trim(), email: v.email.trim(), phone: v.phone.trim(), source: v.source, channel: v.channel, source_detail: v.source_detail.trim(), services: keepOrder(id && get("leads", id).services, v.services), value: v.value === "" ? null : Number(v.value), next_action: v.next_action.trim(), next_action_date: v.next_action_date || null, notes: v.notes.trim() };
      if (id) await upd("leads", id, row);
      else { var l = await ins("leads", Object.assign(row, { stage: "nuovo", stage_changed_at: new Date().toISOString(), lost_reason: "", lost_from: null, client_id: null })); await ins("lead_events", { lead_id: l.id, kind: "nota", body: "Lead creato — " + CRM.SOURCES[l.source].label + (l.channel ? " · " + chanLabel(l) : ""), author_name: S.me.full_name || S.me.email }); }
      closeModal(); if (id) openLead(id); toast(id ? "Lead aggiornato." : "Lead aggiunto.");
    },
    next: async function (v, form) { await upd("leads", form.dataset.id, { next_action: v.next_action.trim(), next_action_date: v.next_action_date || null }); toast("Prossimo passo salvato."); },
    event: async function (v, form) { await ins("lead_events", { lead_id: form.dataset.id, kind: v.kind, body: v.body.trim(), author_name: S.me.full_name || S.me.email }); },
    lost: async function (v, form) { await setStage(get("leads", form.dataset.id), "perso", v.reason); closeModal(); },
    convert: async function (v, form) {
      var l = get("leads", form.dataset.id);
      var c = await ins("clients", { name: v.name.trim(), company: v.company.trim(), email: l.email || "", phone: l.phone || "", notes: "", lead_id: l.id, source: l.source, channel: l.channel });
      for (var i = 0; i < v.services.length; i++) await createProject(c.id, v.services[i]);
      await upd("leads", l.id, { client_id: c.id }); await setStage(get("leads", l.id), "vinto");
      closeModal(); location.hash = "#/clienti/" + c.id; toast("Cliente creato.");
    },
    client: async function (v, form) { var id = form.dataset.id, row = { name: v.name.trim(), company: v.company.trim(), email: v.email.trim(), phone: v.phone.trim(), notes: v.notes.trim(), links: {} };
      var bad = []; CRM.CLIENT_LINKS.forEach(function (d) { var raw = (v["link_" + d[0]] || "").trim(); if (!raw) return; var u = linkUrl(d, raw); if (u) row.links[d[0]] = u; else bad.push(d[1]); });
      if (bad.length) throw new Error("Link non valido: " + bad.join(", ") + ".");
      if (id) await upd("clients", id, row); else { var c = await ins("clients", Object.assign(row, { lead_id: null, source: null, channel: null })); location.hash = "#/clienti/" + c.id; } closeModal(); },
    projectNew: async function (v, form) { var p = await createProject(form.dataset.id, v.service, v.title.trim()); S.ui.proj[form.dataset.id] = p.id; closeModal(); },
    project: async function (v, form) { await upd("projects", form.dataset.id, { title: v.title.trim(), start_date: v.start_date || null, due_date: v.due_date || null, summary: v.summary.trim() }); closeModal(); },
    phaseAdd: async function (v, form) { var ms = T("milestones").filter(function (m) { return m.project_id === form.dataset.id; }); await ins("milestones", { project_id: form.dataset.id, title: v.title.trim(), position: ms.reduce(function (a, m) { return Math.max(a, m.position + 1); }, 0), status: "da_fare", due_date: null, done_at: null }); },
    taskAdd: async function (v, form) { await ins("tasks", { project_id: form.dataset.id, title: v.title.trim(), due_date: v.due_date || null, done: false, done_at: null, side: v.side, client_visible: v.client_visible === "on", notes: "" }); },
    task: async function (v, form) { await upd("tasks", form.dataset.id, { title: v.title.trim(), due_date: v.due_date || null, side: v.side, client_visible: v.client_visible === "on" }); closeModal(); },
    update: function (v, form) { return postUpdate(v, form, "staff"); },
    clientMsg: async function (v, form) { await postUpdate(v, form, "client"); toast("Messaggio inviato."); },
    report: async function (v, form) {
      var labels = [].concat(v.m_label || []), values = [].concat(v.m_value || []), metrics = [];
      labels.forEach(function (l, i) { if (l.trim() && values[i] !== "") metrics.push({ label: l.trim(), value: Number(values[i]) }); });
      var row = { period: v.period + "-01", title: v.title.trim(), summary: v.summary.trim(), url: v.url.trim(), metrics: metrics, published: v.published === "on" }, id = form.dataset.id;
      if (id.indexOf("new:") === 0) await ins("reports", Object.assign(row, { project_id: id.slice(4) })); else await upd("reports", id, row);
      closeModal(); toast(row.published ? "Report pubblicato." : "Bozza salvata.");
    },
    prospect: async function (v, form) {
      var id = form.dataset.id, row = { company: v.company.trim(), website: v.website.trim(), sector: v.sector.trim(), city: v.city.trim(), province: v.province.trim().toUpperCase(), score: v.score ? Math.min(5, Math.max(1, Math.round(+v.score))) : null, contact_name: v.contact_name.trim(), phone: v.phone.trim(), email: v.email.trim(), instagram: v.instagram.trim(), facebook: v.facebook.trim(), linkedin: v.linkedin.trim(), services: keepOrder(id && get("prospects", id).services, v.services), channel: v.channel, video_url: v.video_url.trim(), research: v.research.trim(), angle: v.angle.trim(), notes: v.notes.trim() };
      if (id) await upd("prospects", id, row); else id = (await ins("prospects", Object.assign(row, { status: "trovato", message: "", followup_message: "", sent_at: null, followup_due: null, followup_sent_at: null, lead_id: null, discard_reason: "", region: "", tiktok: "", has_site: null, site_notes: "", social: {}, ads_active: null, ads_count: null, google_reviews: null, google_rating: null, service_fit: {}, checked_at: null }))).id;
      closeModal(); openProspect(id);
    },
    pMsg: async function (v, form, btn) {
      var id = form.dataset.id, go = btn && btn.value, patch = { message: v.message.trim(), followup_message: v.followup_message.trim() };
      if (go === "approve" || go === "review") { if (!patch.message) throw new Error("Scrivi il messaggio prima di " + (go === "approve" ? "approvarlo." : "mandarlo in revisione.")); patch.status = go === "approve" ? "pronto" : "revisione"; }
      await upd("prospects", id, patch);
      if (go === "approve") { var next = T("prospects").find(function (p) { return p.status === "revisione"; }); toast(next ? "Approvato. Avanti il prossimo." : "Approvato. Coda di revisione vuota."); if (next) openProspect(next.id); }
      else toast("Salvato.");
    },
    pImport: async function (v) {
      var data; try { data = JSON.parse(v.json); } catch (e) { throw new Error("Il testo non è un JSON valido: " + e.message); }
      if (data && !Array.isArray(data) && Array.isArray(data.prospects)) data = data.prospects;
      if (!Array.isArray(data)) throw new Error("Mi aspetto un elenco: [ { \"company\": … }, … ]");
      var have = {}, ok = 0, skip = 0, str = function (x) { return x == null ? "" : String(x).trim().slice(0, 4000); };
      var host = function (w) { return String(w || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, ""); }, sites = {};
      var num = function (x, lo, hi) { x = Number(x); return x == null || isNaN(x) || x < lo || x > hi ? null : x; }, bool = function (x) { return x === true || x === false ? x : null; }, day = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x || "") ? x : null; };
      T("prospects").forEach(function (p) { have[p.company.toLowerCase()] = 1; if (host(p.website)) sites[host(p.website)] = 1; });
      for (var i = 0; i < data.length; i++) {
        var d = data[i] || {}, name = str(d.company);
        if (!name || have[name.toLowerCase()] || (host(d.website) && sites[host(d.website)])) { skip++; continue; }
        have[name.toLowerCase()] = 1; if (host(d.website)) sites[host(d.website)] = 1;
        var social = {}, fit = {};
        CRM.SOCIALS.forEach(function (s) { var x = d.social && d.social[s[0]]; if (x && typeof x === "object") social[s[0]] = { followers: num(x.followers, 0, 1e9), level: num(x.level, 0, 3) || 0, last_post: day(x.last_post) }; });
        CRM.SERVICES.forEach(function (s) { var v = d.service_fit && num(d.service_fit[s.id], 1, 5); if (v) fit[s.id] = Math.round(v); });
        var msg = str(d.message), chan = CRM.OUT_CHANNELS.some(function (c) { return c[0] === d.channel; }) ? d.channel : d.email ? "email" : d.instagram ? "instagram" : d.phone ? "telefono" : "email";
        await ins("prospects", { company: name, website: str(d.website), sector: str(d.sector), city: str(d.city), contact_name: str(d.contact_name), email: str(d.email), phone: str(d.phone), instagram: str(d.instagram), facebook: str(d.facebook), linkedin: str(d.linkedin),
          services: (Array.isArray(d.services) ? d.services : []).filter(function (x) { return CRM.SERVICES.some(function (y) { return y.id === x; }); }), research: str(d.research), angle: str(d.angle), video_url: /^https?:\/\//.test(str(d.video_url)) ? str(d.video_url) : "", message: msg, followup_message: str(d.followup_message), channel: chan,
          status: msg ? "revisione" : "trovato", sent_at: null, followup_due: null, followup_sent_at: null, lead_id: null, notes: str(d.notes), discard_reason: "",
          province: str(d.province).slice(0, 4).toUpperCase(), region: str(d.region), tiktok: str(d.tiktok), has_site: bool(d.has_site), site_notes: str(d.site_notes), social: social, ads_active: bool(d.ads_active), ads_count: num(d.ads_count, 0, 100000), google_reviews: num(d.google_reviews, 0, 1e7), google_rating: num(d.google_rating, 0, 5), score: num(d.score, 1, 5) && Math.round(num(d.score, 1, 5)), service_fit: fit, checked_at: day(d.checked_at) });
        ok++;
      }
      closeModal(); toast(ok + " importati" + (skip ? ", " + skip + " saltati (senza nome o già presenti per nome o sito)" : "") + ".");
    },
    book: async function (v) {
      var b = S.ui.book; if (!b.time) throw new Error("Scegli un orario.");
      var r = await store.book({ date: b.date || b.days[0].date, time: b.time, kind: b.kind, note: v.note });
      T("calendar_events").push(r.event); closeModal();
      toast("Fatto: " + fmtDate(r.event.date) + " alle " + hm(r.event.time) + "." + (r.google ? " Ti è arrivato l'invito via email." : ""));
    },
    bookingSettings: async function (v) {
      var days = v.days.map(Number), row = { enabled: v.enabled === "on", days: days, start_time: v.start_time, end_time: v.end_time, slot_minutes: +v.slot_minutes, notice_hours: Math.max(0, +v.notice_hours || 0), horizon_days: Math.min(90, Math.max(1, +v.horizon_days || 21)) };
      if (!days.length) throw new Error("Scegli almeno un giorno.");
      if (row.start_time >= row.end_time) throw new Error("L'orario di fine deve venire dopo quello di inizio.");
      var cur = T("booking_settings")[0];
      if (cur) await upd("booking_settings", cur.id, row); else await ins("booking_settings", row);
      toast("Disponibilità salvata.");
    },
    calEvent: async function (v, form) {
      var id = form.dataset.id, row = { title: v.title.trim(), kind: v.kind, date: v.date, time: v.time || null, end_time: v.end_time || null, link: v.link.trim(), notes: v.notes.trim(), client_id: v.rel.indexOf("c:") === 0 ? v.rel.slice(2) : null, lead_id: v.rel.indexOf("l:") === 0 ? v.rel.slice(2) : null };
      row.client_visible = v.client_visible === "on" && !!row.client_id;
      var old = id && get("calendar_events", id), saved = id ? await upd("calendar_events", id, row) : await ins("calendar_events", row), gmsg = "";
      if (S.google.connected && (v.gcal === "on" || (old && old.google_event_id))) {
        try { var ge = await store.googleSync(saved.id), gi = T("calendar_events").findIndex(function (x) { return x.id === saved.id; }); if (gi >= 0) T("calendar_events")[gi] = ge; gmsg = ge.link && !row.link ? " Link Meet creato." : " Anche su Google Calendar."; }
        catch (x) { closeModal(); toast("Salvato nel CRM, ma non su Google Calendar: " + x.message, true); return; }
      }
      if (S.ui.cal) { S.ui.cal.sel = row.date; S.ui.cal.ym = row.date.slice(0, 7); }
      closeModal(); toast((id ? "Evento aggiornato." : "Evento aggiunto.") + gmsg);
    },
    staffAdd: async function (v) { var pw = genPassword(), u = await store.createUser({ email: v.email.trim(), password: pw, full_name: v.full_name.trim(), role: "staff" }); await loadData(); S.ui.creds = credsBox(u, pw); openModal(function () { return "<h2>Collega aggiunto</h2>" + S.ui.creds; }); },
    clientAccess: async function (v, form) { var pw = genPassword(), u = await store.createUser({ email: v.email.trim(), password: pw, full_name: v.full_name.trim(), role: "client", client_id: form.dataset.id }); await loadData(); S.ui.creds = credsBox(u, pw); },
    myPassword: async function (v) { await store.changePassword(v.password); closeModal(); toast("Password cambiata."); }
  };
  async function postUpdate(v, form, role) {
    var files = form.querySelector("input[type=file]").files, body = v.body.trim();
    if (!body && !files.length) throw new Error("Scrivi un messaggio o allega una foto.");
    var photos = await preparePhotos(files);
    var u = await ins("updates", { project_id: form.dataset.id, body: body, author_id: S.me.id, author_name: S.me.full_name || (role === "staff" ? "Varco" : "Cliente"), author_role: role, client_visible: role === "client" || v.client_visible === "on" });
    if (photos.length) { toast("Caricamento foto…"); await addPhotos(photos, { project_id: form.dataset.id, update_id: u.id }); }
  }
  var C = {
    pStatusSel: function (el) { S.ui.pStatus = el.value; render(); },
    pService: function (el) { S.ui.pService = el.value; render(); },
    pFilter: function (el) { S.ui[el.dataset.k] = el.value; render(); },
    pDue: function (el) { run(function () { return upd("prospects", el.dataset.id, { followup_due: el.value || null }); }); },
    pFile: function (el) { var f = el.files[0]; if (!f) return; f.text().then(function (t) { el.form.querySelector("[name=json]").value = t; }); },
    pickPhotos: function (el) { el.nextElementSibling.textContent = el.files.length ? el.files.length + " foto " + (el.files.length === 1 ? "pronta" : "pronte") : "Allega foto"; },
    phasePhotos: function (el) { var m = get("milestones", el.dataset.id); toast("Caricamento foto…"); run(async function () { await addPhotos(await preparePhotos(el.files), { project_id: m.project_id, milestone_id: m.id }); toast("Foto aggiunte."); }); },
    fSource: function (el) { S.ui.fSource = el.value; render(); },
    fService: function (el) { S.ui.fService = el.value; render(); },
    srcPick: function (el) { var f = el.form, v = values(f); S.ui.draft = Object.assign(S.ui.draft || {}, v, { id: f.dataset.id || undefined, source: el.value, channel: CRM.SOURCES[el.value].channels[0][0] }); drawModal(); },
    taskDone: function (el) { var id = el.dataset.id, done = el.checked; run(async function () { if (S.me.role === "client") { var r = await store.completeClientTask(id, done); var i = T("tasks").findIndex(function (t) { return t.id === id; }); if (i >= 0) T("tasks")[i] = r; toast(done ? "Segnato come fatto. Grazie!" : "Riaperto."); } else await upd("tasks", id, { done: done, done_at: done ? new Date().toISOString() : null }); }); },
    phaseDate: function (el) { run(function () { return upd("milestones", el.dataset.id, { due_date: el.value || null }); }); },
    projStatus: function (el) { run(function () { return upd("projects", el.dataset.id, { status: el.value }); }); },
    reportsIncl: function (el) { run(function () { return upd("projects", el.dataset.id, { reports_included: el.checked }); }); }
  };
  /* Il primo servizio è quello principale: salvando una scheda esistente l'ordine già salvato resta, i servizi nuovi vanno in coda. */
  function keepOrder(saved, picked) {
    var kept = (saved || []).filter(function (x) { return picked.indexOf(x) >= 0; });
    return kept.concat(picked.filter(function (x) { return kept.indexOf(x) < 0; }));
  }
  function values(form) {
    var fd = new FormData(form), v = { services: [] };
    fd.forEach(function (val, key) { if (key === "services") v.services.push(val); else if (key in v) v[key] = [].concat(v[key], val); else v[key] = val; });
    return v;
  }

  /* ----------------------------------------------------------- eventi ---- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]"); if (!el) return;
    if (e.target.closest("input, select, textarea, label") && el.tagName !== "BUTTON" && !e.target.closest("button")) return;
    var fn = A[el.dataset.act]; if (!fn) return;
    if (el.tagName !== "A") e.preventDefault();
    fn(el.dataset, el);
  });
  document.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.matches('[data-act][tabindex]')) { e.preventDefault(); e.target.click(); } });
  document.addEventListener("submit", function (e) {
    var form = e.target.closest("form[data-form]"); if (!form) return;
    e.preventDefault();
    var fn = F[form.dataset.form], btn = form.querySelector("button:not([type=button])"); if (!fn || form.dataset.busy) return;
    form.dataset.busy = "1"; if (btn) btn.disabled = true;
    var v = values(form);
    Promise.resolve().then(function () { return fn(v, form, e.submitter); }).then(function () { refresh(); }, function (err) { console.error(err); toast(err.message || "Qualcosa è andato storto.", true); delete form.dataset.busy; if (btn) btn.disabled = false; });
  });
  document.addEventListener("change", function (e) { var el = e.target.closest("[data-chg]"); if (el && C[el.dataset.chg]) C[el.dataset.chg](el); });
  document.addEventListener("input", function (e) { if (e.target.dataset && e.target.dataset.inp === "pq") { S.ui.pq = e.target.value; var pb = document.getElementById("prospectBody"); if (pb) pb.innerHTML = prospectRows(); }
    if (e.target.dataset && e.target.dataset.inp === "q") { S.ui.q = e.target.value; var b = document.getElementById("leadBody"); if (b) b.innerHTML = leadBody(); } });

  /* trascinamento delle schede tra le fasi */
  var dragId = null;
  document.addEventListener("dragstart", function (e) { var c = e.target.closest && e.target.closest(".lcard"); if (!c) return; dragId = c.dataset.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); c.classList.add("dragging"); });
  document.addEventListener("dragend", function () { dragId = null; document.querySelectorAll(".dragging,.over").forEach(function (n) { n.classList.remove("dragging", "over"); }); });
  document.addEventListener("dragover", function (e) { var col = dragId && e.target.closest && e.target.closest(".col"); if (!col) return; e.preventDefault(); document.querySelectorAll(".col.over").forEach(function (n) { if (n !== col) n.classList.remove("over"); }); col.classList.add("over"); });
  document.addEventListener("drop", function (e) { var col = dragId && e.target.closest && e.target.closest(".col"); if (!col) return; e.preventDefault(); var id = dragId; dragId = null; moveLead(id, col.dataset.stage); });

  enter().catch(function (e) { console.error(e); app.innerHTML = '<div class="login"><div class="login-card"><h1>Impossibile avviare il CRM</h1><p class="dim">' + esc(e.message) + "</p></div></div>"; });
})();
