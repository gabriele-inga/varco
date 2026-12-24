/* Varco CRM — costanti di dominio e dati demo.
 * Servizi, fasi tipo e metriche tipo rispecchiano le 11 pagine in /servizi. */
(function () {
  "use strict";
  var CRM = (window.CRM = window.CRM || {});

  CRM.SERVICES = [
    { id: "web-design", label: "Web design", recurring: false,
      phases: ["Brief e contenuti", "Wireframe", "Design", "Sviluppo", "Revisioni", "Messa online"],
      metrics: ["Visite", "Richieste di contatto", "Tasso di conversione %"] },
    { id: "web-app", label: "Web app", recurring: false,
      phases: ["Analisi dei requisiti", "Prototipo", "Sviluppo", "Test", "Rilascio", "Assistenza post-rilascio"],
      metrics: ["Utenti attivi", "Operazioni completate", "Tempo medio di risposta (s)"] },
    { id: "ottimizzazione-sito", label: "Ottimizzazione sito", recurring: false,
      phases: ["Audit tecnico", "Piano degli interventi", "Interventi", "Verifica dei risultati"],
      metrics: ["Punteggio prestazioni", "Tempo di caricamento (s)", "Tasso di conversione %"] },
    { id: "seo", label: "SEO", recurring: true,
      phases: ["Audit SEO", "Ricerca parole chiave", "Ottimizzazione on-page", "Contenuti", "Monitoraggio mensile"],
      metrics: ["Clic organici", "Impression", "Posizione media"] },
    { id: "social-media-marketing", label: "Social media marketing", recurring: true,
      phases: ["Onboarding e accessi", "Strategia e piano editoriale", "Produzione contenuti", "Pubblicazione", "Analisi mensile"],
      metrics: ["Follower", "Copertura", "Interazioni"] },
    { id: "campagne-ads", label: "Campagne ads", recurring: true,
      phases: ["Onboarding e accessi", "Strategia e budget", "Tracciamento", "Creatività", "Campagne attive", "Ottimizzazione"],
      metrics: ["Spesa €", "Lead", "Costo per lead €", "ROAS"] },
    { id: "email-marketing", label: "Email marketing", recurring: true,
      phases: ["Setup piattaforma", "Pulizia della lista", "Template", "Calendario invii", "Invii attivi"],
      metrics: ["Email inviate", "Tasso di apertura %", "Tasso di clic %"] },
    { id: "automazione-email", label: "Automazione email", recurring: false,
      phases: ["Mappa dei flussi", "Scrittura delle sequenze", "Configurazione", "Test", "Attivazione"],
      metrics: ["Contatti nei flussi", "Tasso di apertura %", "Conversioni"] },
    { id: "chatbot", label: "Chatbot", recurring: false,
      phases: ["Raccolta contenuti", "Configurazione", "Addestramento", "Test", "Messa online", "Affinamento"],
      metrics: ["Conversazioni", "Contatti raccolti", "Risolte senza operatore %"] },
    { id: "agente-vocale", label: "Agente vocale", recurring: false,
      phases: ["Script e casi d'uso", "Configurazione della voce", "Integrazione agenda", "Test chiamate", "Attivazione"],
      metrics: ["Chiamate gestite", "Appuntamenti fissati", "Durata media (min)"] },
    { id: "video-ai", label: "Video AI", recurring: false,
      phases: ["Brief", "Script", "Produzione", "Revisioni", "Consegna"],
      metrics: ["Video consegnati", "Visualizzazioni"] }
  ];

  /* Il funnel segue il metodo Varco: prima l'audit, poi il preventivo. */
  CRM.STAGES = [
    { id: "nuovo", label: "Nuovo" },
    { id: "contattato", label: "Contattato" },
    { id: "audit_fissato", label: "Audit fissato" },
    { id: "audit_fatto", label: "Audit fatto" },
    { id: "preventivo", label: "Preventivo inviato" },
    { id: "trattativa", label: "Trattativa" },
    { id: "vinto", label: "Vinto" },
    { id: "perso", label: "Perso" }
  ];

  CRM.SOURCES = {
    ads: { label: "Ads", detail: "Campagna / annuncio",
      channels: [["meta", "Meta (Facebook / Instagram)"], ["google", "Google"], ["linkedin", "LinkedIn"], ["tiktok", "TikTok"], ["altro", "Altro"]] },
    pr: { label: "PR", detail: "Chi ce l'ha presentato / dove",
      channels: [["passaparola", "Passaparola"], ["network", "Network"], ["evento", "Evento"], ["partner", "Partner"]] },
    organico: { label: "Organico", detail: "Post, newsletter o pagina",
      channels: [["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["email", "Email"], ["sito", "Sito / ricerca Google"], ["altro", "Altro"]] },
    sito: { label: "Sito", detail: "Pagina o modulo",
      channels: [["modulo-contatti", "Modulo contatti"], ["chatbot", "Chatbot"], ["altro", "Altro"]] }
  };

  CRM.EVENT_KINDS = [["nota", "Nota"], ["chiamata", "Chiamata"], ["email", "Email"], ["messaggio", "Messaggio"], ["incontro", "Incontro"]];
  CRM.LOST_REASONS = ["Prezzo", "Tempistiche", "Ha scelto un altro fornitore", "Non risponde più", "Non è il momento", "Non in target", "Altro"];
  CRM.TABLES = ["profiles", "leads", "lead_events", "clients", "projects", "milestones", "tasks", "updates", "reports", "attachments", "calendar_events", "prospects", "booking_settings"];
  CRM.BOOKING_DEFAULTS = { enabled: true, days: [1, 2, 3, 4, 5], start_time: "09:30", end_time: "18:00", slot_minutes: 30, notice_hours: 24, horizon_days: 21 };
  /* Outreach: dal nome trovato dall'agente fino alla risposta. L'invio lo fa
     sempre una persona: il CRM prepara, non spedisce. */
  CRM.PROSPECT_STAGES = [["trovato", "Trovato"], ["revisione", "Da rivedere"], ["pronto", "Pronto da inviare"], ["inviato", "Inviato"], ["followup", "Follow-up inviato"], ["risposta", "Ha risposto"], ["scartato", "Scartato"]];
  /* Link utili del cliente: [chiave, etichetta, base per chi scrive solo il nome profilo, servizi per cui e' il link piu' utile] */
  CRM.CLIENT_LINKS = [
    ["sito", "Sito", "", ["web-design", "ottimizzazione-sito", "seo", "chatbot"]],
    ["webapp", "Web app", "", ["web-app"]],
    ["instagram", "Instagram", "https://www.instagram.com/", ["social-media-marketing", "campagne-ads", "video-ai"]],
    ["facebook", "Facebook", "https://www.facebook.com/", ["social-media-marketing", "campagne-ads"]],
    ["tiktok", "TikTok", "https://www.tiktok.com/@", ["social-media-marketing", "video-ai"]],
    ["linkedin", "LinkedIn", "https://www.linkedin.com/company/", ["social-media-marketing"]],
    ["youtube", "YouTube", "https://www.youtube.com/@", ["video-ai"]],
    ["altro", "Altro", "", []]
  ];
  CRM.SOCIALS = [["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"]];
  CRM.SOCIAL_LEVELS = ["Assente", "Fermo", "Attivo ma irregolare", "Attivo e curato"];
  CRM.OUT_CHANNELS = [["email", "Email"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"], ["telefono", "Telefono"]];
  CRM.EVENT_TYPES = [["meet", "Meet / videochiamata"], ["chiamata", "Chiamata"], ["incontro", "Incontro di persona"], ["scadenza", "Scadenza"], ["promemoria", "Promemoria"], ["altro", "Altro"]];

  /* ---- dati demo: date relative a oggi, cosi' la demo sembra sempre viva ---- */
  function iso(offsetDays) {
    var d = new Date(); d.setDate(d.getDate() + offsetDays);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function ts(offsetDays) { var d = new Date(); d.setDate(d.getDate() + offsetDays); return d.toISOString(); }
  function month(offset) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01"; }
  CRM.isoDay = iso;

  CRM.seed = function () {
    var n = 0, id = function (p) { return p + "-" + (++n); };
    var db = {}; CRM.TABLES.forEach(function (t) { db[t] = []; });

    db.profiles.push(
      { id: "u-staff", email: "team@demo.varco", password: "demo", full_name: "Team Varco", role: "staff", client_id: null },
      { id: "u-client", email: "cliente@demo.varco", password: "demo", full_name: "Marta Colombo", role: "client", client_id: "c-1" }
    );

    function lead(o, events) {
      var l = Object.assign({ id: id("l"), company: "", email: "", phone: "", source_detail: "", services: [], value: null,
        next_action: "", next_action_date: null, lost_reason: "", lost_from: null, notes: "", client_id: null,
        created_at: ts(-20), stage_changed_at: ts(-3) }, o);
      db.leads.push(l);
      (events || []).forEach(function (e) {
        db.lead_events.push({ id: id("e"), lead_id: l.id, created_at: ts(e[0]), kind: e[1], body: e[2], author_name: "Team Varco" });
      });
      return l;
    }
    lead({ name: "Giulia Ferri", company: "Studio Ferri Architetti", email: "giulia@studioferri.example", phone: "+39 333 1112223", source: "ads", channel: "meta", source_detail: "Campagna audit gratuito — carosello", services: ["web-design", "seo"], stage: "nuovo", value: 3200, next_action: "Prima chiamata", next_action_date: iso(0), created_at: ts(-1), stage_changed_at: ts(-1) },
      [[-1, "nota", "Ha compilato il modulo dall'annuncio. Sito attuale fermo al 2019."]]);
    lead({ name: "Paolo Riva", company: "Riva Serramenti", phone: "+39 340 5556667", source: "pr", channel: "passaparola", source_detail: "Presentato da Marta Colombo", services: ["campagne-ads"], stage: "contattato", value: 1800, next_action: "Richiamare per fissare l'audit", next_action_date: iso(-2), created_at: ts(-9), stage_changed_at: ts(-6) },
      [[-9, "nota", "Segnalato da un cliente."], [-6, "chiamata", "Prima chiamata: interessato, vuole parlarne col socio."]]);
    lead({ name: "Sara Bianco", company: "Bianco Yoga", email: "sara@biancoyoga.example", source: "organico", channel: "instagram", source_detail: "Reel sul metodo audit", services: ["social-media-marketing", "email-marketing"], stage: "audit_fissato", value: 900, next_action: "Audit in videochiamata", next_action_date: iso(2), created_at: ts(-12), stage_changed_at: ts(-4) },
      [[-12, "messaggio", "Ci ha scritto in DM dopo il reel."], [-4, "fase", "Fase: Contattato → Audit fissato"]]);
    lead({ name: "Luca Marino", company: "Marino Auto", email: "luca@marinoauto.example", phone: "+39 347 8889990", source: "ads", channel: "google", source_detail: "Search — agenzia web", services: ["web-app", "agente-vocale"], stage: "audit_fatto", value: 7500, next_action: "Preparare il preventivo", next_action_date: iso(1), created_at: ts(-18), stage_changed_at: ts(-2) },
      [[-2, "incontro", "Audit fatto: gestionale appuntamenti su fogli Excel, perde chiamate fuori orario."]]);
    lead({ name: "Elena Costa", company: "Costa Dental", email: "elena@costadental.example", source: "pr", channel: "evento", source_detail: "Serata associazione commercianti", services: ["chatbot", "automazione-email"], stage: "preventivo", value: 2600, next_action: "Sentire se ha letto il preventivo", next_action_date: iso(3), created_at: ts(-25), stage_changed_at: ts(-5) },
      [[-5, "email", "Preventivo inviato via email."]]);
    lead({ name: "Andrea Gallo", company: "Gallo Vini", email: "andrea@gallovini.example", source: "organico", channel: "email", source_detail: "Newsletter di novembre", services: ["seo", "email-marketing"], stage: "trattativa", value: 4100, next_action: "Mandare versione rivista", next_action_date: iso(5), created_at: ts(-30), stage_changed_at: ts(-1) },
      [[-1, "chiamata", "Chiede di partire solo con la SEO e aggiungere le email dopo tre mesi."]]);
    lead({ name: "Marta Colombo", company: "Colombo Interni", email: "marta@colombointerni.example", phone: "+39 335 2223334", source: "organico", channel: "linkedin", source_detail: "Post sul caso ristorazione", services: ["web-design", "campagne-ads"], stage: "vinto", value: 5400, client_id: "c-1", created_at: ts(-80), stage_changed_at: ts(-60) },
      [[-60, "fase", "Fase: Trattativa → Vinto"]]);
    lead({ name: "Franco De Luca", company: "De Luca Trasporti", source: "ads", channel: "meta", source_detail: "Campagna audit gratuito — video", services: ["web-design"], stage: "perso", value: 2000, lost_reason: "Prezzo", lost_from: "preventivo", created_at: ts(-45), stage_changed_at: ts(-20) },
      [[-20, "fase", "Fase: Preventivo inviato → Perso (Prezzo)"]]);

    db.clients.push(
      { id: "c-1", created_at: ts(-60), name: "Marta Colombo", company: "Colombo Interni", email: "marta@colombointerni.example", phone: "+39 335 2223334", notes: "Preferisce WhatsApp. Chiude il venerdì pomeriggio.", lead_id: null, source: "organico", channel: "linkedin", links: { sito: "https://colombointerni.example/", instagram: "https://www.instagram.com/colombointerni" } },
      { id: "c-2", created_at: ts(-120), name: "Davide Neri", company: "Neri Immobiliare", email: "davide@neriimmobiliare.example", phone: "+39 339 4445556", notes: "", lead_id: null, source: "pr", channel: "network" }
    );

    function project(o, done, inCorso) {
      var svc = CRM.SERVICES.find(function (s) { return s.id === o.service; });
      var p = Object.assign({ id: id("p"), title: svc.label, status: "attivo", start_date: iso(-50), due_date: null, reports_included: svc.recurring, summary: "", created_at: ts(-50) }, o);
      db.projects.push(p);
      svc.phases.forEach(function (title, i) {
        db.milestones.push({ id: id("m"), project_id: p.id, title: title, position: i,
          status: i < done ? "fatto" : (i === done && inCorso ? "in_corso" : "da_fare"),
          due_date: i < done ? iso(-40 + i * 8) : iso((i - done) * 9 + 4), done_at: i < done ? ts(-40 + i * 8) : null });
      });
      return p;
    }
    var p1 = project({ client_id: "c-1", service: "web-design", title: "Nuovo sito Colombo Interni", due_date: iso(24), summary: "Sito vetrina con galleria progetti e modulo preventivo. Siamo in sviluppo: la home e le pagine progetto sono già navigabili in anteprima." }, 3, true);
    var p2 = project({ client_id: "c-1", service: "campagne-ads", title: "Campagne Meta — richieste di preventivo", start_date: iso(-35), summary: "Campagne attive su Facebook e Instagram, ottimizzate sulle richieste di preventivo dal sito." }, 4, true);
    var p3 = project({ client_id: "c-2", service: "seo", title: "SEO locale Neri Immobiliare", start_date: iso(-110), summary: "Posizionamento sulle ricerche di zona e schede Google degli uffici." }, 4, true);
    project({ client_id: "c-2", service: "agente-vocale", title: "Agente vocale per le visite", start_date: iso(-14), due_date: iso(30) }, 1, true);

    function task(pid, title, due, side, done, visible) {
      db.tasks.push({ id: id("t"), project_id: pid, title: title, due_date: iso(due), done: !!done, done_at: done ? ts(due) : null, side: side, client_visible: visible !== false, notes: "", created_at: ts(-10) });
    }
    task(p1.id, "Inviare le foto dei tre progetti mancanti", 2, "cliente");
    task(p1.id, "Approvare i testi della pagina Chi siamo", 6, "cliente");
    task(p1.id, "Consegna anteprima navigabile", 4, "varco");
    task(p1.id, "Rinnovo dominio (interno)", 15, "varco", false, false);
    task(p1.id, "Logo in formato vettoriale", -20, "cliente", true);
    task(p2.id, "Nuove creatività di gennaio", -1, "varco");
    task(p2.id, "Confermare il budget del mese prossimo", 9, "cliente");
    task(p3.id, "Report mensile", 5, "varco");

    function update(pid, days, body, role, visible) {
      db.updates.push({ id: id("up"), project_id: pid, created_at: ts(days), body: body, author_id: role === "client" ? "u-client" : "u-staff",
        author_name: role === "client" ? "Marta Colombo" : "Team Varco", author_role: role, client_visible: visible !== false });
    }
    update(p1.id, -14, "Design approvato. Partiamo con lo sviluppo della home e della galleria.", "staff");
    update(p1.id, -6, "Home e pagina progetto pronte in anteprima. Mancano tre set di foto per completare la galleria.", "staff");
    update(p1.id, -5, "Perfetto, le foto arrivano entro venerdì. Posso cambiare l'ordine dei progetti in galleria?", "client");
    update(p1.id, -5, "Sì: l'ordine si cambia trascinando, ti mostriamo come alla consegna.", "staff");
    update(p1.id, -3, "Nota interna: verificare peso delle immagini prima del go-live.", "staff", false);
    update(p2.id, -8, "Spostato il 20% del budget dal video al carosello: costa meno per richiesta.", "staff");

    function report(pid, m, title, summary, metrics, published) {
      db.reports.push({ id: id("r"), project_id: pid, period: month(m), title: title, summary: summary, url: "", metrics: metrics, published: published !== false, created_at: ts(m * 30) });
    }
    var adsM = function (a, b, c, d) { return [{ label: "Spesa €", value: a }, { label: "Lead", value: b }, { label: "Costo per lead €", value: c }, { label: "ROAS", value: d }]; };
    report(p2.id, -3, "Report campagne", "Mese di avvio: fase di apprendimento, costo per lead ancora alto.", adsM(600, 14, 42.9, 1.8));
    report(p2.id, -2, "Report campagne", "Il carosello supera il video. Costo per lead in discesa.", adsM(650, 22, 29.5, 2.6));
    report(p2.id, -1, "Report campagne", "Mese migliore finora. Due annunci in calo: li sostituiamo a gennaio.", adsM(700, 29, 24.1, 3.1));
    var seoM = function (a, b, c) { return [{ label: "Clic organici", value: a }, { label: "Impression", value: b }, { label: "Posizione media", value: c }]; };
    report(p3.id, -3, "Report SEO", "Schede Google sistemate, prime pagine di zona online.", seoM(410, 12800, 21.4));
    report(p3.id, -2, "Report SEO", "Crescono le ricerche di zona. Posizione media in miglioramento.", seoM(520, 15900, 18.2));
    report(p3.id, -1, "Report SEO", "Calo stagionale delle impression, clic stabili.", seoM(535, 14700, 16.9));
    function prospect(o) { db.prospects.push(Object.assign({ id: id("pr"), created_at: ts(-6), website: "", sector: "", city: "", contact_name: "", email: "", phone: "", instagram: "", facebook: "", linkedin: "", services: [], research: "", angle: "", video_url: "", message: "", followup_message: "", channel: "email", status: "trovato", sent_at: null, followup_due: null, followup_sent_at: null, lead_id: null, notes: "", discard_reason: "", province: "", region: "", tiktok: "", has_site: null, site_notes: "", social: {}, ads_active: null, ads_count: null, google_reviews: null, google_rating: null, score: null, service_fit: {}, checked_at: null }, o)); }
    prospect({ company: "Trattoria Da Piero", website: "trattoriadapiero.example", sector: "Ristorazione", city: "Torino", instagram: "@trattoriadapiero", phone: "+39 011 5550101", services: ["web-design", "social-media-marketing"], province: "TO", region: "Piemonte", has_site: true, site_notes: "Non leggibile da telefono, menu in PDF", social: { instagram: { followers: 2100, level: 3, last_post: iso(-2) }, facebook: { followers: 900, level: 1 } }, ads_active: false, ads_count: 0, google_reviews: 310, google_rating: 4.6, score: 5, service_fit: { "web-design": 5, "social-media-marketing": 3, "campagne-ads": 3, "seo": 2 }, checked_at: iso(-1), channel: "instagram", status: "revisione",
      research: "Sito fermo al 2018, non leggibile da telefono: il menu è un PDF da scaricare. Profilo Instagram attivo (3 post a settimana, 2.100 follower) ma nessun link per prenotare. Scheda Google con 4,6 stelle su 310 recensioni.",
      angle: "Hanno già il pubblico e le recensioni: manca il passaggio dal profilo alla prenotazione.", video_url: "https://example.com/video/da-piero",
      message: "Ciao Piero, sono Gabriele di Varco. Ho guardato il vostro profilo e il sito della trattoria e ho registrato un video di due minuti solo per voi: mostra dove oggi si perde chi vorrebbe prenotare dal telefono e come lo sistemeremmo.\n\nStiamo scegliendo poche attività con cui lavorare a prezzo molto ridotto in cambio di una recensione, se portiamo i risultati promessi. Se ti va di parlarne, mi trovi al 388 864 8509.",
      followup_message: "Ciao Piero, ti lascio anche una bozza della prima schermata del menu come la vedremmo da telefono. Nessun impegno: se non è il momento, basta dirmelo." });
    prospect({ company: "Studio Dentistico Sorriso", website: "studiosorriso.example", sector: "Sanità", city: "Milano", email: "info@studiosorriso.example", phone: "+39 02 5550144", services: ["agente-vocale", "chatbot"], channel: "telefono", status: "revisione",
      research: "Segreteria attiva solo 9–13 e 15–19; fuori orario risponde la segreteria telefonica. Prenotazione online assente. Tre recensioni recenti lamentano la difficoltà a prendere la linea.",
      angle: "Le chiamate perse fuori orario sono appuntamenti persi: un agente vocale le raccoglie.", message: "" });
    prospect({ company: "Ferramenta Bosio", website: "ferramentabosio.example", sector: "Commercio", city: "Cuneo", email: "info@ferramentabosio.example", facebook: "ferramentabosio", services: ["seo", "ottimizzazione-sito"], channel: "email", status: "pronto",
      research: "Sito con catalogo di 400 prodotti ma lento (oltre 6 secondi da telefono) e quasi invisibile nelle ricerche di zona.", angle: "Il catalogo c'è già: va reso trovabile.", video_url: "https://example.com/video/bosio",
      message: "Buongiorno, sono Gabriele di Varco. Ho preparato un breve video sul sito della ferramenta: mostra perché oggi chi cerca i vostri prodotti in zona non vi trova, e cosa cambieremmo. Se le interessa, mi trova al 388 864 8509." });
    prospect({ company: "Palestra Kinesis", website: "kinesis.example", sector: "Fitness", city: "Bologna", instagram: "@kinesis.bologna", services: ["campagne-ads", "email-marketing"], province: "BO", region: "Emilia-Romagna", has_site: true, social: { instagram: { followers: 5400, level: 3 } }, ads_active: true, ads_count: 6, google_reviews: 180, google_rating: 4.4, score: 4, service_fit: { "campagne-ads": 5, "email-marketing": 3 }, checked_at: iso(-5), channel: "instagram", status: "inviato", sent_at: ts(-4), followup_due: iso(1),
      research: "Campagne Meta attive ma tutte verso la home, senza modulo di prova gratuita.", angle: "Stanno già spendendo: va sistemato dove atterrano.", video_url: "https://example.com/video/kinesis",
      message: "Ciao, sono Gabriele di Varco. Ho registrato un video di due minuti sulle vostre campagne…", followup_message: "Ciao, ti lascio un esempio di pagina prova gratuita pensata per Kinesis." });
    prospect({ company: "Agriturismo Le Querce", website: "lequerce.example", sector: "Ospitalità", city: "Asti", services: ["web-design"], channel: "email", status: "trovato", research: "Da approfondire: trovato su una lista di strutture senza prenotazione diretta." });

    function ev(o) { db.calendar_events.push(Object.assign({ id: id("ce"), created_at: ts(-2), kind: "meet", time: null, end_time: null, link: "", notes: "", lead_id: null, client_id: null, client_visible: false, booked_by: null, google_event_id: "" }, o)); }
    db.booking_settings.push(Object.assign({ id: id("bs"), created_at: ts(-30) }, CRM.BOOKING_DEFAULTS));
    ev({ title: "Call di allineamento — Colombo Interni", date: iso(1), time: "10:00", end_time: "10:30", link: "https://meet.google.com/", client_id: "c-1", client_visible: true });
    ev({ title: "Audit in videochiamata — Bianco Yoga", date: iso(2), time: "15:00", end_time: "15:45", link: "https://meet.google.com/" });
    ev({ title: "Riunione interna del lunedì", kind: "incontro", date: iso(6), time: "09:30" });
    ev({ title: "Rinnovo hosting Neri Immobiliare", kind: "scadenza", date: iso(12), client_id: "c-2" });
    return db;
  };
})();
