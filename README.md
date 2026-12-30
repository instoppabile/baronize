# Baronize — nodo privato IPTV e YouTube Visualizer

Next.js App Router con due sezioni indipendenti: YouTube Visualizer pubblico su `/`, IPTV privata su `/iptv`. Solo IPTV, account e pannello admin richiedono il login. Nessuna registrazione pubblica: solo l'admin crea gli account. Configurazione e URL IPTV restano sul server. La pagina YouTube non richiede una sessione e non controlla periodicamente il login.

## Avvio locale

Richiede Node.js 24 LTS e npm.

1. `npm install`
2. Copia `.env.example` in `.env`.
3. Esegui `npm run admin:secret` in un terminale privato. Conserva la password generata in un password manager e copia la riga `ADMIN_PASSWORD_HASH='...'` nell'env **mantenendo gli apici singoli**, per evitare l'espansione dei caratteri `$`.
4. Imposta `IPTV_PLAYLIST_URL` e le origini CDN autorizzate in `IPTV_ALLOWED_ORIGINS`.
5. `npm run dev`, poi apri http://localhost:3000.

Non pubblicare il server di sviluppo. Per la produzione usa HTTPS e la configurazione container qui sotto. Non inserire mai le credenziali in variabili `NEXT_PUBLIC_*`.

## Attivare Google Analytics 4

1. In Google Analytics apri **Amministrazione → Stream di dati**. Crea uno stream **Web** per `https://baronize.pages.dev` e copia il suo ID di misurazione `G-…`.
2. Nello stream disattiva **Misurazione avanzata** se vuoi limitare i dati alle visualizzazioni di pagina registrate da Baronize.
3. Imposta `GA_MEASUREMENT_ID=G-…` in `.env` per l'avvio locale o Docker. Riavvia Next.js oppure ricrea il container. Su Cloudflare aggiungi `GA_MEASUREMENT_ID` come variabile di testo nel runtime del Worker o di Pages, in **Impostazioni → Variabili e segreti**, nell'ambiente di produzione. Pubblica la nuova versione.
4. Apri la home in una finestra privata, accetta le statistiche e controlla **Rapporti → In tempo reale**. Ripeti su `/legacy` per verificare anche la vista TV.

Il tag si carica dopo l'accettazione. Il visitatore può cambiare scelta da **Preferenze statistiche** in fondo alla pagina. Sono incluse le viste pubbliche `/it`, `/en` e `/legacy`, senza parametri nell'indirizzo della pagina registrata. Per disattivare l'integrazione, lascia vuota o rimuovi la variabile.

## Account, riavvio e recupero

- `MAX_USERS=10` è il limite totale **admin incluso**: inizialmente fino a 9 utenti ordinari. Il limite viene applicato dal backend, anche a richieste dirette alle API. Riavvia per applicare un nuovo valore. Prima di abbassarlo rimuovi gli account in eccesso: un elenco già superiore al limite causa un avvio chiuso agli accessi.
- L'admin crea gli utenti nel pannello `/admin`, solo con nome utente e password iniziale. Niente email, profili personali o iscrizioni autonome.
- L'unico dato utente persistente è un array JSON di nomi utente (`ROSTER_FILE`). Non contiene hash, password, sessioni, attività o date. Non modificarlo a caldo.
- Password utente (solo hash scrypt), sessioni, codici di attivazione, rate limit, chiavi del relay e playlist risiedono soltanto nella memoria del processo.
- Dopo **ogni riavvio o deploy**, gli utenti sono in attesa di configurazione. L'admin accede con la password di bootstrap e genera dal pannello un codice monouso per ciascun utente. Il codice dura 15 minuti e viene consegnato privatamente; non viene inviato automaticamente né salvato su disco.
- L'utente apre “Hai un codice di configurazione?” nel login e imposta la nuova password. Il solo nome utente non permette di rivendicare un account.
- Generare un nuovo codice revoca la password precedente e tutte le sessioni dell'utente. Rimuovere un account revoca immediatamente l'autorizzazione, comprese le connessioni live ancora aperte.
- `/account` richiede la password attuale per cambiarla e disconnette tutte le sessioni. Requisiti: 15–128 caratteri, niente nome utente, sequenze comuni o lunghe ripetizioni. Sono ammesse passphrase, spazi e Unicode. Gli hash usano scrypt N=131072, r=8, p=1, salt casuale.
- L'hash admin di bootstrap è un **segreto persistente di configurazione nell'env**, necessario per il recupero dopo il riavvio. La password admin cambiata nel pannello vale solo fino al riavvio; poi torna valida quella di bootstrap. Per modificarla in modo permanente rigenera il segreto nell'env.
- Cookie sessione HttpOnly, SameSite=Strict, Secure in produzione; token casuali di 256 bit conservati solo come hash in RAM. Sessioni: massimo 12 ore, 30 minuti senza richieste, fino a 5 per account. Nessun localStorage o sessionStorage.
- Origine e CSRF verificati sulle operazioni che modificano dati; permessi admin verificati sulle API. Rate limit in RAM, senza memorizzare IP. Nessun audit log, storico login o cronologia di visione.

