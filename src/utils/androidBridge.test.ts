import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAutostartEnabled,
  resolveAndroidBackAction,
  resolveBodyState,
} from './androidBridge';

test('resolveBodyState maps title, playing, paused, and gameover states', () => {
  assert.equal(
    resolveBodyState({ activeModal: 'menu', hasEnteredBattle: false, isGameOver: false }),
    'title',
  );
  assert.equal(
    resolveBodyState({ activeModal: 'none', hasEnteredBattle: true, isGameOver: false }),
    'playing',
  );
  assert.equal(
    resolveBodyState({ activeModal: 'menu', hasEnteredBattle: true, isGameOver: false }),
    'paused',
  );
  assert.equal(
    resolveBodyState({ activeModal: 'skills', hasEnteredBattle: true, isGameOver: false }),
    'paused',
  );
  assert.equal(
    resolveBodyState({ activeModal: 'none', hasEnteredBattle: true, isGameOver: true }),
    'gameover',
  );
});

test('resolveAndroidBackAction handles modals, gameplay pause, resume, and title minimize', () => {
  assert.equal(
    resolveAndroidBackAction({ activeModal: 'skills', hasEnteredBattle: true, isGameOver: false }),
    'close_modal',
  );
  assert.equal(
    resolveAndroidBackAction({ activeModal: 'armory', hasEnteredBattle: true, isGameOver: false }),
    'close_modal',
  );
  assert.equal(
    resolveAndroidBackAction({ activeModal: 'none', hasEnteredBattle: true, isGameOver: false }),
    'pause',
  );
  assert.equal(
    resolveAndroidBackAction({ activeModal: 'menu', hasEnteredBattle: true, isGameOver: false }),
    'resume',
  );
  assert.equal(
    resolveAndroidBackAction({ activeModal: 'menu', hasEnteredBattle: false, isGameOver: false }),
    'minimize',
  );
});

test('isAutostartEnabled detects autostart=1 query param', () => {
  assert.equal(isAutostartEnabled('?autostart=1'), true);
  assert.equal(isAutostartEnabled('?foo=bar&autostart=1'), true);
  assert.equal(isAutostartEnabled('?autostart=0'), false);
  assert.equal(isAutostartEnabled(''), false);
});
