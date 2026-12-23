# Party Arcade

Party game e trivia senza limiti, pensati per il telefono. Funziona offline.

- `npm run dev` avvia in locale, `npm test` lancia i test, `npm run build` crea il sito in `dist/`
- `npm run apk` crea l'app Android in `android/app/build/outputs/apk/debug/` (serve l'Android SDK)

## Com'è fatto

- `src/games/registry.ts`: elenco, nomi e descrizioni dei giochi
- `src/games/<gioco>/logic.ts`: regole pure, testate senza interfaccia
- `src/core/matcher`: riconosce le risposte scritte a mano, refusi compresi
- `src/core/questions/types.ts`: schema dei dati e `QuestionProvider`
- `src/core/trivia`: ciclo domanda e risposta comune a Krillion e Wonderhop, con il calcolo della rarità
- `src/core/party`: nomi condivisi, passaggio del telefono, classifica, partita salvata a ogni mossa
- `data-src/`: testi da cui nascono i dati, con fonti e licenze. Dopo una modifica: `npm run data`
- `src/data`: file generati, da non toccare a mano (tranne `impostor/pairs.json`)

## Giochi

- In gruppo: Chi è l'Impostore, Quanti di Noi, Bomba, Asta, Falso d'Autore, Sintonia, Tribunale
- Da soli: Krillion, Jetish, Wonderhop, Gamedle

## Perché non si ripete

- Le domande di trivia sono 543: una parte scritta a mano (`prompts.txt`), il resto generato incrociando gli attributi in `scripts/build-data.mjs`. Le combinazioni quasi uguali vengono scartate.
- `choosePrompts` preferisce le domande mai viste e limita ogni pacchetto a un terzo della partita.
- Krillion dimezza i punti di una risposta usata di recente.
- I mazzi dei party game (`useDeck`) non ripetono finché ci sono carte nuove e accettano quelle scritte dal gruppo.
- Bomba e Tribunale pescano a parte imprevisti, parole e modi di parlare.

## Un telefono solo

- Ogni party game si gioca passandosi il telefono: `Pass` separa un giocatore dall'altro, `Table` lo riporta al centro prima dei risultati.
- I tempi partono quando chi deve giocare tocca il pulsante, non mentre il telefono passa di mano.
- `guardDoubleTaps` scarta il doppio tocco che aprirebbe la schermata segreta del giocatore dopo.
- Lo schermo resta acceso durante i giochi (`useAwake`, e `MainActivity` nell'APK).

## iPhone

Niente APK: si pubblica la build come sito (GitHub Pages) e si aggiunge alla schermata Home da Safari. Serve iOS 16.4 o successivo.

- `InstallCard` spiega come installarla; sparisce quando l'app è aperta dalla Home.
- `nav.ts` anima il passaggio tra Home e giochi. Nell'app installata non lascia cronologia, così lo strisciamento dal bordo non chiude una partita.
- `fitAboveKeyboard` tiene i pulsanti sopra la tastiera, che Safari altrimenti copre.
- Una versione nuova si applica solo quando si è sulla Home (`main.tsx`).
- Le schermate d'avvio stanno in `public/splash` e si rifanno con `scripts/make-splash.mjs`.

## Da sapere

- La rarità di una risposta è una stima (popolarità, popolazione, notorietà), non un sondaggio su giocatori veri.
- Gamedle non ha la modalità copertina: le immagini sono protette da copyright e non funzionerebbero offline. Al suo posto c'è Emoji. Per usare RAWG basta produrre lo stesso formato di `gamedle.json`.
- Statistiche e partite restano sul telefono.