## Restreamer IPTV

`IPTV_PLAYLIST_URL` deve essere una **playlist M3U/M3U8 con elenco canali**, non il manifest di un singolo canale. Viene caricata dal server (massimo 8 MiB / 5000 canali) e rinnovata in RAM ogni 5 minuti su richiesta. Il browser riceve solo nomi, gruppi e identificativi opachi. I loghi remoti della playlist non sono caricati.

- **HLS**: manifest, varianti, segmenti, mappe e chiavi passano dal relay autenticato. Gli URL upstream vengono sostituiti con riferimenti locali cifrati, legati alla sessione e invalidati al riavvio. Le richieste simultanee per la stessa risorsa condividono un solo fetch; cache RAM condivisa, manifest per 1 secondo e segmenti/chiavi per 60 secondi. Nessun file temporaneo. Supporto byte range per segmenti. Manifest con EXT-X-DEFINE o content steering vengono rifiutati.
- **MPEG-TS HTTP live**: una connessione upstream per canale attivo, distribuita a tutti gli spettatori tramite fan-out in RAM. L'upstream viene chiuso quando esce l'ultimo spettatore. Ogni spettatore ha una coda limitata a 2 MiB; quelli troppo lenti vengono disconnessi. Massimo 50 collegamenti per canale. Il browser usa `mpegts.js`; HLS usa `hls.js` o il supporto nativo.
- Nessuna transcodifica: codec e DRM devono essere compatibili col browser. Non importa film MP4/VOD, EPG o Xtream Codes. Una playlist M3U8 è distinta dal manifest HLS di un canale.
- Formato automatico: URL con percorso `.m3u8` → HLS; altri URL → MPEG-TS; MP4 non riproducibili. `IPTV_CHANNEL_FORMAT=hls` oppure `ts` forza il formato di tutta la playlist quando le URL non hanno estensione.
- `IPTV_ALLOWED_ORIGINS` elenca le origini **esatte** aggiuntive, incluso schema e porta, per stream, redirect, CDN e chiavi. L'origine della playlist è autorizzata automaticamente. Nessun wildcard. Le origini sconosciute vengono escluse/rifiutate. I canali mancanti spesso richiedono un'origine aggiuntiva nell'env.
- Solo HTTPS per default. `IPTV_ALLOW_HTTP=true` abilita esplicitamente upstream HTTP, non cifrati tra VPS e provider. Mai URL con userinfo (`user:password@host`); eventuali token restano nella query dell'URL server-side.
- Protezione SSRF: allowlist, controllo su ogni redirect, blocco di IP locali/privati/non globali e connessione all'IP DNS già verificato, senza seconda risoluzione. Non sono supportati provider su reti private. Alcuni intervalli speciali IPv6 vengono rifiutati in modo conservativo.
- Il provider vede l'IP del VPS, non i singoli spettatori. Può comunque mantenere i propri log. Limiti di connessione/banda/autorizzazione del provider restano applicabili, specialmente quando si aprono canali diversi.

