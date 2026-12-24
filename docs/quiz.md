# Lavorare sulle domande

Le domande si scrivono in `data-src/quiz/`. I JSON in `src/data/` li fa un comando: a mano non si toccano mai.

| Comando | Che cosa fa |
|---|---|
| `npm run quiz:mazzo` | Controlla i testi e, se sono tutti a posto, aggiorna il mazzo |
| `npm run quiz:mazzo -- --prova` | Controlla e basta |
| `npm run quiz:ripristina` | Rimette il mazzo precedente (rilanciandolo si torna al nuovo) |
| `npm run quiz:audit` | Conteggi, difetti, fonti scadute. Con `-- --rete` prova anche ad aprire gli indirizzi |
| `npm run quiz:simula` | 1.000 mix e 1.200 serie da dieci partite con il selettore vero |
| `npm run quiz:prima` | Rifà la misura della versione 0.6.0 leggendola da Git |
| `npm run data` | Rigenera tutti i dati dell'app, mazzo compreso |

## Scrivere una scena

In `scene.txt`, per esempio:

```
## mezzanotte-aprire | casa | aprire-di-nascosto | 1 | 22222
È mezzanotte. Cosa cerchi di aprire senza fare rumore?
= Qualcosa che si apre e che di notte fa rumore.
5 Porta di casa ~ porta, portone, serratura :: Il classico rientro in punta di piedi.
4 Pacchetto di patatine ~ patatine, busta di patatine :: Ogni scrocchio sembra un petardo.
? rumore > Porta di casa; Frigorifero
* Il nemico è sempre l'imballaggio.
@ frigorifero | la busta di patatine > Pacchetto di patatine | un rumore > chiedi | un discorso
```

- Prima riga: id (non cambiarlo mai più), tema, famiglia, difficoltà da 1 a 3, cinque voti da 0 a 2.
- La famiglia è il gesto mentale. Due domande della stessa famiglia non capitano nella stessa partita.
- I voti sono per: si capisce, la può fare chiunque, dà risposte diverse, suona naturale, la rivelazione diverte. Sotto 8 su 10, o con uno zero, la domanda resta fuori.
- Servono almeno 12 risposte in almeno tre fasce. La fascia 5 è la prima cosa che viene in mente, la 1 è sorprendente ma ci sta. In Coro vale 20 per la fascia, in Fuori coro 20 per (6 meno la fascia).
- `~` altri modi di dirlo, `::` il perché, `?` parola troppo vaga e tra che cosa scegliere, `x` risposta che qui non vale, `*` chicca.
- `@` quattro prove: un caso valido, un altro modo di dirlo, un caso al limite, uno fuori tema. Il comando le esegue davvero.

Due risposte non possono avere un alias in comune: il comando lo dice e si ferma.

## Scrivere o correggere un dato

In `fatti.txt` ci sono linee del tempo, bersagli e stime. Ogni numero ha una fonte `$` con indirizzo, che cosa è stato letto, data del dato e, se il dato invecchia, un giorno di scadenza. Da quel giorno la domanda smette di uscire da sola.

Per correggere: apri la fonte, cambia la riga, aggiorna la data in cima al file se hai ricontrollato tutto, poi `npm run quiz:mazzo` e `npm test`. Una partita già iniziata continua con le domande che aveva.

## Gemini: tre ruoli, tutti facoltativi

Il gioco, `npm run build` e `npm test` non lo usano e non cercano nessuna chiave.

**Attenzione prima di accenderlo.** I termini di Google chiedono almeno 18 anni, riservano l'API a usi professionali o aziendali, vietano app rivolte a minorenni e in Italia ammettono solo i servizi a pagamento per le app date agli utenti. Un gioco tra amici non rientra in modo ovvio: va chiarito prima, non dopo.

**A. Bozze.** In un ambiente di sviluppo, con le variabili `GEMINI_API_KEY` e `GEMINI_MODEL`:

```
npm run quiz:genera -- casa 3
npm run quiz:revisiona -- data-src/bozze/gemini-casa-....txt
```

Aggiungendo `--simula` si prova il giro senza rete e senza chiave. Partono solo il tema, i vincoli, due testi già pubblici e i nomi dei gesti usati. Le bozze finiscono in `data-src/bozze/` con i voti a zero: il gioco non le vede.

**B. Revisione.** È una richiesta nuova, senza fasce né motivazioni. Dà un parere, non approva. Può essere lo stesso modello, quindi non è una fonte. Per pubblicare una bozza bisogna rileggerla, metterle i voti e spostarla in `scene.txt`.

**C. Giudice in partita.** Spento. In `src/core/quiz/judge.ts` c'è l'interfaccia (`JUDGE` vale `null`), in `server/giudice.ts` il server pronto e provato con risposte finte, mai con Gemini vero. Non è pubblicato da nessuna parte. Un sito statico non può tenere un segreto, quindi servirebbe un server a parte.

**Dove va la chiave.** Solo tra le variabili dell'ambiente dove si lanciano A e B. Mai in un file del progetto, mai in una variabile `VITE_*`, mai nell'app.

**Per spegnere tutto.** Togli `GEMINI_API_KEY` dall'ambiente. L'app è già spenta di suo: finché `JUDGE` è `null` non c'è niente da disattivare.

## Tornare indietro

- Il mazzo di prima: `npm run quiz:ripristina`. L'archivio nasce la prima volta che il mazzo cambia dopo questa versione.
- L'app com'era: il riferimento Git è `c375de3`.

## Prova con persone vere

I controlli automatici dicono che le regole sono rispettate, non che una domanda diverta. Prima di aggiungerne altre servono almeno cinque persone che non le abbiano mai lette.

1. Leggi dieci domande, senza dare esempi: `mezzanotte-aprire`, `sto-scendendo`, `pioggia-testa`, `notte-campeggio`, `palestra-prima`, poi due linee del tempo, due stime e un bersaglio a scelta.
2. Con un cronometro segna quanto passa prima della prima idea.
3. Segna: tempo, faccia annoiata o domanda non capita, risposta giusta che il gioco ha rifiutato, "ne facciamo un'altra?".
4. L'obiettivo è una prima idea entro cinque secondi in almeno 8 domande su 10.
5. Le risposte rifiutate si aggiungono come alias o voci nuove. Le domande che annoiano due persone su cinque si tolgono.

Risultati: ancora nessuno, la prova non è stata fatta.
