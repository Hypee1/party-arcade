# Party Arcade

Giochi da fare in compagnia e quiz da fare da soli, pensati per il telefono. Funziona offline, senza account.

- `npm run dev` avvia in locale, `npm test` lancia i test, `npm run build` crea il sito in `dist/`
- `npm run apk` crea l'app Android in `android/app/build/outputs/apk/debug/` (serve l'Android SDK)

## Com'è fatto

- `src/games/registry.ts`: elenco, nomi e descrizioni dei giochi
- `src/games/<gioco>/logic.ts`: regole pure, testate senza interfaccia
- `src/core/matcher`: riconosce le risposte scritte a mano, refusi compresi
- `src/core/quiz`: il motore dei quiz, senza interfaccia. Regole di idoneità, scelta delle domande, riconoscimento, punteggi, partita, sfide
- `src/games/quiz`: le schermate, una sola per tutti i quiz
- `server/giudice.ts`: giudice facoltativo, spento e non pubblicato
- `src/core/party`: nomi condivisi, passaggio del telefono, classifica, partita salvata a ogni mossa
- `data-src/`: testi da cui nascono i dati, con fonti e licenze. Dopo una modifica: `npm run data`. Come si scrive una domanda: [docs/quiz.md](docs/quiz.md)
- `src/data`: file generati, da non toccare a mano (tranne `impostor/pairs.json`)

## Giochi

- In gruppo: Chi è l'Impostore, Quanti di Noi, Bomba, Asta, Falso d'Autore, Sintonia, Tribunale, Il nostro tavolo
- Da soli: Mix della sera (con la sfida del giorno), Coro, Fuori coro, A un soffio, Riavvolgi, Gioco Misterioso

I collegamenti alle vecchie rotte portano ai giochi nuovi, e i record di prima restano nelle statistiche come storici.

## Perché non si ripete

- Il mazzo per tutti ha 104 domande scritte una per una, in 12 temi. Il selettore non ripropone le ultime 35 finché ci sono alternative, e nella stessa partita non mette mai due volte la stessa idea.
- I pacchetti per appassionati (Pokémon, anime, lettere, dischi...) sono spenti finché non li accendi, e in un mix prendono al massimo tre turni su sette.
- I conti, prima e dopo: [docs/confronto.md](docs/confronto.md).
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

- La popolarità di una risposta è una stima di chi ha scritto la domanda, non un sondaggio su giocatori veri.
- Gioco Misterioso non usa copertine: le immagini sono protette da copyright e non funzionerebbero offline.
- Gemini non serve per giocare. Gli strumenti facoltativi per scrivere bozze sono spiegati in [docs/quiz.md](docs/quiz.md).
- Statistiche e partite restano sul telefono.
