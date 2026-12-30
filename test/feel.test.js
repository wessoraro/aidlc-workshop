'use strict';
const test = require('node:test');
const assert = require('node:assert');
const I18n = require('../src/i18n.js');
const Menu = require('../src/menu.js');
const Game = require('../src/game.js');
const Fx = require('../src/fx.js');
const main = require('../src/main.js');

// Runs fn with the given language and puts English back afterwards.
function inLang(code, fn) {
  I18n.setLang(code);
  try { return fn(); } finally { I18n.setLang('en'); }
}

function textCtx() {
  const calls = [];
  return {
    calls,
    fillRect() {}, save() {}, restore() {},
    fillText(t, x, y) { calls.push({ text: String(t), x, y }); }
  };
}

test('LG1 the language is Italian for Italian browsers and English for the rest', () => {
  assert.strictEqual(I18n.detect('it'), 'it');
  assert.strictEqual(I18n.detect('it-IT'), 'it');
  assert.strictEqual(I18n.detect('IT'), 'it');
  assert.strictEqual(I18n.detect('en-US'), 'en');
  assert.strictEqual(I18n.detect('de'), 'en');
  assert.strictEqual(I18n.detect(undefined), 'en');
  assert.strictEqual(I18n.detect('ita'), 'en', 'only the language code it counts');
  assert.strictEqual(I18n.lang(), 'en', 'English is the default');
});

test('LG2 texts get their numbers, an unknown key gives the key, an unknown language falls back to English', () => {
  assert.strictEqual(I18n.t('score', { n: 12 }), 'Score: 12');
  assert.strictEqual(inLang('it', () => I18n.t('score', { n: 12 })), 'Punti: 12');
  assert.strictEqual(I18n.t('nope'), 'nope');
  assert.strictEqual(I18n.setLang('xx'), 'en');
  assert.strictEqual(I18n.t('restart'), 'Restart');
});

test('LG3 every text exists in both languages, with the same places to fill', () => {
  const en = I18n.STRINGS.en, it = I18n.STRINGS.it;
  assert.deepStrictEqual(Object.keys(it).sort(), Object.keys(en).sort());
  Object.keys(en).forEach((k) => {
    const places = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.strictEqual(places(it[k]), places(en[k]), k);
  });
});

test('LG4 the menus speak the chosen language', () => {
  const sound = (lang) => inLang(lang, () => Menu.gameItems(false, true).map((i) => i.label));
  assert.deepStrictEqual(sound('en'), ['Resume', 'Restart', 'Back to the menu', 'Sound: on']);
  assert.deepStrictEqual(sound('it'), ['Riprendi', 'Ricomincia', 'Torna al menu', 'Suono: sì']);
  const ctx = textCtx();
  inLang('it', () => Menu.drawStartMenu(ctx, null, Game.CONFIG, undefined));
  assert.ok(ctx.calls.some((c) => c.text === 'Scegli una versione'));
});

test('LG5 the ids of the entries do not change with the language', () => {
  const ids = (lang) => inLang(lang, () => Menu.gameItems(true, false, true).map((i) => i.id));
  assert.deepStrictEqual(ids('en'), ids('it'));
});

test('SHARE1 the game over menu has a Share entry only where sharing works, and only after the round', () => {
  assert.ok(!Menu.gameItems(true, true, false).some((i) => i.id === 'share'));
  assert.ok(Menu.gameItems(true, true, true).some((i) => i.id === 'share'));
  assert.ok(!Menu.gameItems(false, true, true).some((i) => i.id === 'share'), 'not in the pause menu');
  const ctl = Menu.createController({ Game, canShare: true, random: () => 0.5 });
  const k = ctl.items().find((i) => i.id === 'kiro');
  ctl.click(k.x + 5, k.y + 5);
  ctl.game.state = 'over';
  const share = ctl.items().find((i) => i.id === 'share');
  assert.ok(share);
  assert.strictEqual(main.pointerPress(ctl, share.x + 5, share.y + 5, 0), 'share');
  assert.strictEqual(ctl.game.state, 'over', 'sharing does not touch the round');
});

test('SHARE2 the entries do not overlap and stay on the screen', () => {
  const items = Menu.gameItems(true, true, true);
  for (let i = 1; i < items.length; i++) assert.ok(items[i].y >= items[i - 1].y + items[i - 1].h);
  const last = items[items.length - 1];
  assert.ok(last.y + last.h <= Game.CONFIG.HEIGHT);
});

