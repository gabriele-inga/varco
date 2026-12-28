# Varco CRM

CRM interno e portale clienti, sulla stessa area riservata: `https://varcoagency.it/crm`.
Chi entra con un account del team vede il CRM; chi entra con le credenziali da
cliente vede solo i propri progetti.

Come il resto del sito è HTML, CSS e JavaScript senza build. I dati stanno su
Supabase (Postgres + login); i permessi li applica il database, non il browser.

## Cosa c'è dentro

**Per il team**

- **Prospect** — le aziende da contattare per l'outreach, prima che diventino
  lead. Ogni scheda ha la ricerca (cosa non funziona oggi), i servizi adatti, il
  link al video su misura, la bozza del messaggio e del follow-up. Il percorso è
  Trovato → Da rivedere → Pronto da inviare → Inviato → Follow-up inviato → Ha
  risposto. "Approva" passa al prossimo in coda; "Copia" e "Apri canale" portano
  sul canale giusto, ma **l'invio lo fa sempre una persona**; "Segna come inviato"
  mette il follow-up in calendario a 5 giorni; "Ha risposto" crea il lead.
  "Importa" carica la lista preparata dall'agente di ricerca
  (`prompts/prospect-ricerca.md`). Ogni azienda importata porta la sua
  **scheda digitale** (sito sì/no, livello di ogni social da 0 a 3, inserzioni
  Meta attive, recensioni Google, punteggio 1–5, voto di adattamento per
  servizio): la lista si filtra per punteggio, sito e ads, e "Copertura per
  servizio" mostra quanti prospect ha ogni servizio, per non concentrare i casi
  studio su due o tre. I doppioni si riconoscono dal nome o dal sito. "Copia scheda per il video" passa i dati
  all'agente che prepara il video su misura (`prompts/prospect-video.md`,
  `tools/prospect-video.mjs`).
- **Lead** — funnel a colonne sul metodo Varco (Nuovo → Contattato → Audit fissato →
  Audit fatto → Preventivo inviato → Trattativa → Vinto / Perso), da trascinare.
  Ogni lead ha fonte (**Ads**, **PR**, **Organico**), canale (piattaforma, tipo di
  passaparola, quale social o email), dettaglio (campagna, chi l'ha presentato, quale
  post), servizi di interesse, valore stimato, prossimo passo con data e cronologia
  di chiamate, email, incontri e cambi di fase. Motivo obbligatorio quando si perde.
  Fonti: Ads, PR, Organico e **Sito**: quest'ultima è quella dei lead che
  arrivano da soli dal modulo di contatto del sito (`api/contatto.js`).
- **Converti in cliente** — crea la scheda cliente e un progetto per ogni servizio
  venduto, con le fasi tipiche di quel servizio già pronte.
- **Clienti** — filtrabili per servizio. Per ogni progetto: fasi con stato e data,
  scadenze (a carico nostro o attese dal cliente, visibili o interne),
  aggiornamenti (pubblici o note interne), report mensili con i numeri.
  Sulla card e nella pagina del cliente compaiono i **link** impostati da
  "Modifica": sito, web app, Instagram, Facebook, TikTok, LinkedIn, YouTube, altro.
  Per i social basta il nome del profilo; vengono per primi i link più utili per
  i servizi attivi di quel cliente. Il cliente, nel suo portale, non li vede.
- **Foto** — si caricano su una fase ("+ Foto": stato del lavoro, bozze, prima e
  dopo) e nei messaggi ("Allega foto"). Vengono ridotte nel browser prima
  dell'invio (lato lungo 1600 px, JPEG) e perdono i dati EXIF, posizione compresa.
- **Scadenze** — un elenco unico di follow-up, fasi, consegne e cose attese dai
  clienti, con quelle in ritardo in cima.
- **Calendario** — vista mensile. Mostra da solo tutto ciò che nel CRM ha una
  data (follow-up dei lead, scadenze, fasi, consegne) e in più gli eventi inseriti
  a mano: meet, chiamate, incontri, promemoria, con orario, link e collegamento a
  un cliente o a un lead. Un evento collegato a un cliente si può mostrare anche
  nel suo portale. "Esporta .ics" porta tutto in Google Calendar, Outlook o Apple.
- **Statistiche** — funnel, conversione e valore vinto per fonte e per canale,
  servizi più richiesti, motivi di perdita, tempo medio di chiusura.
- **Accesso cliente** — genera le credenziali da mandare al cliente; "Vedi come il
  cliente" mostra l'anteprima esatta del suo portale.

**Per il cliente**

