# Flappy Kiro

Un Flappy Bird con tre modalità, giocabile nel browser da PC e da telefono.

**Gioca:** https://wessoraro.github.io/aidlc-workshop/

| Modalità | Cosa è |
|---|---|
| **Kiro** | Il fantasma Ghosty tra tubi verdi, di notte. Una vita, regole semplici. |
| **Acciaieria** | Un uccello con l'elmetto in una fabbrica: 3 vite, stelle, tubi d'acciaio, tubi caldi e gru. |
| **Acciaieria 3D** | Le regole di Acciaieria in 3D: ombre, riflessi, bagliore su metallo incandescente e sole, scintille dai tubi caldi, piume quando l'uccello viene colpito, lingotti su un nastro trasportatore, un carroponte con la siviera, fumo, lucciole e un cielo che passa da mezzogiorno al crepuscolo col punteggio. Sui dispositivi lenti il bagliore e poi le ombre si spengono da soli. Compare solo se il browser supporta WebGL. |

## Comandi

- **PC:** barra spaziatrice per saltare, `Esc` per la pausa.
- **Telefono:** un tocco per saltare, il pulsante in alto a destra per la pausa.
- **Gamepad:** A, B, X, Y per saltare; Start o Back per la pausa.

## Cosa trovi in gioco

- **Record e medaglie** (bronzo da 10 punti, argento da 25, oro da 50), salvati nel browser per ogni modalità.
- Nel menu iniziale il numero di partite giocate.
- **Scudo:** assorbe un urto.
- **Rallentatore** e **punti doppi:** durano qualche secondo.
- **Muri mobili** dopo i 12 punti.
- Musica che accelera col punteggio, suoni generati dal browser, vibrazione sul telefono.
- **Italiano e inglese**, scelti dalla lingua del browser.
- Rispetta "riduci animazioni" del sistema; il gioco va in pausa se esci dalla pagina.
- Pulsante **Condividi punteggio** a fine partita.
- Si può **installare** come app e funziona anche senza rete.

## Sviluppo

Non serve nessuna installazione: sono file statici. Per provarlo in locale basta un server qualunque nella cartella, per esempio `npx serve .`.

```
npm test        # esegue tutti i test (Node 18 o più recente)
```

```
index.html          pagina e livelli (3D sotto, menu e testi sopra)
src/game.js         regole del gioco, senza codice del browser
src/menu.js         menu e stato delle schermate
src/main.js         disegno 2D di Kiro, input, suoni e collegamento di tutto
src/theme.js        disegno 2D di Acciaieria
src/render3d.js     la scena 3D (Three.js)
src/fx.js           particelle, scintille, medaglie e oggetti
src/records.js      record e medaglie
src/i18n.js         testi in italiano e inglese
vendor/             Three.js (licenza MIT, vedi vendor/three.LICENSE)
test/               test automatici
sw.js               service worker (app installabile e offline)
aidlc/              il registro del lavoro fatto con AI-DLC
```

Le regole di gioco non conoscono il browser, quindi si provano in Node con i test. La scena 3D si costruisce anche senza WebGL, e i test controllano che segua lo stato del gioco.

Quando cambi i file del gioco, aumenta `CACHE` in `sw.js`, così chi ha installato l'app riceve la versione nuova.

## Crediti

- [Three.js](https://threejs.org/), licenza MIT.
- Il fantasma Ghosty è l'immagine di Kiro già presente nel progetto.
- Le immagini della modalità Acciaieria sono state ritoccate per togliere loghi e nomi di aziende.