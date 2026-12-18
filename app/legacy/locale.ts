import type { Locale } from '../../lib/locale.ts';

const markup: Record<string, string> = {
  'Baronize TV | Visualizer musicale per YouTube': 'Baronize TV | Music Visualizer for YouTube',
  'Cerca e ascolta musica da YouTube con il visualizer Baronize su Smart TV e browser meno recenti.': 'Play and visualize YouTube music on Smart TVs and older browsers.',
  'Se il video è fermo, premi OK nel riquadro.': 'If the video is paused, press OK in the player.',
  'Link non valido. Inserisci un video YouTube.': 'Invalid link. Enter a YouTube video.',
  'Incolla un link o cerca un artista. Per la demo, lascia vuoto il link e premi Guarda.': 'Paste a link or search for an artist. Leave the link blank and press Watch to try the demo.',
  'Il Mix parte se disponibile. Se il video resta nero, premi Play o OK sul video.': 'The Mix starts if available. If the screen stays black, press Play or OK on the video.',
  'Scegli una copertina qui sotto. Anche i video che apri entrano nella selezione condivisa.': 'Choose a video below. The videos you open are added to the shared selection.',
  'Effetti ambientali simulati · Frecce per cambiare scena · OK per uscire da schermo intero': 'Ambient visuals · Arrow keys to change scenes · OK to exit full screen',
  'Fatto per ascoltare. Disegnato per perderti.': 'Made for listening. Designed to get lost in.',
  'I video aggiunti da link o ricerca su questo browser.': 'Videos you added from links or search on this browser.',
  Precedente: 'Previous', Successivo: 'Next', Successiva: 'Next', Pausa: 'Pause', Riproduci: 'Play',
  'Torna alla pagina': 'Back to page', 'Solo questo video': 'This video only',
  'Modalità cinema': 'Cinema mode', 'Chiudi video': 'Close video', 'Video YouTube': 'YouTube video',
  'La tua musica.': 'Your music.', 'Un’altra dimensione.': 'Another dimension.',
  'Schermo intero': 'Full screen', '>Esci<': '>Exit<',
  'Link YouTube': 'YouTube link', 'Copia link YouTube': 'Copy YouTube link',
  'Link o ID del video': 'Video link or ID', '>Guarda<': '>Watch<',
  'Cerca su YouTube': 'Search YouTube', 'Titolo o artista': 'Title or artist', '>Cerca<': '>Search<',
  'GUIDA TV': 'TV GUIDE', 'Tre gesti. Tutto un altro mood.': 'Three steps. A whole new mood.',
  'Trova il tuo sound.': 'Find your sound.', 'Fai partire la musica.': 'Let the music play.',
  'Scopri cosa ascoltano gli altri.': 'See what others are listening to.',
  'I miei video': 'My videos', 'Pagine dei miei video': 'My video pages',
  'LA SELEZIONE DI TUTTI': 'COMMUNITY PICKS', 'Ultimi video della community': 'Latest community videos',
  '>Aggiorna<': '>Refresh<', 'Condividi Baronize su': 'Share Baronize on',
  'Condividi Baronize': 'Share Baronize', 'Repository pubblica': 'Public repository',
  'Offrimi un caffè · In arrivo': 'Buy me a coffee · Coming soon', 'Offrimi un caffè': 'Buy me a coffee',
};

const messages: Record<string, string> = {
  'Link copiato': 'Link copied', 'Copia il link YouTube': 'Copy the YouTube link',
  'Copia link YouTube': 'Copy YouTube link', 'Copia link di ': 'Copy link to ',
  'Connessione non disponibile. Riprova.': 'Connection unavailable. Try again.',
  'Risposta non valida. Riprova.': 'Invalid response. Try again.',
  'Servizio non disponibile.': 'Service unavailable.',
  'Video singolo': 'Single video', ' non disponibile · video singolo': ' unavailable · single video',
  'Premi Play oppure seleziona il video e premi OK.': 'Press Play or select the video and press OK.',
  'Errore YouTube ': 'YouTube error ', ' · Prova un altro video.': ' · Try another video.',
  'Caricamento scaletta…': 'Loading playlist…', 'Avvio del video…': 'Starting video…',
  'Se resta fermo, premi OK direttamente sul video.': 'If the video stays paused, press OK directly on the video.',
  Pausa: 'Pause', Riproduci: 'Play', 'Archivio non aggiornato.': 'Could not refresh the video archive.',
  'Pagina ': 'Page ', ' di ': ' of ', 'Video YouTube': 'YouTube video', 'it-IT': 'en-US',
  'Inserisci almeno due caratteri.': 'Enter at least two characters.', 'Ricerca…': 'Searching…',
  'Nessun risultato.': 'No results.', 'Nessun video.': 'No videos.', 'Nessun video salvato.': 'No saved videos.',
  'Nessun video personale.': 'You haven’t added any videos.',
  'Nessun video recente.': 'No recent videos.',
};

function alternatives(values: string[]) {
  return values.sort((a, b) => b.length - a.length)
    .map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
}

const markupPattern = new RegExp(alternatives(Object.keys(markup)), 'g');
const messagePattern = new RegExp(alternatives(Object.keys(messages).map(key => "'" + key + "'")), 'g');

export function legacyMarkup(locale: Locale) {
  // Only translate static markup. Interpolated URLs, form values and SVGs remain intact.
  return (parts: TemplateStringsArray, ...values: string[]) => parts.map((part, index) =>
    (locale === 'en' ? part.replace(markupPattern, key => markup[key]) : part) + (values[index] ?? '')
  ).join('');
}

export function legacyScript(locale: Locale, script: string) {
  return locale === 'it' ? script : script.replace(messagePattern, key => JSON.stringify(messages[key.slice(1, -1)]));
}