- A che punto siamo: percentuale, fase attuale, consegna prevista, tutte le fasi.
- "Cosa ci serve da te": le scadenze a suo carico, che può spuntare da solo.
- Aggiornamenti del team e una casella per scrivere domande, anche con foto.
- Le foto caricate dal team sulle fasi, da aprire a schermo intero.
- Report e statistiche (solo se il servizio li include): numeri del mese,
  variazione sul mese prima e andamento degli ultimi sei mesi.

Non vede mai: lead, altri clienti, note interne (foto comprese), scadenze interne,
report in bozza. Può allegare foto solo ai propri messaggi e non può eliminarle.

- **Prenotazioni** — dal suo pannello il cliente sceglie giorno e ora per una
  videochiamata o una telefonata tra gli orari liberi, e può annullarla. Giorni,
  fascia oraria, durata e preavviso si decidono in Impostazioni. Il cliente non
  vede il calendario del team: gli orari liberi li calcola il server.
- **Google Calendar e Meet** (facoltativo) — senza servizi esterni tipo Calendly.
  Una volta collegato l'account Google del team: gli incontri prenotati finiscono
  su Google Calendar con il link Meet e l'invito al cliente, gli impegni già
  presenti su Google non vengono proposti come liberi, e gli eventi creati a mano
  nel CRM si possono mandare su Google con un segno di spunta.

## Modalità demo

Finché `crm/js/config.js` è vuoto il CRM gira in demo: dati di esempio salvati nel
browser di chi lo apre, due pulsanti per entrare come team o come cliente. Serve per
provarlo; non è condiviso tra persone e non protegge niente.

## Attivarlo davvero (una volta sola, ~20 minuti)

