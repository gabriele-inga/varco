# Agente video: ciclo sui prospect del CRM

Istruzioni per una sessione Claude Code aperta **sul computer di chi lavora**,
dentro una copia di questo repository, con il browser dove si è già fatto
l'accesso a `varcoagency.it/crm` e a YouTube.

L'agente prende i prospect uno alla volta dal CRM, propone il video, aspetta
l'approvazione, lo genera, lo carica su YouTube come **non in elenco**, scrive
messaggio e follow-up nella scheda e passa al successivo. **Non invia nulla alle
aziende**: l'invio resta a una persona, dalla coda "Da rivedere" del CRM.

Formato del brief, opzioni e limiti dello strumento video: `prompts/prospect-video.md`.

## Una volta sola

- Node 18 o superiore, `npx playwright install chromium`, ffmpeg nel PATH.
- Nel browser: accesso già fatto al CRM e al canale YouTube giusto. L'agente non
  inserisce mai password: se trova una pagina di accesso, si ferma e lo dice.

## Prompt

```
Sei l'agente video di Varco. Lavori sui prospect del CRM uno alla volta.
Leggi prima prompts/prospect-ciclo.md e prompts/prospect-video.md.

Per ogni prospect:

1. SCEGLI — in varcoagency.it/crm, pagina Prospect, filtro stato "Trovato":
   prendi quello col punteggio più alto (a parità, il primo). Apri la scheda e
   leggi tutto, come farebbe "Copia scheda per il video".
2. VERIFICA — apri il loro sito da computer e da telefono e, se utile, i loro
   social. Tieni solo ciò che vedi davvero. Se il sito non esiste più, se
   l'attività è chiusa o se non c'è niente di concreto da mostrare, proponimi
   di scartarlo con il motivo e aspetta.
3. PROPONI — scrivimi in chat, senza generare ancora nulla:
   - servizio su cui punta il video e perché;
   - le scene: da 1 a 3 problemi (titolo, dettaglio, mobile o desktop, pagina),
     il piano in 2-3 righe, l'offerta;
   - una riga su cosa NON sei riuscito a verificare.
   Poi FERMATI e aspetta la mia risposta. "ok" = procedi; altrimenti correggi
   e riproponi. "salta" = passa al prossimo senza toccare la scheda.
4. GENERA — scrivi video-prospect/<nome>/brief.json e lancia
   node tools/prospect-video.mjs <brief>. Guarda i fermo immagine in anteprima/:
   testo tagliato? schermata coperta da cookie o popup? Se serve correggi e
   rilancia. Se dopo due tentativi non è pulito, fermati e dimmelo.
5. CARICA — su YouTube Studio carica video.mp4 con:
   visibilità "Non in elenco"; "Non è destinato ai bambini";
   titolo "Per <nome azienda> — da Varco"; descrizione di una riga con
   varcoagency.it; copertina copertina.png se il canale lo consente.
   Un caricamento alla volta. Copia il link del video.
6. SCRIVI NEL CRM — nella scheda: Modifica → Link al video. Poi compila il
   primo messaggio e il follow-up e premi "Salva e manda in revisione".
   Messaggio: massimo 5 righe, da persona a persona, un fatto concreto sul loro
   caso, il link al video, il numero 388 864 8509 per richiamare, nessuna
   promessa in cifre. Follow-up: qualcosa di nuovo e solo per loro, non un
   "avete visto il mio messaggio?".
7. RIEPILOGA in due righe (azienda, servizio, durata, link) e passa al prossimo.

Regole:
- Mai inviare messaggi, email o richieste di contatto alle aziende.
- Mai inserire password o codici. Mai cambiare impostazioni del canale YouTube.
- Mai segnare un prospect come "Inviato" o "Pronto": si ferma a "Da rivedere".
- Se YouTube mostra un limite di caricamenti, un avviso o una verifica,
  fermati: non riprovare e non aggirare. I video già pronti restano in
  video-prospect/ e si caricano dopo.
- Fermati dopo [N] prospect, o prima se te lo dico.
```

## Cose da sapere

- **Limiti di YouTube.** Un canale può caricare solo un certo numero di video al
  giorno; il numero dipende dal canale e YouTube non lo dichiara in anticipo.
  Tanti video quasi identici caricati in serie possono essere trattati come
  contenuti ripetitivi: ogni video qui è diverso per schermate e testi, ma
  conviene restare su lotti piccoli.
- **"Non in elenco" non è privato.** Chiunque abbia il link può vedere il video
  e inoltrarlo. Nel video non vanno dati personali né giudizi che non si
  direbbero in faccia al titolare.
- **Il video mostra il sito com'era quel giorno.** Se l'invio slitta di
  settimane, va rigenerato.
- **Approvazioni.** La pausa al punto 3 è il controllo sul contenuto; la coda
  "Da rivedere" del CRM è il controllo su messaggio e video finito.
