// @ts-expect-error Bun supplies this module when focused tests are run.
import { expect, test } from 'bun:test';
import { findMentions } from './mentions';

const people = [
  { id: 'ann', name: 'Ann' },
  { id: 'anna', name: 'Anna' },
  { id: 'smith', name: 'Anna Smith' },
];

test('only the person written is mentioned', () => {
  expect(findMentions('hi @Anna Smith, see this', people)).toEqual(['smith']);
  expect(findMentions('hi @Anna.', people)).toEqual(['anna']);
  expect(findMentions('@ann and @Anna Smith', people)).toEqual(['ann', 'smith']);
  expect(findMentions('@Annabel', people)).toEqual([]);
  expect(findMentions('Ann said hi', people)).toEqual([]);
});
