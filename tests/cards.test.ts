import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardName, isRed, microsoftDeal, mulberry32, shortName, shuffle, standardDeck } from '../src/engine/cards.ts';
import { names } from './helpers.ts';

test('a deck has 52 different cards, ace to king in four suits', () => {
  const deck = standardDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((card) => card.id)).size, 52);
  assert.ok(deck.every((card) => !card.up));
});

test('hearts and diamonds are red, clubs and spades black', () => {
  assert.equal(isRed('hearts'), true);
  assert.equal(isRed('diamonds'), true);
  assert.equal(isRed('clubs'), false);
  assert.equal(isRed('spades'), false);
});

test('cards have readable names', () => {
  assert.equal(cardName({ rank: 12, suit: 'hearts' }), 'Queen of hearts');
  assert.equal(shortName({ rank: 10, suit: 'clubs' }), '10♣');
  assert.equal(shortName({ rank: 1, suit: 'spades' }), 'A♠');
});

test('the same seed always shuffles the same way, and a shuffle keeps every card', () => {
  const a = shuffle(standardDeck(), mulberry32(42)).map((card) => card.id);
  const b = shuffle(standardDeck(), mulberry32(42)).map((card) => card.id);
  const other = shuffle(standardDeck(), mulberry32(43)).map((card) => card.id);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, other);
  assert.deepEqual([...a].sort(), standardDeck().map((card) => card.id).sort());
});

test('FreeCell deal numbers match the Microsoft deals (deal 1)', () => {
  const rows = [];
  const dealt = microsoftDeal(1);
  for (let i = 0; i < 52; i += 8) rows.push(names(dealt.slice(i, i + 8)));
  assert.deepEqual(rows, [
    'JD 2D 9H JC 5D 7H 7C 5H',
    'KD KC 9S 5S AD QC KH 3H',
    '2S KS 9D QD JS AS AH 3C',
    '4C 5C TS QH 4H AC 4D 7S',
    '3S TD 4S TH 8H 2C JH 7D',
    '6D 8S 8D QS 6C 3D 8C TC',
    '6S 9C 2H 6H',
  ]);
});

test('FreeCell deal numbers match the Microsoft deals (deal 617)', () => {
  assert.equal(names(microsoftDeal(617).slice(0, 8)), '7D AD 5C 3S 5S 8C 2D AH');
  assert.equal(names(microsoftDeal(617).slice(48)), 'JD KS KC 4H');
});