1. **Crea il progetto** su [supabase.com](https://supabase.com) (piano gratuito,
   regione EU — es. Francoforte — per tenere i dati nell'Unione Europea).
2. **Crea le tabelle**: SQL Editor → incolla tutto `supabase/schema.sql` → Run.
   Lo stesso file crea anche il bucket privato `crm-files` per le foto: se il
   progetto esisteva già da prima delle foto, basta rieseguirlo.
3. **Spegni le registrazioni libere**: Authentication → Sign In / Providers →
   disattiva "Allow new users to sign up". Gli accessi li crea solo il team.
4. **Crea il primo utente del team**: Authentication → Users → Add user (email,
   password, "Auto Confirm User"). Poi nel SQL Editor:

   ```sql
   update public.profiles set role = 'staff', full_name = 'Il tuo nome'
    where email = 'tua@email.it';
   ```

5. **Collega il sito**: Project Settings → API. Copia in `crm/js/config.js`:
   - `supabaseUrl` ← Project URL
   - `supabaseAnonKey` ← chiave **anon / publishable** (è pubblica per costruzione)
6. **Collega la gestione accessi**: su Vercel → Project Settings → Environment
   Variables aggiungi
   - `SUPABASE_URL` ← lo stesso Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` ← chiave **service_role / secret**

   Questa seconda chiave scavalca tutti i permessi: sta solo su Vercel, mai in un
   file del repository. La usa `api/crm-users.js`, e solo dopo aver verificato che
   chi chiama sia del team.
7. Commit, push, deploy. Apri `/crm`, entra con l'utente del punto 4. Colleghi e
   clienti da qui in poi si creano dal CRM.

Dopo il primo deploy conviene aprire `/crm` con la console del browser aperta: se la
Content-Security-Policy blocca qualcosa lo dice lì, con il nome dell'origine.

## Riepilogo del mattino su Telegram

Ogni mattina `api/crm-digest.js` manda al bot Telegram un messaggio unico con:
appuntamenti di oggi e di domani, scadenze di oggi e in ritardo (solo progetti
attivi), lead da ricontattare, lead nuovi, lead fermi da più di 7 giorni senza
prossima azione, follow-up dell'outreach da mandare, prospect da rivedere e
pronti. È in sola lettura: non modifica il CRM e non scrive a clienti o lead.

- **Orario**: lo decide `crons` in `vercel.json` (`20 6 * * *`, ora UTC: le 7:20
  d'inverno e le 8:20 con l'ora legale). Sul piano gratuito di Vercel l'invio
  può arrivare in qualunque momento dell'ora indicata.
- **Da impostare su Vercel** (Settings → Environment Variables, poi nuovo deploy):
  `CRON_SECRET`, una stringa casuale lunga. Senza, la funzione rifiuta ogni
  chiamata e il riepilogo non parte.
- **Facoltativo**: `CRM_DIGEST_CHAT_ID` per mandarlo a una chat diversa da
  quella dei moduli del sito (`TELEGRAM_CHAT_ID`).

## Collegare Google Calendar (facoltativo, ~10 minuti)

Serve solo un progetto Google Cloud dell'agenzia, gratuito. Fai l'accesso con
l'account Google sul cui calendario vuoi gli incontri.

1. Su console.cloud.google.com crea un progetto e abilita **Google Calendar API**.
2. **Schermata di consenso OAuth**: tipo *Esterno* (o *Interno* se usate Google
   Workspace). Poi porta l'app **"In produzione"**: se resta "In fase di test"
   Google fa scadere il collegamento dopo 7 giorni. L'app non va fatta
   verificare: al momento del collegamento Google mostra un avviso, si prosegue
   da "Avanzate".
3. **Credenziali → Crea credenziali → ID client OAuth → Applicazione web**. In
   "URI di reindirizzamento autorizzati" metti l'indirizzo che il CRM mostra in
   Impostazioni → Google Calendar e Meet, cioè
   `https://<tuo dominio>/api/crm-calendar`.
4. Su Vercel aggiungi `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` e ripubblica.
5. Nel CRM: **Impostazioni → Collega Google Calendar** e dai il consenso.

L'accesso resta salvato nella tabella `crm_secrets`, che nessun utente del CRM
può leggere dal browser. Per toglierlo: "Scollega" in Impostazioni.

## File

| File | Cosa fa |
| --- | --- |
| `crm/index.html` | Unica pagina; `noindex`. |
| `crm/js/config.js` | URL e chiave pubblica di Supabase. Vuoto = demo. |
| `crm/js/data.js` | Servizi, fasi tipo, metriche tipo, fasi del funnel, fonti e canali; dati demo. **Per cambiare fasi o canali si tocca solo questo file.** |
| `crm/js/store.js` | Accesso ai dati: adattatore demo e adattatore Supabase. |
| `crm/js/app.js` | Interfaccia. |
| `crm/js/vendor/supabase.js` | Libreria Supabase ospitata in locale (la CSP non ammette CDN). |
| `api/crm-users.js` | Funzione Vercel: crea, reimposta e rimuove gli accessi. |
| `api/crm-calendar.js` | Funzione Vercel: orari liberi, prenotazioni dei clienti, Google Calendar e Meet. |
| `supabase/schema.sql` | Tabelle, funzioni e Row Level Security. Rieseguibile. |

Aggiungere una fase al funnel richiede anche di aggiornare il vincolo `check` sulla
colonna `leads.stage` in `schema.sql`.

## Limiti noti

- **Password dimenticata**: non c'è il recupero via email. La reimposta il team
  (Accesso cliente → Nuova password) e la comunica al cliente.
- **Foto**: solo immagini (JPG, PNG, WebP), massimo 8 per volta; niente PDF o
  altri documenti. Le foto HEIC dell'iPhone vanno bene se il browser le sa leggere
  (Safari sì, Chrome no). Nella demo stanno nel browser e lo spazio è poco.
  Il piano gratuito di Supabase include 1 GB di file: circa 3.000 foto.
- **Report**: si collegano con un link (PDF su Drive, Looker Studio…) e si inseriscono
  i numeri a mano. Non c'è caricamento di file né importazione automatica da Meta o
  Google.
- **Prospect**: il CRM non invia messaggi e non genera i video: conserva bozze,
  link e stato. Il video va caricato altrove (Drive, Loom, YouTube non in elenco)
  e collegato con un link. Prima di usare l'email a freddo serve un parere legale.
- **Google Calendar**: il collegamento va dal CRM verso Google. Un evento
  spostato o cancellato direttamente su Google non si aggiorna nel CRM (resta
  però considerato occupato o libero in base a Google). Vale il calendario
  principale di un solo account. Provato con un finto Google in locale, non con
  quello vero.
- **Prenotazioni**: il cliente deve avere almeno un progetto per vedere il
  pulsante. Nessun promemoria automatico: se Google è collegato ci pensa Google.
- **Calendario**: l'esportazione .ics è una copia del momento, non una
  sincronizzazione: per aggiornare Google Calendar va riesportato e reimportato.
- **Notifiche**: nessuna email automatica quando il cliente scrive o spunta una
  scadenza; si vede entrando nel CRM.
- **Hosting**: la gestione accessi è una funzione Vercel. Su hosting solo-Apache il
  resto funziona, ma gli utenti andrebbero creati a mano da Supabase.
- **Privacy**: quando il CRM contiene dati veri, Supabase va aggiunto tra i
  responsabili del trattamento in `legal/privacy.html` (punto 4), accanto a Vercel.
