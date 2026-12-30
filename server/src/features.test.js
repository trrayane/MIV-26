import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseQuiz } from './assistant.js';
import { readEvents, toCalendar } from './calendar.js';

process.env.DATABASE_URL ??= 'postgresql://u:p@localhost/db'; // never reached: only text functions are tested
const { excerpt, fold, joinAccents } = await import('./search.js');

test('search ignores case, accents, dashes and old LaTeX accents', () => {
  for (const text of ['Union-Find', 'UNION – FIND', 'union\nfind']) assert.equal(fold(text).text, 'union find');
  for (const text of ['complexité', 'complexite´', 'COMPLEXITE´', 'complexite\u0301']) assert.equal(fold(text).text, 'complexite');
  assert.equal(fold('Comple´ xite´').text, 'complexite');
  assert.equal(fold('ﬁltre 100% _a').text, 'filtre 100 a');
  assert.equal(fold('  !! ').text, '');
});

test('old LaTeX accents are readable again', () => {
  assert.equal(joinAccents('Complexit´e, probl`eme, na¨ıf, fran¸cais, l´ x'), 'Complexité, problème, naïf, français, l´ x');
});

test('the excerpt cuts the original text around the match', () => {
  assert.deepEqual(excerpt('La structure Union-Find, vue en TD.', 'union find'), ['La structure ', 'Union-Find', ', vue en TD.']);
  const long = `${'mot '.repeat(200)}Théorème maître ${'fin '.repeat(200)}`;
  const [before, match, after] = excerpt(long, 'theoreme maitre');
  assert.equal(match, 'Théorème maître');
  assert.ok(before.length < 80 && after.length < 120, `${before.length} ${after.length}`);
  assert.equal(excerpt('input np-complet', 'np complet')[1], 'np-complet');
  assert.equal(excerpt('le tri par arbre', 'tri arbre')[1], 'arbre');
});

test('calendar entries are checked, escaped and wrapped', () => {
  assert.equal(readEvents(undefined), null);
  assert.equal(readEvents('2027-13-45 x'), null);
  assert.equal(readEvents('2027-01-18\nX'), null);
  const text = toCalendar(readEvents(['2027-01-31 Examen; ALGC, é'.padEnd(120, 'é')]));
  assert.match(text, /DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\nSUMMARY:Examen\\; ALGC\\, é/);
  assert.match(text, /TRIGGER:-PT6H/);
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test('a quiz keeps only complete questions, and marks the right choice', () => {
  const good = { question: 'Q', choices: ['a', 'b', 'c', 'd'], answer: 2, explanation: 'E' };
  const bad = [{ ...good, answer: 9 }, { ...good, choices: 'abcd' }, { ...good, choices: ['a'], answer: 0 }, null];
  const answer = `Voici :\n\`\`\`json\n${JSON.stringify({ questions: [good, ...bad], cards: [{ front: 'F', back: 'B' }, { front: 'F' }] })}\n\`\`\``;
  const { questions, cards } = parseQuiz(answer);
  assert.equal(questions.length, 1);
  assert.deepEqual(questions[0].choices.filter((c) => c.right).map((c) => c.text), ['c']);
  assert.equal(questions[0].choices.length, 4);
  assert.deepEqual(cards, [{ front: 'F', back: 'B' }]);
  for (const text of ['désolé', '{"questions":[]}', '{"questions":{"a":1}}']) assert.throws(() => parseQuiz(text), { code: 'empty_response' });
});
