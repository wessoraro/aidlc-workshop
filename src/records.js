/* Best score and medals. No browser objects are used here except the storage you give it,
   so it runs in Node for tests. A storage that is missing or refuses to work is never an error:
   the best score then lives only until the page is closed. */
(function (root) {
  'use strict';

  var KEY = 'flappy-kiro.best.';
  var PLAYS = 'flappy-kiro.plays.';

  // Best medal first. A score earns the first medal whose minimum it reaches.
  var MEDALS = [
    { name: 'gold', min: 50 },
    { name: 'silver', min: 25 },
    { name: 'bronze', min: 10 }
  ];

  function medalFor(score) {
    for (var i = 0; i < MEDALS.length; i++) if (score >= MEDALS[i].min) return MEDALS[i].name;
    return null;
  }

  // storage: anything with getItem(key) and setItem(key, value), such as window.localStorage (may be null).
  function createRecords(storage) {
    var memory = {};
    var playMemory = {};

    function load(version) {
      var raw = null;
      try { raw = storage ? storage.getItem(KEY + version) : null; } catch (e) { raw = null; }
      var n = parseInt(raw, 10);
      if (!(n >= 0)) n = memory[version] || 0;
      return Math.max(n, memory[version] || 0);
    }

    // Call once when a round ends. Returns { best, isNew, medal }: isNew is true only when the score
    // beats an earlier best (a first score of 0 is no record).
    function submit(version, score) {
      score = Math.max(0, Math.floor(score) || 0);
      var before = load(version);
      var isNew = score > before;
      var best = isNew ? score : before;
      if (isNew) {
        memory[version] = best;
        try { if (storage) storage.setItem(KEY + version, String(best)); } catch (e) { /* ignore */ }
      }
      return { best: best, isNew: isNew, medal: medalFor(score) };
    }

    // How many rounds were played in a version (or in all of them when none is named).
    function plays(version) {
      function one(v) {
        var raw = null;
        try { raw = storage ? storage.getItem(PLAYS + v) : null; } catch (e) { raw = null; }
        var n = parseInt(raw, 10);
        return Math.max(n >= 0 ? n : 0, playMemory[v] || 0);
      }
      if (version) return one(version);
      return Object.keys(playMemory).concat(['kiro', 'acciaieria', 'acciaieria3d']).filter(function (v, i, a) { return a.indexOf(v) === i; })
        .reduce(function (sum, v) { return sum + one(v); }, 0);
    }

    // Call once when a round ends; returns the new count for that version.
    function addPlay(version) {
      var n = plays(version) + 1;
      playMemory[version] = n;
      try { if (storage) storage.setItem(PLAYS + version, String(n)); } catch (e) { /* ignore */ }
      return n;
    }

    return { load: load, submit: submit, plays: plays, addPlay: addPlay };
  }

  var api = { KEY: KEY, PLAYS: PLAYS, MEDALS: MEDALS, medalFor: medalFor, createRecords: createRecords };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlappyRecords = api;
})(typeof window !== 'undefined' ? window : this);
