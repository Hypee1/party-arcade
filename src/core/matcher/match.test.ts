import { describe, expect, it } from 'vitest';
import { editDistance } from './distance';
import { createMatcher } from './match';
import { normalize } from './normalize';

const e = (name: string, ...aliases: string[]) => ({ id: name, name, aliases });
const lexicon = [
  e('Iran'), e('Iraq'), e('Niger'), e('Nigeria'), e('Austria'), e('Australia'), e('Mali'), e('Malta'),
  e('Stati Uniti', 'USA', 'America', "Stati Uniti d'America"), e('Paesi Bassi', 'Olanda'),
  e('Slovacchia'), e('Slovenia'), e('Kazakistan'), e('Mauritania'), e('Mauritius'),
  e('Final Fantasy VII', 'FF7'), e('Final Fantasy VIII', 'FF8'), e('The Legend of Zelda', 'Zelda'),
  e('Pokémon Rosso'), e('Città del Messico'), e("L'Aquila"),
];
const matcher = createMatcher(lexicon);
const all = new Set(lexicon.map((x) => x.id));
const only = (...ids: string[]) => new Set(ids);

describe('normalize', () => {
  it.each([
    ["L'Aquila", 'aquila'], ['  Città   del Messico ', 'citta del messico'], ['Final Fantasy VII', 'final fantasy 7'],
    ['The Last of Us', 'last of us'], ['La', 'la'], ['!!!', ''],
  ])('%s', (a, b) => expect(normalize(a)).toBe(b));
});

it('lo scambio di due lettere vale un errore', () => {
  expect(editDistance('itlaia', 'italia')).toBe(1);
  expect(editDistance('', 'abc')).toBe(3);
});

describe('risposte accettate', () => {
  it.each([
    ['iraq', 'Iraq', 'exact'], ['olanda', 'Paesi Bassi', 'exact'], ['gli stati uniti', 'Stati Uniti', 'exact'],
    ['legend of zelda', 'The Legend of Zelda', 'exact'], ['final fantasy viii', 'Final Fantasy VIII', 'exact'],
    ['Kazakhstan', 'Kazakistan', 'fuzzy'], ['kazzakistan', 'Kazakistan', 'fuzzy'], ['slovnia', 'Slovenia', 'fuzzy'],
    ['final fantasi 7', 'Final Fantasy VII', 'fuzzy'], ['pokemon roso', 'Pokémon Rosso', 'fuzzy'],
    ['citta del mesico', 'Città del Messico', 'fuzzy'], ['laquila', "L'Aquila", 'fuzzy'], ['mauritnia', 'Mauritania', 'fuzzy'],
  ])('%s', (input, id, status) => expect(matcher.match(input, all)).toEqual({ status, id }));
});

describe('risposte rifiutate', () => {
  it.each(['banana', 'mal', 'irak', 'final fantasy 9', 'final fantasy VI', '', '???'])('%s', (input) =>
    expect(matcher.match(input, all)).toEqual({ status: 'none' }));

  it.each([
    ['Iraq', only('Iran')], ['Nigeria', only('Niger')], ['Australia', only('Austria')],
    ['Final Fantasy VIII', only('Final Fantasy VII')],
  ])('%s esiste ma non vale', (input, valid) =>
    expect(matcher.match(input, valid)).toEqual({ status: 'known-invalid', id: input }));

  it('a metà tra due voci chiede precisione, anche se solo una sarebbe giusta', () => {
    expect(matcher.match('nigera', only('Niger')).status).toBe('ambiguous');
    expect(matcher.match('austrlia', all).status).toBe('ambiguous');
  });
});

it('omonimi: vince quello valido per la domanda', () => {
  const m = createMatcher([{ id: 'film', name: 'Batman', aliases: [] }, { id: 'gioco', name: 'Batman', aliases: [] }]);
  expect(m.match('batman', only('gioco'))).toEqual({ status: 'exact', id: 'gioco' });
});
