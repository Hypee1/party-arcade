# Prima e dopo

Prima: versione 0.6.0 (`c375de3`). Dopo: 0.7.0, mazzo `tvuv2f`. Misure del 24 dicembre 2026, rifattibili con `npm run quiz:prima`, `quiz:simula` e `quiz:audit`.

## Catalogo che esce a chi non tocca niente

| Misura | Prima | Dopo |
|---|---|---|
| Domande | 543 | 104 |
| Idee distinte | 134 basi | 88 famiglie |
| Varianti fatte in automatico | 415 (76,4%) | 0 |
| Scene di vita quotidiana | 0 | 54 |
| Domande su Pokémon | 86 | 0 |
| Giochi di lettere | 197 | 0 |
| Domande con un dato che hanno fonte e data | 0 | 50 su 50 |

Il mazzo è molto più piccolo, ed è una scelta. Le domande vecchie non sono sparite: stanno nei pacchetti, spenti finché qualcuno non li accende (1.621 domande in tutto, contando le varianti della stessa lista). Non sono state riverificate voce per voce, e l'app lo dice.

## 1.000 partite da sette, semi fissi, senza cronologia

| Misura | Prima | Dopo |
|---|---|---|
| Turni automatici | 68,3% | 0% |
| Turni su anime, videogiochi o Pokémon | 33,2% | 0% |
| Turni con giochi di lettere | 25,3% | 0% |
| Partite con almeno un turno specialistico | 100% | 0% |
| Partite con due varianti della stessa idea | 7,5% | 0% |
| Partite con meno di cinque temi | non misurabile, i temi non c'erano | 0% |
| Partite più corte di sette | 0% | 0% |

Dopo, i temi per partita sono 5 in 419 casi, 6 in 469 e 7 in 112. Ogni mix ha quattro scene, una linea del tempo, una stima e un bersaglio.

## Dieci partite di fila con la memoria accesa, cento serie per profilo

| Profilo | Contenuti esclusi rientrati | Turni tornati entro 35 domande | Turni specialistici |
|---|---|---|---|
| Per tutti | 0 | 0 su 7.000 | 0 |
| Senza sport | 0 | 0 su 7.000 | 0 |
| Senza sport, storia e tecnologia | 0 | 482 su 7.000 | 0 |
| Solo casa, cibo e amici | 0 | 4.100 su 6.000, partite da 6 | 0 |
| Con cinema e geografia | 0 | 0 su 7.000 | 2.804 su 7.000 |
| Con ogni pacchetto | 0 | 0 su 7.000 | 3.000 su 7.000 |
| Solo Coro, solo Fuori coro | 0 | 0 su 7.000 | 0 |
| Solo A un soffio | 0 | 2.881 su 7.000 | 0 |
| Solo Riavvolgi | 0 | 5.700 su 7.000 | 0 |

Le ripetizioni di Riavvolgi non sono un difetto del selettore: ci sono 13 domande e una partita ne usa 7. Serve scriverne altre. Lo stesso, in piccolo, per A un soffio (37).

Al primo giro con due pacchetti accesi il 59% dei turni era specialistico. Ora il tetto è di tre turni su sette, salvo in "Da intenditori".

## Una partita del nuovo motore (seme `dopo-0`)

| Turno | Domanda | Risposta che dà 100 |
|---|---|---|
| Coro | Il computer si blocca. Qual è il tuo primo rimedio? | Lo spengo e lo riaccendo |
| Fuori coro | Primo giorno di palestra. Cosa fai pur di sembrare esperto? | Regolo un attrezzo a caso |
| Stima | Quanti metri è lungo il traforo del Monte Bianco? | 11.611 metri |
| Coro | Tre centimetri di neve in città. Cosa succede subito? | Traffico bloccato |
| Bersaglio | Quale Paese dell'Unione europea ha circa 10 milioni di abitanti? | Grecia |
| Il più antico | Nomina una città che ha ospitato le Olimpiadi invernali. | Chamonix |
| Fuori coro | Al cinema c'è sempre quello che dà fastidio. Cosa fa? | Russa |

Quella di prima, seme `prima-0`, è in [quiz-prima.md](quiz-prima.md).

## Quello che questi numeri non dicono

- Che le domande divertano. Nessuna persona le ha ancora provate: il metodo è in [quiz.md](quiz.md).
- Quanto è popolare davvero una risposta. Le fasce sono stime di chi ha scritto le scene, e anche i voti editoriali sono di chi le ha scritte.
- Come va su un iPhone vero. Le prove sono fatte con Chromium a 320, 390, 430, 820 e 1440 pixel.

Immagini: [prima](immagini/prima/) e [dopo](immagini/dopo/).
