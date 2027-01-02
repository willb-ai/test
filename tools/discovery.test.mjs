// node --test tools/discovery.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { LEVELS } from '../game/js/levels/index.js';
import { arrival, chapterLabel, journey, playable, previewChapters, revealed } from '../game/js/ui/discovery.js';

// Mirror the game's import map for the book's global progress context.
registerHooks({ resolve(id, context, next) {
  return id === 'three'
    ? { url: new URL('../game/vendor/three.module.min.js', import.meta.url).href, shortCircuit: true }
    : next(id, context);
} });
const { G } = await import('../game/js/core/ctx.js');
const { ORDER } = await import('../game/js/data/folios.js');
const { bookContents } = await import('../game/js/ui/codex_book.js');

const available = p => LEVELS.map((_, i) => i).filter(i => playable(p, i));
test('a fresh title has one playable chapter and no previews', () => {
  for (const p of [undefined, {}, { unlocked: 0 }]) {
    assert.deepEqual(available(p), [0]);
    assert.equal(chapterLabel(p, 0), 'Chapter I');
    assert.equal(LEVELS.some((_, i) => revealed(p, i)), false);
  }
});

test('automatic next checkpoint stays anonymous until played, including after a restart', () => {
  const p = { results: { 0: {} }, unlocked: 1, last: { level: 1, stage: 0 } };
  assert.deepEqual(available(p), [0, 1]);
  assert.equal(chapterLabel(p, 0), 'I. ' + LEVELS[0].title);
  assert.equal(chapterLabel(p, 1), 'Chapter II');
  assert.deepEqual(journey(p), [0]);
  assert.deepEqual(journey(p, 1), [0, 1]);
  p.last.stage = 3;
  assert.equal(chapterLabel(p, 1), 'Chapter II');
  assert.equal(arrival(p, LEVELS[1]).title, LEVELS[1].place);
  assert.equal(arrival(p, LEVELS[0]), LEVELS[0]);
  assert.deepEqual(arrival(p, { title: 'A scene' }), { title: 'A scene' });
});

test('playable saves survive sparse results and turning off the explicit preview setting', () => {
  const p = { results: { 2: {}, 6: {} }, unlocked: 7, last: { level: 7, stage: 2 }, settings: { unlockAll: true } };
  assert.deepEqual(journey(p), LEVELS.map((_, i) => i));
  assert.equal(available(p).length, LEVELS.length);
  p.settings.unlockAll = false;
  assert.deepEqual(journey(p, 7), [2, 6, 7]);
  assert.deepEqual(journey(p, 2), [2, 6]);
  assert.equal(revealed(p, 5), false);
  assert.equal(playable(p, 7), true);
  assert.equal(playable(p, 8), false);
});

test('the book grows with discoveries and ignores stale links to hidden pages', () => {
  G.progress = { codex: new Set() };
  assert.deepEqual(bookContents().seq, ['title']);
  assert.deepEqual(bookContents(false, 'endnote').seq, ['title']);
  G.progress.codex.add('isla_del_gallo');
  G.progress.codex.add('two_suns');
  assert.deepEqual(bookContents().seq, ['title', 'two_suns', 'line']);
  assert.deepEqual(bookContents(true).seq, ORDER);
  G.progress.finished = true;
  assert.deepEqual(bookContents().seq, ORDER);
  assert.equal(bookContents().open('endnote'), true);
  G.progress = { codex: [] };
  assert.deepEqual(bookContents().seq, ['title']);
});

test('inspecting chapter art in a demo cannot change the saved campaign', () => {
  const p = { settings: { unlockAll: false } };
  previewChapters(p);
  assert.equal(available(p).length, LEVELS.length);
  assert.equal(p.settings.unlockAll, false);
  assert.deepEqual(available(JSON.parse(JSON.stringify(p))), [0]);
});
