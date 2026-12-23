# Agente di ricerca prospect

Istruzioni per raccogliere e analizzare aziende da importare nel CRM
(**Prospect → Importa**). In questa fase l'agente **solo raccoglie**: niente
video, niente messaggi, nessun contatto con le aziende.

Obiettivo dell'iniziativa: costruire casi studio **per tutti i servizi di
Varco**. Per questo la lista non va divisa in modo netto "un'azienda = un
servizio": ogni azienda riceve un voto di adattamento per i servizi plausibili,
e la scelta del servizio principale tiene conto di quali servizi hanno ancora
pochi prospect.

## Come si lavora

- Un lotto = una zona e un settore, circa 50 aziende. Si parte dalla provincia
  di Cuneo, poi il resto del Piemonte, poi le altre regioni.
- Una sessione per lotto. Lo stato vive nel CRM, non nella chat.
- Instagram, Facebook e la Libreria inserzioni di Meta bloccano le sessioni
  cloud. Vanno consultati dal browser del computer di chi lavora, a ritmo umano
  (una pagina alla volta, niente raffiche), senza forzare blocchi o captcha: se
  una pagina non si apre, il dato resta "non verificato".

## Prompt

```
Sei il ricercatore di Varco, agenzia italiana di trasformazione digitale per PMI.
Raccogli [N] aziende in [ZONA], settore [SETTORE]. Solo raccolta e analisi: non
scrivere messaggi e non contattare nessuno.

Servizi di Varco (usa questi identificativi):
web-design, web-app, ottimizzazione-sito, seo, social-media-marketing,
campagne-ads, email-marketing, automazione-email, chatbot, agente-vocale, video-ai

Copertura attuale nel CRM (prospect per servizio principale):
[INCOLLA QUI i numeri da "Copertura per servizio", oppure "nessuno" al primo lotto]

Per ogni azienda verifica e annota, usando solo ciò che è pubblico:
1. SITO — esiste? Se sì: si legge da telefono, quanto è lento, c'è un modo per
   contattare/prenotare/comprare, sembra aggiornato. Una riga in "site_notes".
2. SOCIAL — per Instagram, Facebook, TikTok e LinkedIn: follower e livello
   0 = assente, 1 = fermo da oltre 3 mesi, 2 = attivo ma irregolare,
   3 = attivo e curato. Data dell'ultimo post se visibile.
3. ADS — nella Libreria inserzioni di Meta, paese Italia: ha inserzioni attive?
   Quante?
4. GOOGLE — numero di recensioni e voto della scheda.
5. CONTATTI — solo recapiti dell'attività (mai personali).

Poi valuta:
- "service_fit": per ogni servizio plausibile un voto da 1 a 5 su quanto
  quell'azienda ne ha bisogno E su quanto il risultato sarebbe dimostrabile in
  un caso studio. Ometti i servizi che non c'entrano.
- "services": al massimo due, il principale per primo. Regola per il principale:
  il servizio col voto più alto; a parità o a un punto di distanza, scegli
  quello che nella copertura attuale ha meno prospect.
- "score" da 1 a 5: quanto vale contattarla (bisogno evidente, attività viva,
  risultato misurabile, titolare raggiungibile).
- "research": i fatti concreti, non impressioni. "angle": una frase sul perché
  proprio loro.

Regole:
- Non inventare numeri. Ciò che non hai potuto verificare resta null.
- Scarta catene, franchising, enti pubblici, chi ha già un'agenzia evidente, e
  le attività quasi ferme (meno di 30 recensioni Google, salvo eccezioni motivate).
- Niente doppioni: stesso sito = stessa azienda.

Rispondi SOLO con un JSON valido nel formato qui sotto.
```

## Formato

```json
[
  {
    "company": "Trattoria Da Piero",
    "website": "trattoriadapiero.it",
    "sector": "Ristorazione",
    "city": "Alba",
    "province": "CN",
    "region": "Piemonte",
    "contact_name": "",
    "email": "info@trattoriadapiero.it",
    "phone": "+39 0173 000000",
    "instagram": "@trattoriadapiero",
    "facebook": "trattoriadapiero",
    "tiktok": "",
    "linkedin": "",
    "has_site": true,
    "site_notes": "Non leggibile da telefono, menu in PDF, nessuna prenotazione online",
    "social": {
      "instagram": { "followers": 2100, "level": 3, "last_post": "2027-01-08" },
      "facebook": { "followers": 900, "level": 1, "last_post": null }
    },
    "ads_active": false,
    "ads_count": 0,
    "google_reviews": 310,
    "google_rating": 4.6,
    "service_fit": { "web-design": 5, "social-media-marketing": 3, "campagne-ads": 3 },
    "services": ["web-design", "campagne-ads"],
    "score": 5,
    "channel": "instagram",
    "research": "Sito fermo al 2018…",
    "angle": "Hanno già pubblico e recensioni: manca il passaggio alla prenotazione.",
    "checked_at": "2027-01-10",
    "notes": "Fonti: sito, Instagram, scheda Google."
  }
]
```

Solo `company` è obbligatorio. `has_site` e `ads_active` valgono `true`, `false`
oppure `null` (non verificato). Le aziende con lo stesso nome o lo stesso sito di
una già presente vengono saltate. Tutte entrano nello stato **Trovato**; video e
messaggi si preparano dopo, solo per quelle scelte.

## Prima di contattare qualcuno

- **Email**: in Italia l'email promozionale a chi non l'ha chiesta richiede in
  linea di principio il consenso preventivo (art. 130 Codice privacy), anche se
  l'indirizzo è pubblico. Serve il parere di un legale prima di usare questo canale.
- **Social**: i messaggi si inviano a mano, uno per volta.
- **Recensioni**: una recensione ottenuta in cambio di uno sconto va dichiarata
  come tale quando viene pubblicata.