### Limiti in env

| Variabile | Default | Significato |
| --- | --- | --- |
| `MAX_USERS` | 10 | Account totali, admin incluso; da 1 a 1000 |
| `MAX_PARALLEL_CHANNELS` | 4 | Canali distinti simultanei per account, condivisi tra le sessioni; da 1 a 9 |
| `MAX_LIVE_CHANNELS` | 8 | Canali MPEG-TS distinti simultanei sul nodo; massimo 32 |
| `RELAY_RAM_MB` | 128 | Cache HLS, tra 16 e 512 MiB |

Le quote canali HLS scadono dopo 45 secondi senza richieste. Chiudendo normalmente un player la quota viene liberata. La cache non è il limite totale di RAM: si aggiungono runtime Next.js, buffering di rete, fan-out e fino a circa 256 MiB per due operazioni scrypt parallele. Il container ha un tetto complessivo di 1 GiB. La riproduzione già bufferizzata nel browser può proseguire per qualche secondo dopo una revoca.

## Produzione su VPS

Esempio per Docker Compose su Linux, **un solo processo e una sola replica**. Le sessioni in RAM non sono condivise tra worker o VPS; non usare PM2 cluster, repliche o hosting serverless con questo modello.

1. Configura `.env`, impostando `APP_ORIGIN=https://tuo-dominio.example` senza slash finale, e il segreto admin. Per attivare «Offrimi un caffè», compila i campi `TIP_*` di `.env.example` nel tuo `.env` o nelle variabili runtime del Worker e riavvia o ridistribuisci. Usa una email PayPal confermata e indirizzi pubblici di ricezione sulle rispettive mainnet. I metodi vuoti vengono nascosti.
2. Installa certificati validi in `deploy/tls/fullchain.pem` e `deploy/tls/privkey.pem`. Il processo Nginx usa UID/GID 101: rendi directory e chiave leggibili da quel gruppo, senza renderle pubbliche (ad esempio directory 750 e chiave 640). Le chiavi TLS non entrano nell'immagine Docker.
3. Esegui `docker compose up --build -d`.
4. Esporre solo la porta HTTPS 443. La porta Next.js rimane nella rete interna del compose.

La configurazione inclusa disabilita access/error log Nginx, logging dei container e buffering su file del proxy. Il filesystem del container app è in sola lettura salvo il volume `/data` dei nomi utente; `/tmp` è tmpfs. Core dump disabilitati; `memswap_limit` uguale a `mem_limit` impedisce swap del container sui sistemi che supportano il relativo controllo cgroup. Next telemetry disabilitata. Nessun analytics e nessun font remoto.

Il codice e la configurazione env/TLS rimangono naturalmente persistenti. Per evitare che la RAM venga scritta su disco anche a livello host, verificare swap/cgroup, crash dump, strumenti di monitoraggio e snapshot del VPS. Non aggiungere proxy/CDN/APM con log abilitati. La configurazione non controlla i sistemi del provider o dell'hosting. Con i log disabilitati la diagnosi operativa è limitata; non attivare registrazioni di header, URL o corpi delle richieste per fare debug in produzione.

Il Dockerfile installa le dipendenze in fase di build. Questa consegna non include un lockfile validato: prima del rilascio, installa le dipendenze, conserva `package-lock.json`, esegui le verifiche e aggiorna la build a `npm ci` per ottenere installazioni riproducibili.

## YouTube Visualizer

Separato dall'IPTV: un link carica il player ufficiale su `youtube-nocookie.com`, solo dopo un'azione esplicita. YouTube riceve comunque IP e dati di connessione del browser: questa funzione **non offre la stessa riservatezza del relay IPTV**.

