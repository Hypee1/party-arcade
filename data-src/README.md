# Dati

I `.txt` si modificano a mano; `npm run data` li trasforma nei JSON usati dall'app.

`upstream.json` è un estratto di dataset pubblici:
- Stati: mledoze/countries (ODbL)
- Popolazione degli Stati: World Bank, tramite datasets/population. Kosovo, Taiwan e Vaticano mancano e sono stime
- Comuni: matteocontrini/comuni-json (censimento Istat 2011)
- Pokémon: PokeAPI

La popolarità (1-9) è una stima fatta a mano, pensata per un giocatore italiano.

`lists.txt` e `lists2.txt` contengono le voci delle trivia, `party.txt` i mazzi dei party game. Le coppie dell'Impostore stanno in `src/data/impostor/pairs.json`.

`quiz/` contiene le domande per tutti: `scene.txt` (giudizi di chi scrive, senza fonte) e `fatti.txt` (ogni dato con fonte e data). `bozze/` non entra nel gioco, `archivio/` tiene il mazzo precedente. Il formato è spiegato in `docs/quiz.md`.

I dati presi da Wikipedia in italiano sono sotto CC BY-SA 4.0, con il collegamento alla versione letta.
