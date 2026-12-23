# Agente video per i prospect

Istruzioni da dare a una sessione Claude Code aperta su questo repository per
preparare il video su misura di un prospect. Il video è fatto di schermate vere
del loro sito e di testi: niente voce sintetica, niente avatar.

L'agente prepara, una persona decide: guarda il video, corregge il brief,
lo rigenera, lo carica e incolla il link nel CRM. Nessun invio parte da qui.

## Come si usa

1. Nel CRM apri il prospect e premi **Copia scheda per il video**.
2. Incolla il prompt qui sotto in Claude Code, con la scheda in fondo.
3. L'agente scrive `video-prospect/<nome>/brief.json` e genera il video.
4. Guarda `video-prospect/<nome>/video.mp4` (o i fermo immagine in `anteprima/`).
   Se qualcosa non va, dillo all'agente oppure correggi il brief a mano e rilancia:
   `node tools/prospect-video.mjs video-prospect/<nome>/brief.json`
5. Carica il video (Drive, Loom, YouTube non in elenco) e incolla il link nella
   scheda del prospect, da **Modifica → Link al video**.

La cartella `video-prospect/` resta fuori dal repository e dal sito.

## Prompt

```
Prepara il video su misura per il prospect qui sotto.

1. Apri il loro sito da computer e da telefono e verifica di persona ogni cosa
   scritta in "research". Tieni solo ciò che vedi davvero: se un fatto non si
   conferma, toglilo. Non inventare numeri.
2. Scegli da 1 a 3 problemi che si VEDONO in una schermata del sito. Per ognuno
   indica "view" (mobile o desktop: dove il problema si vede meglio) e, se sta in
   una pagina interna, "path" (es. "/menu").
3. Scrivi video-prospect/<nome-azienda-in-minuscolo-con-trattini>/brief.json nel
   formato descritto in prompts/prospect-video.md. Tono diretto, da persona a
   persona, senza entusiasmo di maniera. Nessuna promessa di risultati in cifre.
4. Lancia: node tools/prospect-video.mjs <percorso del brief>
5. Guarda i fermo immagine in anteprima/ e controlla: il testo ci sta senza
   tagli? la schermata mostra davvero il problema descritto? c'è un banner dei
   cookie o un popup che copre tutto? Se serve, correggi il brief e rilancia.
6. Dimmi dove sta il video, quanto dura e cosa dovrei controllare io prima di
   usarlo. Non caricarlo e non inviarlo a nessuno.

Scheda del prospect:
<incolla qui>
```

## Formato del brief

```json
{
  "company": "Trattoria Da Piero",
  "website": "trattoriadapiero.it",
  "contact_name": "Piero",
  "intro": "",
  "findings": [
    {
      "title": "Da telefono il menu è un PDF da scaricare",
      "detail": "Chi arriva da Instagram deve scaricare un file per sapere cosa c'è da mangiare.",
      "view": "mobile",
      "path": "/menu"
    }
  ],
  "plan": [
    "Menu leggibile da telefono, senza scaricare nulla",
    "Pulsante Prenota in ogni pagina"
  ],
  "offer": "Lo facciamo a prezzo molto ridotto. In cambio, se i risultati arrivano, ci lasciate una recensione scritta e in video.",
  "sender": "Gabriele",
  "phone": "388 864 8509"
}
```

| Campo | Note |
| --- | --- |
| `company` | Obbligatorio. |
| `website` | Senza, il video esce senza schermate. |
| `contact_name` | Se c'è, l'apertura saluta per nome. |
| `intro` | Facoltativo: sostituisce la riga di apertura. |
| `findings` | Da 1 a 3. `title` fino a 70 caratteri, `detail` fino a 200. |
| `plan` | Fino a 3 righe, 90 caratteri l'una. |
| `offer` | Fino a 220 caratteri. |

Il video dura da 40 a 70 secondi, 1920×1080, senza audio. Per aggiungere una voce
registrata da te: `--audio voce.mp3`. Altre opzioni: `--solo-anteprima` (solo i
fermo immagine, pochi secondi) e `--riusa-schermate` (non rifotografa il sito:
utile se hai sostituito a mano un file in `schermate/`).

## Limiti

- Alcuni siti bloccano i browser automatici o mostrano popup: in quel caso fai tu
  la schermata, salvala in `schermate/` con il nome indicato dal programma e
  rilancia con `--riusa-schermate`.
- Le schermate mostrano il sito com'è in quel momento. Se passano settimane prima
  dell'invio, rigenera.
- Servono Playwright con Chromium e ffmpeg. Nelle sessioni cloud di Claude Code ci
  sono già.
