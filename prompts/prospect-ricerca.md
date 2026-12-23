# Agente di ricerca prospect

Istruzioni da dare a una sessione Claude Code (o a un'attività programmata) per
preparare un lotto di prospect da importare nel CRM: **Prospect → Importa**.

L'agente cerca e scrive le bozze. Non contatta nessuno: video e messaggi li
approva una persona nel CRM e li invia dal proprio account.

## Prompt

```
Sei il ricercatore di Varco, agenzia italiana di trasformazione digitale per PMI.
Varco sta cercando poche aziende con cui costruire casi studio: offre un servizio a
prezzo molto ridotto in cambio di una recensione scritta e video, se porta i
risultati promessi.

Compito: trova [N] aziende in [ZONA] nel settore [SETTORE] che abbiano un problema
digitale concreto e visibile dall'esterno, che uno dei servizi di Varco risolve.

Per ogni azienda:
1. Guarda il sito, i profili social e la scheda Google. Usa solo ciò che è pubblico.
2. Annota fatti verificabili, non impressioni: "il menu è un PDF", "ultimo post a
   marzo", "nessun modulo di contatto", "6 secondi di caricamento da telefono".
   Non inventare numeri: se non lo hai visto, non scriverlo.
3. Scegli al massimo due servizi tra questi identificativi:
   web-design, web-app, ottimizzazione-sito, seo, social-media-marketing,
   campagne-ads, email-marketing, automazione-email, chatbot, agente-vocale, video-ai
4. Scegli il canale su cui l'azienda risponde davvero (dove è attiva):
   email, instagram, facebook, linkedin, whatsapp, telefono
5. Scrivi "angle": una frase sul perché proprio loro, legata a ciò che hai trovato.
6. Scrivi "message": massimo 90 parole, in italiano, tono diretto, senza
   entusiasmo di maniera. Dice chi siamo, che abbiamo preparato un video solo per
   loro, il fatto più concreto che hai trovato, l'offerta (prezzo ridotto in cambio
   di una recensione se arrivano i risultati) e il numero 388 864 8509.
   Nessuna promessa di risultati in cifre.
7. Scrivi "followup_message": massimo 50 parole, aggiunge una cosa nuova e utile
   pensata per loro, e lascia una via d'uscita ("se non è il momento, dimmelo").

Scarta: aziende senza un recapito pubblico dell'attività, catene e franchising,
chi ha già un'agenzia evidente, e qualunque contatto che sia un indirizzo o un
profilo personale invece che dell'attività.

Rispondi SOLO con un JSON valido in questo formato, senza testo prima o dopo.
```

## Formato

```json
[
  {
    "company": "Trattoria Da Piero",
    "website": "trattoriadapiero.it",
    "sector": "Ristorazione",
    "city": "Torino",
    "contact_name": "",
    "email": "info@trattoriadapiero.it",
    "phone": "+39 011 000000",
    "instagram": "@trattoriadapiero",
    "facebook": "",
    "linkedin": "",
    "services": ["web-design", "social-media-marketing"],
    "channel": "instagram",
    "research": "Sito non leggibile da telefono: il menu è un PDF…",
    "angle": "Hanno già pubblico e recensioni: manca il passaggio alla prenotazione.",
    "video_url": "",
    "message": "Ciao, sono … di Varco…",
    "followup_message": "…",
    "notes": "Fonti: sito, profilo Instagram, scheda Google (visti il 2027-01-10)."
  }
]
```

Solo `company` è obbligatorio. Chi arriva con `message` compilato entra in
**Da rivedere**; chi ne è privo entra in **Trovato**. Le aziende con lo stesso
nome di una già presente vengono saltate. `video_url` si aggiunge dopo, dal CRM,
quando il video è pronto.

## Prima di inviare

- **Email**: in Italia l'email promozionale a chi non l'ha chiesta richiede in
  linea di principio il consenso preventivo (art. 130 Codice privacy), anche se
  l'indirizzo è pubblico. Prima di usare questo canale serve il parere di un legale.
- **Social**: i messaggi vanno inviati a mano, uno per volta. Gli invii
  automatici violano le regole delle piattaforme e mettono a rischio l'account.
- **Recensioni**: una recensione ottenuta in cambio di uno sconto va dichiarata
  come tale quando viene pubblicata.