Nella scheda **Link YouTube**, incolla il link e premi **Riproduci**, oppure premi **Prova** lasciando il campo vuoto per il video di esempio. Il player si carica e il visual ambientale rallenta in pausa e accelera in riproduzione seguendo gli eventi Play/Pausa/Stop esposti dall'IFrame API. Il box Visualizer è chiuso di default; si può espandere manualmente e si apre automaticamente quando viene collegata una traccia audio valida. La barra informativa sotto il link è stata rimossa. Nessuna richiesta di condivisione audio viene aperta automaticamente. Questo visual è dichiarato ambientale: non rappresenta frequenze, volume o battiti reali, ed è indipendente dal supporto alla cattura audio della scheda in Firefox/Chrome.

**Analisi audio reale (opzionale: richiede consenso)** attiva Web Audio e la cattura della scheda, dove disponibili. Solo quel comando chiama getDisplayMedia e crea un AudioContext. Il browser richiede la scelta della scheda e il consenso a ogni nuova acquisizione; il sito non può eliminarli. L'iframe YouTube è cross-origin e l'IFrame API non espone campioni audio. Per analisi reale senza condivisione serve invece una sorgente audio controllata dalla pagina (file o stream proprio compatibile con Web Audio/CORS), normalmente avviata con un clic.

L'analisi opzionale richiede HTTPS/localhost e un browser desktop con condivisione audio delle schede. Le preferenze di acquisizione non escludono l'audio prodotto dalla scheda e mantengono l'ascolto locale; sono dipendenti dal supporto del browser. Un'uscita a guadagno zero mantiene attivo il grafo senza duplicare il suono. L'interfaccia distingue segnale, silenzio, traccia silenziata e contesto sospeso. Stop Sharing o chiusura del componente libera le risorse. Non viene registrato o trasmesso audio al server.

L'autoplay di YouTube può comunque essere bloccato dal browser: in quel caso basta premere Play nel player; non viene chiesto alcun permesso di cattura.

### Radio e traccia successiva

Il link viene normalizzato senza perdere il parametro list. Se manca start_radio, viene aggiunto start_radio=1; un valore già presente non viene sovrascritto. Se il link non contiene una playlist e la Radio è attiva, il sito tenta un Mix RD + ID_VIDEO: è una convenzione non documentata come API ufficiale, non una garanzia di suggerimenti nell'embed.

Il player integra l'IFrame API ufficiale, caricata solo dopo l'avvio dell'utente. YouTube gestisce la playlist; alla fine di un brano il sito controlla che non sia già in corso il successivo e richiama nextVideo() solo quando esiste un'altra traccia. Sono disponibili Precedente, Successivo e Solo questo video. I Mix mancanti, le restrizioni di incorporamento e il blocco autoplay vengono segnalati; non viene effettuato scraping dei suggerimenti. Il visual resta collegato alla stessa scheda durante il cambio brano.

Quando il player web espone più brani, il pulsante **Scaletta** apre l'elenco completo nell'ordine del player. Su schermi piccoli il pulsante mostra l'icona di un elenco. Seleziona un brano per riprodurlo o premi Esc per chiudere. La posizione evidenziata segue il player anche quando cambia il Mix.

All'apertura vengono richiesti solo i titoli mancanti. Con una chiave browser valida si usa [videos.list](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) con un massimo di 50 ID per chiamata. Senza chiave, il servizio locale dei titoli accetta gruppi di 20. I brani privi di titolo restano selezionabili tramite il numero. Se YouTube non fornisce un Mix, la Radio può proporre il brano originale e fino a 20 suggerimenti. Un Mix nativo arrivato in ritardo ha la precedenza finché non è stata avviata la scaletta dei suggerimenti.

