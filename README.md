# Party Arcade 0.10.0

Quiz italiani e giochi da fare passandosi il telefono. Il mazzo principale funziona senza Gemini. La versione privata richiede l’accesso all’account del proprietario. La versione statica si può installare anche da Safari.

## Inizia

Con Node 24, esegui `npm ci` e poi `npm run dev`. Per avviare i test usa `npm test`. La build di GitHub Pages si ottiene con `npm run build` e si trova in `dist/`. Per Android, `npm run apk` richiede anche l’SDK.

Gemini è facoltativo: chi vuole incolla la propria chiave dal pulsante **Gemini** in Home. Per i dettagli e per la versione con server leggi la [guida a Gemini](docs/avvio.md). Il sito statico non contiene chiavi e non necessita di un server per giocare.

## Cosa si gioca

| Modalità | Come funziona |
|---|---|
| Giro veloce | Sette turni con tipi di domanda diversi. La sfida del giorno usa una selezione condivisa. |
| La più comune | Cerca l’idea che viene in mente a molti. |
| La più rara | Cerca una risposta originale e pertinente. |
| A occhio | Fai una stima oppure scegli tra quattro alternative. |
| Prima o dopo? | Cerca l’evento più antico o quello più recente tra i quattro proposti. |
| Buco nero | Gioco di gruppo: ognuno riempie in segreto il buco di una frase e il giudice di turno premia la più divertente. 75 frasi leggere e 75 di umorismo nero in `data-src/party.txt`, scritte per questo gioco. |
| In compagnia | I giochi di gruppo includono Stessa idea, che usa le nuove domande a risposta libera. |

Il mazzo principale comprende 170 domande aperte e 50 domande con fonti, distribuite in 12 temi. Le fasce di popolarità sono stime degli autori. Ogni domanda aperta ha un criterio di validità e una serie di modi diversi di esprimere la stessa risposta. L’app chiede conferma quando trova più interpretazioni.

Nelle partite standard il selettore evita le ultime 35 domande finché ci sono alternative e separa le famiglie di domande nella stessa partita. I 1.517 quesiti tematici precedenti sono conservati in Archivio e sono esclusi dalla selezione iniziale. I giochi di gruppo hanno anche mazzi propri.

## Contenuti e controlli

- [Come lavorare sulle domande](docs/quiz.md) spiega il formato dei testi in `data-src/quiz/`, le prove e le bozze.
- `npm run quiz:mazzo` compila e controlla i testi. `npm run quiz:audit` controlla copertura e fonti. `npm run quiz:simula` verifica il comportamento del selettore in molte partite.
- Il [confronto storico](docs/confronto.md) riguarda le versioni 0.6 e 0.7.
- Il motore è in `src/core/quiz`, le schermate in `src/games/quiz`, i giochi in `src/games/registry.ts`. Dopo la prima apertura la PWA può usare la cache del browser. I record, le partite e le preferenze restano nel browser di ciascun dispositivo e sono separati fra domini diversi.
