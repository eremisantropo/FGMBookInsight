# FGM BookInsight

Anteprima del motore nel ramo `book-engine-lab`. Usa il Worker, l'interfaccia e D1 esistenti, con due migrazioni additive. L'ambiente di prova non richiede un account Cloudflare né un modello AI. Nessuna modifica del database di produzione è inclusa nel collaudo.

## Esegui in locale

Node 24 (o >=22.13 per i test SQLite).

```sh
npm test
npx wrangler@4.173.1 d1 migrations apply DB --local
npx wrangler@4.173.1 dev --local --ip 127.0.0.1 --port 8793
```

Per collaudare la moderazione in locale, passa a Wrangler `--var ADMIN_TOKEN:<token-di-prova>`. Imposta lo stesso valore in `BOOK_TEST_ADMIN`; installa Playwright in un ambiente temporaneo o con `npm install --no-save playwright` e procurati un Chromium di test. `CHROMIUM_PATH` può indicare il binario installato; altrimenti usa `npx playwright install chromium`. Lancia `node scripts/browser-test.mjs`, che si rifiuta di usare un server diverso dal loopback. `REQUIRE_EXTERNAL=1` richiede anche almeno un risultato reale per *Orgoglio e pregiudizio*, ma non è obbligatorio nei test CI a causa dei limiti dei cataloghi. Il test salva il PDF solo nella directory temporanea.

I segreti di produzione si impostano come secret del Worker, mai in Git. `ADMIN_TOKEN` deve essere casuale e forte; senza di esso, strumenti admin e proposte sono disabilitati. `GOOGLE_BOOKS_KEY` è opzionale e non necessaria. Non attivare piani a pagamento. I token collaboratori si vedono una sola volta, sono revocabili e il database salva solo il loro hash.

## Come funziona

- Riconoscimento senza modello: testo normalizzato, distanza di modifica e parole dell'autore; catalogo locale di riferimento, Open Library per opere/autori e Wikidata per titoli con autore esplicitamente registrato. Google Books è un adattatore facoltativo. Con omonimi o risultati incerti, l'utente sceglie. I cataloghi sono soggetti a limiti: il Worker usa timeout e cache locale al processo; una scheda locale resta disponibile senza rete.
- La scheda dimostrativa separa Scoperta e Studio nel codice, nelle risposte e negli ID salvati. Registra fonti da biblioteca, editore, enciclopedia e didattica. Marcovaldo ha venti racconti, non capitoli; ne commentiamo quattro e rimandiamo all'indice dell'edizione citata. Per altre opere può aggiungere un breve estratto enciclopedico attribuito solo quando titolo e autore combaciano. Senza prove ulteriori la scheda resta bibliografica: nomi, capitoli o quiz non si fabbricano.
- Il pubblico legge le schede e può salvare la scheda fissa di Marcovaldo. Un curatore può salvare identità confermate; gli altri inviano correzioni citate tramite invito. Le note sono pubbliche soltanto dopo approvazione umana e restano nello storico: non sostituiscono silenziosamente la scheda di base. Per evitare spoiler lo storico appare solo in Studio. Le risposte dei quiz restano sul dispositivo.
- Llama su Workers AI e Gemini sono da confrontare come generatori di **bozze** su uno stesso insieme di fonti, non come autorità bibliografiche. Valutare corrispondenza tra fatti e fonti, accuratezza delle omissioni, separazione spoiler, quota e latenza. Nessuno dei due viene chiamato nel ramo e il binding AI è disattivato. Non è stato attivato alcun servizio.
- Il PDF è ottenuto dal browser con **Stampa / Salva PDF** e il foglio di stile di stampa. Non viene caricato su Cloudflare o su terze parti.

## Prima della pubblicazione

Prima fare una preview Cloudflare con D1 **separato** e le migrazioni applicate. Verificare che gli asset e le funzioni provengano dallo stesso commit e che non ci siano costi o chiavi esposte. Per l'istanza esistente applicare le migrazioni al database corretto soltanto quando è approvato il rilascio, dopo backup. I dati e le tabelle precedenti vengono preservati; le vecchie schede v6 restano leggibili. La moderazione pubblica note, non mantiene ancora uno storico dei diff campo per campo. La copertura di schede approfondite oltre Marcovaldo è ancora da estendere.