La Radio generata e l'integrazione con i suggerimenti reali vanno verificate nel browser: la lista fornita da YouTube può differire dalla pagina principale e può non essere disponibile su youtube-nocookie.com. La libreria API proviene da www.youtube.com (e può caricare script da s.ytimg.com); il dominio del player resta youtube-nocookie.com. Le scelte di privacy della sezione YouTube non equivalgono a quelle del relay IPTV.

Sei test aggiuntivi verificano parametri Radio, conservazione playlist, URL non attendibili, fallback al video singolo e avanzamento condizionato alla disponibilità della traccia successiva.

### Ricerca di canzoni

Premi **Cerca** per ottenere fino a 50 video distinti con una singola richiesta di ricerca. La Data API riceve `maxResults=50`. La modalità server con YouTube.js usa i video della prima pagina, che può contenerne meno. Baronize evita di richiedere altre pagine per riempire l'elenco. Durante la digitazione non viene inviata alcuna ricerca. La riproduzione, la Radio e i link incollati funzionano come prima. Le miniature sono caricate da `i.ytimg.com`.

#### Cache sul dispositivo

Le ricerche riuscite, compresi testo e risultati, sono conservate per **30 giorni** dalla prima risposta. La scadenza rimane invariata quando si riutilizza una ricerca. L'app controlla le scadenze all'avvio e a ogni accesso alla cache, eliminando le voci scadute. Il filtro **Ultimo mese** si riferisce ai 30 giorni precedenti la ricerca originale. Una nuova ricerca dopo la scadenza aggiorna i risultati.

Le pagine web, TV e Tizen dello stesso sito e profilo browser condividono la cache locale `baronize:search:v2`. La chiave di ogni voce distingue il metodo di ricerca e i filtri, ignora maiuscole e spazi superflui e non include la chiave API. La versione TV conserva separatamente le ultime 20 ricerche riuscite per i suggerimenti.

La cache contiene fino a 100 ricerche. Se lo spazio scarseggia le più vecchie possono essere eliminate prima. Con `localStorage` indisponibile resta la cache in memoria della pagina. Su un dispositivo condiviso chi utilizza lo stesso profilo ha accesso ai dati locali. Per rimuoverli è possibile cancellare i dati del sito nel browser.

#### Ricerca diretta dal browser

Per usare la connessione del visitatore su desktop, mobile, `/legacy` e `/tizen-player`, configura una chiave dedicata al browser.

