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
In casa dormono tutti. Che cosa apri in punta di piedi?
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
- Servono almeno 12 risposte in almeno tre fasce. La fascia 5 è la prima cosa che viene in mente, la 1 è sorprendente ma ci sta. In La più comune vale 20 per la fascia, in La più rara 20 per (6 meno la fascia).
- `~` altri modi di dirlo, `::` il perché, `?` parola troppo vaga e tra che cosa scegliere, `x` risposta che qui non vale, `*` chicca.
- `@` quattro prove: un caso valido, un altro modo di dirlo, un caso al limite, uno fuori tema. Il comando le esegue davvero.

Due risposte non possono avere un alias in comune: il comando lo dice e si ferma.

## Scrivere o correggere un dato

In `fatti.txt` ci sono linee del tempo, bersagli e stime. Ogni numero ha una fonte `$` con indirizzo, che cosa è stato letto, data del dato e, se il dato invecchia, un giorno di scadenza. Da quel giorno la domanda smette di uscire da sola.

Per correggere: apri la fonte, cambia la riga, aggiorna la data in cima al file se hai ricontrollato tutto, poi `npm run quiz:mazzo` e `npm test`. Una partita già iniziata continua con le domande che aveva.

## Gemini facoltativo

La [guida al server](avvio.md) spiega i requisiti, la configurazione e la rimozione della chiave. Il mazzo e i test funzionano senza contattare Google.

### Bozze e revisione

Gli strumenti per gli autori sono separati dalla configurazione del gioco. Leggono le variabili `GEMINI_API_KEY` e `GEMINI_MODEL` dall’ambiente o da `.env.server`. Per una prova senza chiave e senza rete, usa `--simula`.

```sh
npm run quiz:genera -- casa 3 --simula
```

Per un progetto idoneo, togli `--simula` per generare una bozza e passa il percorso restituito a `npm run quiz:revisiona -- percorso-del-file`. Le bozze in `data-src/bozze/` sono escluse dal gioco. La seconda richiesta fornisce un parere indipendente dalle fasce di punteggio. Controlla le proposte, separa sinonimi e idee diverse, verifica i dati sulle fonti, assegna i voti e sposta i testi approvati in `scene.txt`.

### Arbitro durante la partita

Il dispositivo valuta la risposta per primo. Quando il giocatore abilita l’arbitro, il server può chiedere a Google di interpretare una risposta libera rimasta sconosciuta. Il giocatore conferma l’eventuale abbinamento. Un’idea nuova può essere tenuta fuori classifica. Le risposte numeriche e le alternative chiuse rimangono locali.

## Tornare indietro

- Il mazzo di prima: `npm run quiz:ripristina`. L'archivio nasce la prima volta che il mazzo cambia dopo questa versione.
- L'app com'era: il riferimento Git è `28fe866`.

## Prova con persone vere

I controlli automatici dicono che le regole sono rispettate, non che una domanda diverta. Prima di aggiungerne altre servono almeno cinque persone che non le abbiano mai lette.

1. Leggi dieci domande, senza dare esempi: `mezzanotte-aprire`, `sto-scendendo`, `pioggia-testa`, `bis-concerto`, `palestra-prima`, poi due linee del tempo, due stime e un bersaglio a scelta.
2. Con un cronometro segna quanto passa prima della prima idea.
3. Segna: tempo, faccia annoiata o domanda non capita, risposta giusta che il gioco ha rifiutato, "ne facciamo un'altra?".
4. L'obiettivo è una prima idea entro cinque secondi in almeno 8 domande su 10.
5. Le risposte rifiutate si aggiungono come alias o voci nuove. Le domande che annoiano due persone su cinque si tolgono.

Risultati: ancora nessuno, la prova non è stata fatta.