test('MU1 the tune gets faster with the score, up to a limit', () => {
  assert.strictEqual(main.tempoFor(0), 132);
  assert.strictEqual(main.tempoFor(undefined), 132);
  assert.ok(main.tempoFor(10) > main.tempoFor(5));
  assert.strictEqual(main.tempoFor(40), 172);
  assert.strictEqual(main.tempoFor(400), 172);
});

test('MU2 each new sound has notes, and the power-up sound is among them', () => {
  assert.ok(main.SFX.power && main.SFX.power.notes.length > 0);
  Object.keys(main.SFX).forEach((k) => {
    const s = main.SFX[k];
    assert.ok(s.type && s.vol > 0 && s.notes.every((n) => n[0] > 0 && n[1] > 0), k);
  });
});

test('VB1 the phone buzzes briefly for good things and longer for a crash; unknown events do not buzz', () => {
  assert.deepStrictEqual(main.buzzFor('star'), [10]);
  assert.ok(main.buzzFor('over').reduce((a, b) => a + b, 0) > main.buzzFor('star').reduce((a, b) => a + b, 0));
  assert.strictEqual(main.buzzFor('nothing'), null);
  Object.keys({ star: 1, shield: 1, power: 1, lostLife: 1, shieldBreak: 1, over: 1, record: 1 }).forEach((k) => {
    assert.ok(main.buzzFor(k).every((n) => n > 0 && n < 500), k);
  });
});

test('PAD1 the face buttons flap, Start and Back pause, and only a new press counts', () => {
  assert.deepStrictEqual(main.padPresses([], []), []);
  assert.deepStrictEqual(main.padPresses([], [true]), ['Space']);
  assert.deepStrictEqual(main.padPresses([true], [true]), [], 'a held button does not repeat');
  assert.deepStrictEqual(main.padPresses([true], [false]), []);
  const press = (i) => { const a = []; a[i] = true; return a; };
  assert.deepStrictEqual(main.padPresses([], press(1)), ['Space']);
  assert.deepStrictEqual(main.padPresses([], press(2)), ['Space']);
  assert.deepStrictEqual(main.padPresses([], press(3)), ['Space']);
  assert.deepStrictEqual(main.padPresses([], press(9)), ['Escape']);
  assert.deepStrictEqual(main.padPresses([], press(8)), ['Escape']);
  assert.deepStrictEqual(main.padPresses(undefined, press(0)), ['Space']);
  assert.deepStrictEqual(main.padPresses([], press(5)), [], 'other buttons do nothing');
});

test('RM1 with reduced motion a crash gives sparks but no shake and no flash, and no confetti', () => {
  const normal = Fx.createFx(() => 0.5);
  normal.crash({ x: 0, y: 0, w: 10, h: 10 }, true);
  assert.ok(normal.shakeLeft > 0 && normal.flashLeft > 0);
  const calm = Fx.createFx(() => 0.5);
  calm.reduced = true;
  calm.crash({ x: 0, y: 0, w: 10, h: 10 }, true);
  assert.ok(calm.particles.length > 0);
  assert.strictEqual(calm.shakeLeft, 0);
  assert.strictEqual(calm.flashLeft, 0);
  calm.shieldBreak({ x: 0, y: 0, w: 10, h: 10 });
  assert.strictEqual(calm.shakeLeft, 0);
  const before = calm.particles.length;
  calm.confetti();
  assert.strictEqual(calm.particles.length, before);
  normal.confetti();
  assert.ok(normal.particles.length > 70);
});

test('AN1 the title of the start menu floats when the menu is animated, and stays still otherwise', () => {
  const y = (now) => {
    const ctx = textCtx();
    Menu.drawStartMenu(ctx, null, Game.CONFIG, now === undefined ? undefined : { now });
    return ctx.calls.find((c) => c.text === 'Flappy Kiro').y;
  };
  assert.strictEqual(y(undefined), y(undefined));
  assert.notStrictEqual(y(0), y(785));
  assert.ok(Math.abs(y(785) - y(undefined)) <= 4.01);
});

test('PL3 the start menu shows the rounds played, in the chosen language, and nothing when there are none', () => {
  const ctx = textCtx();
  Menu.drawStartMenu(ctx, null, Game.CONFIG, { stats: I18n.t('games', { n: 7 }) });
  assert.ok(ctx.calls.some((c) => c.text === 'Rounds played: 7'));
  const it = textCtx();
  inLang('it', () => Menu.drawStartMenu(it, null, Game.CONFIG, { stats: I18n.t('games', { n: 7 }) }));
  assert.ok(it.calls.some((c) => c.text === 'Partite giocate: 7'));
  const none = textCtx();
  Menu.drawStartMenu(none, null, Game.CONFIG, { stats: null });
  assert.ok(!none.calls.some((c) => /played|giocate/.test(c.text)));
});