'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Records = require('../src/records.js');

function fakeStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); }
  };
}

test('medals: bronze from 10, silver from 25, gold from 50, none below 10', () => {
  assert.strictEqual(Records.medalFor(0), null);
  assert.strictEqual(Records.medalFor(9), null);
  assert.strictEqual(Records.medalFor(10), 'bronze');
  assert.strictEqual(Records.medalFor(24), 'bronze');
  assert.strictEqual(Records.medalFor(25), 'silver');
  assert.strictEqual(Records.medalFor(49), 'silver');
  assert.strictEqual(Records.medalFor(50), 'gold');
  assert.strictEqual(Records.medalFor(500), 'gold');
});

test('a higher score is a new record and is kept; a lower or equal one is not', () => {
  const store = fakeStorage();
  const rec = Records.createRecords(store);
  assert.deepStrictEqual(rec.submit('kiro', 12), { best: 12, isNew: true, medal: 'bronze' });
  assert.deepStrictEqual(rec.submit('kiro', 7), { best: 12, isNew: false, medal: null });
  assert.deepStrictEqual(rec.submit('kiro', 12), { best: 12, isNew: false, medal: 'bronze' });
  assert.deepStrictEqual(rec.submit('kiro', 30), { best: 30, isNew: true, medal: 'silver' });
  assert.strictEqual(rec.load('kiro'), 30);
});

test('a score of 0 is never a record, and each version keeps its own best', () => {
  const rec = Records.createRecords(fakeStorage());
  assert.strictEqual(rec.submit('kiro', 0).isNew, false);
  rec.submit('kiro', 20);
  assert.strictEqual(rec.load('acciaieria'), 0);
  assert.strictEqual(rec.submit('acciaieria', 5).isNew, true);
  assert.strictEqual(rec.load('kiro'), 20);
});

test('the best score survives a new page: it is read from the storage', () => {
  const store = fakeStorage();
  Records.createRecords(store).submit('kiro', 41);
  const again = Records.createRecords(store);
  assert.strictEqual(again.load('kiro'), 41);
  assert.strictEqual(again.submit('kiro', 40).isNew, false);
});

test('a missing, broken or garbled storage never throws', () => {
  const none = Records.createRecords(null);
  assert.strictEqual(none.submit('kiro', 8).isNew, true);
  assert.strictEqual(none.load('kiro'), 8, 'kept for this page');
  const broken = Records.createRecords({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
  assert.doesNotThrow(() => broken.submit('kiro', 3));
  assert.strictEqual(broken.load('kiro'), 3);
  const garbled = Records.createRecords(fakeStorage({ [Records.KEY + 'kiro']: 'abc' }));
  assert.strictEqual(garbled.load('kiro'), 0);
  assert.strictEqual(garbled.submit('kiro', 2).isNew, true);
});

test('PL1 rounds played are counted per version, in all together, and kept for the next visit', () => {
  const store = fakeStorage();
  const rec = Records.createRecords(store);
  assert.strictEqual(rec.plays(), 0);
  assert.strictEqual(rec.addPlay('kiro'), 1);
  assert.strictEqual(rec.addPlay('kiro'), 2);
  assert.strictEqual(rec.addPlay('acciaieria3d'), 1);
  assert.strictEqual(rec.plays('kiro'), 2);
  assert.strictEqual(rec.plays('acciaieria'), 0);
  assert.strictEqual(rec.plays(), 3);
  const again = Records.createRecords(store);
  assert.strictEqual(again.plays(), 3);
  assert.strictEqual(again.addPlay('kiro'), 3);
});

test('PL2 a missing or broken storage still counts for this page', () => {
  const none = Records.createRecords(null);
  none.addPlay('kiro');
  none.addPlay('kiro');
  assert.strictEqual(none.plays(), 2);
  const broken = Records.createRecords({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } });
  assert.doesNotThrow(() => broken.addPlay('acciaieria'));
  assert.strictEqual(broken.plays('acciaieria'), 1);
  const garbled = Records.createRecords(fakeStorage({ [Records.PLAYS + 'kiro']: 'many' }));
  assert.strictEqual(garbled.plays('kiro'), 0);
});