1. Abilita **YouTube Data API v3** nel progetto Google Cloud e crea una chiave API standard dedicata. La chiave sarà visibile nel browser. Evita di riutilizzare chiavi private o senza restrizioni.
2. Nelle [restrizioni della chiave](https://docs.cloud.google.com/docs/authentication/api-keys) seleziona **Siti web** e aggiungi `https://baronize.pages.dev` e `https://baronize.pages.dev/*`. Autorizza solo i domini effettivamente utilizzati. Limita la chiave alla sola **YouTube Data API v3**.
3. Imposta `YOUTUBE_BROWSER_API_KEY` nell'ambiente di esecuzione del Worker Cloudflare che serve il sito, oppure in `.env` per Compose. Non salvare il valore nel repository. Pubblica la nuova build o ricrea l'app locale con la configurazione aggiornata.
4. Ricarica la pagina. L'avviso sotto il campo indica che la ricerca è diretta. Nel pannello Rete del browser usa una ricerca nuova e verifica che **Cerca** invii una GET a `https://youtube.googleapis.com/youtube/v3/search` senza POST a `/api/youtube/search`. Radio, titoli e video recenti usano ancora i propri servizi.

Google riceve il testo cercato, l'IP di uscita del browser e l'origine del sito. La richiesta usa l'header `X-Goog-Api-Key` e omette i cookie. I dispositivi che eliminano il referrer possono ricevere un rifiuto. Una ricerca in cache evita la chiamata alla Data API. Il browser può comunque richiedere le miniature a `i.ytimg.com`.

La [quota Google predefinita](https://developers.google.com/youtube/data/determine_quota_cost) è di 100 chiamate `search.list` al giorno per progetto, condivise tra i visitatori. Verifica la quota effettiva nella console Google Cloud. Con la modalità diretta attiva, errori di rete, chiave non valida e quota esaurita non causano un secondo invio al server. Rimane possibile usare un link YouTube.

#### Ricerca tramite server

Con `YOUTUBE_BROWSER_API_KEY` assente o vuota rimane attivo il POST pubblico a `/api/youtube/search`. YouTube.js effettua la ricerca dalla connessione del server senza richiedere credenziali Google. La vecchia variabile `YOUTUBE_API_KEY` viene ignorata. Una chiave browser non vuota con formato errato blocca la ricerca e mostra un errore di configurazione.

Il limite `YOUTUBE_SEARCH_DAILY_LIMIT` vale solo sul server e ha un valore predefinito di 1000 nuove ricerche ogni 24 ore. Ogni istanza accetta al massimo 6 nuove ricerche al minuto e 2 contemporanee. Le richieste identiche condividono la chiamata e la cache in RAM di 100 voci per 30 giorni. La risposta include `expiresAt` in millisecondi Unix per mantenere la stessa scadenza sul dispositivo. I limiti sono condivisi tra i visitatori della stessa istanza e si azzerano al riavvio.

#### Filtri avanzati

La pagina web offre pertinenza, visualizzazioni, ultimo mese e durata. La modalità diretta usa gli ultimi 30 giorni per **Ultimo mese** e le fasce di durata della [Data API](https://developers.google.com/youtube/data/reference/rest/v3/search/list), che possono differire da YouTube.js. **Privilegia musica** aggiunge `music` alla ricerca. La modalità diretta richiede solo video incorporabili e riproducibili su siti esterni. Il player può comunque incontrare restrizioni.

## Verifiche e stato della consegna

```sh
npm test
npm run check
npm run build
```

**Eseguiti in questo ambiente:** 41 test Node passati, su password, riavvio, limite account, codici monouso, scadenze, revoche e annullamento connessioni, rate limit, quote canali, parser, allowlist/IP, pinning DNS, token HLS, riscrittura manifest, deduplicazione e fan-out. Nove test aggiuntivi verificano il ciclo di acquisizione audio con dipendenze simulate: ordine del gesto utente, assenza di traccia, consenso negato, annullamento, silenzio, sospensione e pulizia delle risorse.

**Non ancora verificati:** installazione npm, controllo TypeScript completo, build Next.js, container e riproduzione nel browser con un provider reale. Il registro npm non è accessibile dall'ambiente di preparazione. Non sono state fornite una playlist reale o credenziali VPS. Non è stato effettuato un audit di sicurezza indipendente.

Riferimenti tecnici: https://nextjs.org/docs/app/guides/authentication · https://developer.mozilla.org/docs/Web/API/AnalyserNode · https://github.com/video-dev/hls.js · https://github.com/xqq/mpegts.js · https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
# Ultimi embed condivisi su Cloudflare

L'API `/api/youtube/recent` usa il Durable Object `EMBED_HISTORY`, condiviso da
tutte le istanze tramite il nome `community`. Conserva un array persistente di
massimo 100 elementi, ciascuno con solo `link` e `addedAt`. Un link già presente
torna in cima con la nuova data; gli elementi più vecchi vengono rimossi nella
stessa transazione. La pagina mostra 20 elementi e si aggiorna ogni 30 secondi.

Il prossimo deploy con `wrangler.jsonc` crea automaticamente il binding e lo
storage tramite la migrazione `embed-history-v1`. L'entrypoint
`cloudflare-worker.mjs` esporta sia il Worker OpenNext sia il Durable Object.
Non occorre configurare un database esterno. La vecchia cronologia RAM non viene
migrata. Con `next dev` o hosting Node senza Cloudflare resta il fallback in RAM,
condiviso solo nel singolo processo e perso al riavvio.

