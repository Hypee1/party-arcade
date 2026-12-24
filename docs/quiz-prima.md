# Com'erano i quiz prima della revisione

Fotografia della versione 0.6.0, riferimento Git `c375de3`, presa il 24 dicembre 2026. Il ramo di partenza coincideva con quello indicato nella specifica, quindi i conteggi sono confrontabili così come sono.

Si rifà quando si vuole con `npm run quiz:prima`: il comando legge domande e selettore da Git, non dalla cartella.

## Stato di partenza

- `npm test`: 102 prove su 102 passate. `npm run build`: riuscita. `npm run data`: rigenera file identici.
- Avvisi già presenti prima di toccare qualcosa: "nome doppio" per Congo, Nidoran e Ronaldo.

## Catalogo

| Misura | Valore |
|---|---|
| Righe scritte a mano in `data-src/prompts.txt` | 128 |
| Domande in `src/data/prompts.json` | 543 |
| Generate in automatico (id con `+`) | 415, cioè il 76,4% |
| Idee di partenza distinte | 134 |
| Pacchetti | geografia 208, anime 102, cultura 76, cinema 69, gaming 50, sport 38 |
| Testi che citano Pokémon | 86 (81 in anime, 5 in gaming) |
| Domande con iniziale, finale o lunghezza massima | 197, di cui 38 anche su Pokémon |
| Scene di vita quotidiana | 0 |
| Domande con fonte, data e giorno di controllo | 0 |

## Che cosa usciva davvero

1.000 partite da sette domande con il vecchio selettore, tutti i pacchetti accesi (era il valore iniziale), semi da `prima-0` a `prima-999`, senza cronologia.

| Misura | Valore |
|---|---|
| Turni con una domanda automatica | 68,3% |
| Turni su anime, videogiochi o Pokémon | 33,2% |
| Turni con un gioco di lettere | 25,3% |
| Partite con almeno un turno specialistico | 100% |
| Partite con almeno un gioco di lettere | 89,5% |
| Partite con due varianti della stessa idea | 7,5% |

Una partita vera, seme `prima-0`:

1. Una capitale africana che finisce per A
2. Un Gioco dell'Anno ai The Game Awards, fino al 2025
3. Un album in studio dei Pink Floyd
4. Una divinità della mitologia greca
5. Una serie anime uscita dal 2010 in poi
6. Una squadra NBA
7. Un film di Aldo, Giovanni e Giacomo

Nessuna di queste nasce da una situazione che chiunque ha vissuto. È il problema da risolvere.

## Dove nasceva

- `src/core/questions/local.ts` dava almeno un turno a ogni pacchetto, quindi anche ai temi di nicchia.
- `src/core/trivia/usePrompts.ts` completava una pesca corta con i pacchetti esclusi e segnava come viste anche le domande mai mostrate.
- `src/core/trivia/scoring.ts` misurava la rarità con la notorietà generale della voce, uguale in ogni domanda.
- Gli id delle stime dipendevano dall'ordine delle righe.

Le immagini della vecchia interfaccia sono in `docs/immagini/prima/`.
