/* Texts of the game in Italian and English. The language comes from the browser (Italian when it is Italian,
   English otherwise); in Node, for the tests, it is English unless a test sets another. */
(function (root) {
  'use strict';

  var STRINGS = {
    en: {
      choose: 'Choose a version',
      resume: 'Resume',
      restart: 'Restart',
      back: 'Back to the menu',
      soundOn: 'Sound: on',
      soundOff: 'Sound: off',
      share: 'Share score',
      paused: 'Paused',
      tapStart: 'Tap or press space to start',
      tapAgain: 'Tap or press space to play again',
      gameOver: 'game over',
      score: 'Score: {n}',
      best: 'Best: {n}',
      newRecord: 'NEW RECORD!',
      slow: 'SLOW',
      shieldPopup: 'SHIELD',
      shareText: 'I scored {n} in {mode}! Can you beat me?',
      copied: 'Copied!',
      games: 'Rounds played: {n}',
      kiro: 'Kiro',
      acciaieria: 'Acciaieria',
      acciaieria3d: 'Acciaieria 3D'
    },
    it: {
      choose: 'Scegli una versione',
      resume: 'Riprendi',
      restart: 'Ricomincia',
      back: 'Torna al menu',
      soundOn: 'Suono: sì',
      soundOff: 'Suono: no',
      share: 'Condividi punteggio',
      paused: 'In pausa',
      tapStart: 'Tocca o premi spazio per iniziare',
      tapAgain: 'Tocca o premi spazio per rigiocare',
      gameOver: 'game over',
      score: 'Punti: {n}',
      best: 'Record: {n}',
      newRecord: 'NUOVO RECORD!',
      slow: 'LENTO',
      shieldPopup: 'SCUDO',
      shareText: 'Ho fatto {n} punti in {mode}! Riesci a battermi?',
      copied: 'Copiato!',
      games: 'Partite giocate: {n}',
      kiro: 'Kiro',
      acciaieria: 'Acciaieria',
      acciaieria3d: 'Acciaieria 3D'
    }
  };

  var lang = 'en';

  // 'it', 'it-IT' and the like give Italian; anything else, or nothing, gives English.
  function detect(code) {
    return typeof code === 'string' && /^it\b/i.test(code) ? 'it' : 'en';
  }

  function setLang(code) {
    lang = STRINGS[code] ? code : 'en';
    return lang;
  }

  // The text for a key in the current language; {name} places are filled from vars. An unknown key gives the key itself.
  function t(key, vars) {
    var s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? String(vars[k]) : m; });
    return s;
  }

  var api = { STRINGS: STRINGS, detect: detect, setLang: setLang, lang: function () { return lang; }, t: t };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyI18n = api;
})(typeof window !== 'undefined' ? window : this);
