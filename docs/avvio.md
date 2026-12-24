# Party Arcade con server

Il gioco riconosce le risposte sul dispositivo. Il server può aiutare a interpretare una risposta libera quando il mazzo non la riconosce. Se il servizio è spento, la rete manca o Google non risponde, la partita prosegue con le regole locali. Il servizio non assegna punti e non genera classifiche di popolarità.

## Sul sito pubblico, senza server

Su GitHub Pages non gira nessun server. L'arbitro funziona dentro l'app, con gli stessi controlli di `server/giudice.ts`, e parla con Google direttamente dal telefono.

1. In Home tocca **Gemini**, crea una chiave in [Google AI Studio](https://aistudio.google.com/apikey) e incollala.
2. L'app chiede a Google quali modelli può usare quella chiave e sceglie il Flash-Lite stabile più recente.
3. Da lì in poi l'arbitro si accende da solo a ogni apertura. Se la chiave è stata revocata il pulsante mostra **Gemini !**. Senza rete si gioca con le regole locali.

La chiave resta in chiaro nella memoria del browser di quel telefono. Non finisce nel codice, nel sito, nei link o nella cache dell'app, ma la può leggere chi usa quel telefono sbloccato e qualunque altra pagina pubblicata sotto `hypee1.github.io`. Usa una chiave dedicata, senza altri servizi collegati, e se Google lo permette limitala al sito `https://hypee1.github.io/*`. Il tetto è di 60 verifiche al giorno per telefono. Valgono le condizioni di Google riportate qui sotto.

## Versione privata ospitata

Apri il sito con l’account proprietario. Per il gioco personale puoi cominciare subito, lasciando Gemini spento. Non occorre tenere acceso il PC.

Verifica le [condizioni di Google](https://ai.google.dev/gemini-api/terms) prima di attivare il servizio. L’API è destinata a progetti professionali o aziendali per maggiorenni. Non va usata in app destinate a minori o che potrebbero essere usate da minori. Per offrire un’app con questa API a utenti nello Spazio economico europeo Google richiede servizi a pagamento.

Per un progetto idoneo, procedi così.

1. Ottieni una chiave dedicata da [Google AI Studio](https://aistudio.google.com/apikey). Controlla fatturazione, modello abilitato e limiti del progetto.
2. Nella pagina iniziale della versione privata apri **Gemini**. Inserisci il modello e la **Chiave API Gemini**. Leggi il consenso e, se corrisponde al tuo progetto, premi **Verifica e attiva**.
3. Il server verifica che Google riconosca il modello e supporti la generazione. La conferma non garantisce credito, disponibilità o qualità delle risposte future.
4. Per disattivare il servizio usa **Gemini → Disattiva e rimuovi la chiave**. Per revocare del tutto una chiave agisci anche in Google AI Studio.

La chiave viene inviata in HTTPS al server, cifrata con AES-GCM e associata all’identità autenticata. Il browser non la inserisce nella memoria locale e il server non la restituisce al browser. Evita di condividere chiavi in chat, nel repository e nei file pubblici.

Quando il servizio è attivo, Google riceve la domanda, il criterio, le possibili risposte e il testo da valutare. Evita dati personali. Le verifiche ripetute possono usare una cache temporanea in memoria. Il server privato limita le nuove verifiche a 60 al giorno per account. Anche le richieste non riuscite possono consumare un tentativo. Si applicano le quote e i costi del progetto Google.

## Per chi gestisce l’hosting

La build privata si crea con Node 24 e `npm run build:private`. Produce un Worker in `dist/server/index.js` che include i file dell’app. Il file di configurazione di hosting e i segreti appartengono al progetto privato. Per la produzione servono accesso riservato al proprietario, un gateway fidato che rimuova le intestazioni di identità fornite dai visitatori e imposti `oai-authenticated-user-id`, un bucket R2 privato chiamato `BUCKET` e il segreto stabile `SETTINGS_KEY` di 32 byte casuali in Base64. Cambiare il segreto rende illeggibili le chiavi salvate. Non esporre il Worker direttamente a Internet senza il gateway. La pubblicazione privata e GitHub Pages hanno distribuzioni separate.

### Alternativa con Node e GitHub Pages

Usa questa modalità solo se gestisci un server tuo. La copia ospitata usa già il suo server.

1. Copia `.env.server.example` in `.env.server` sul server privato. Proteggi il file e inserisci `GEMINI_API_KEY` e `GEMINI_MODEL`. Genera un codice con `npm run codice` e usalo come `REVIEW_TOKEN`. Il codice consente di consumare la quota, quindi mantienilo riservato.
2. Per la prova su un singolo computer lascia i valori di rete dell’esempio. Esegui `npm run build` e `npm start`, poi apri `http://127.0.0.1:8787`. All’avvio il server controlla l’accesso al modello.
3. Per un server remoto usa HTTPS e un gestore del processo Node. Imposta `REVIEW_ORIGIN` sull’origine esatta del frontend, ad esempio `https://hypee1.github.io` senza percorso. In `src/data/giudice.json` configura solo il campo `origin` con l’origine HTTPS del server di verifica. Ricompila il sito. Il limite di questo server è in memoria e si azzera al riavvio.
4. Nelle impostazioni di una partita apri **Arbitro**. Inserisci soltanto il codice di gioco che inizia con `pa_`. Si cancella ricaricando la pagina. La chiave Google resta sul server.

La variante Node non impedisce l’accesso ai file statici. Se ti occorre un sito privato, limita anche il frontend agli account autorizzati. Pubblica solo la build statica di `npm run build` su Pages. Lascia i segreti fuori dalle variabili `VITE_*` e dalla cartella `public/`.
