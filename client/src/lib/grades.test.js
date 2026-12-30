import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseParts, result, semesterParts, toMark } from './grades.js';

const course = (code, coef, continu = 0.4, examen = 0.6) => ({ code, coef, continu, examen });

test('marks accept a comma and refuse what is not out of 20', () => {
  assert.equal(toMark('12,5'), 12.5);
  assert.equal(toMark(0), 0);
  for (const bad of ['', ' ', '21', '-1', 'abc', null, undefined]) assert.equal(toMark(bad), null);
});

test('a module gives its average, or the exam mark still needed', () => {
  assert.equal(result(courseParts(course('A', 3), { continu: '14', examen: '9' })).average, 11);
  assert.equal(result(courseParts(course('A', 3), { continu: '13' })).needed, 8);
  assert.equal(result(courseParts(course('A', 3), { continu: '7' })).needed, 12);
  assert.equal(result(courseParts(course('A', 3), { continu: '0' }), 14).needed, 23.34); // out of reach
  assert.equal(result(courseParts(course('PFE', 18, 0, 1), { examen: '15' })).average, 15);
});

test('a semester weighs its modules by coefficient', () => {
  const courses = [course('A', 3), course('B', 1)];
  const full = { A: { continu: '10', examen: '10' }, B: { continu: '18', examen: '18' } };
  assert.equal(result(semesterParts(courses, full)).average, 12);
  // 3 x 14 = 42 points, already more than the 40 needed for 10 over 4 coefficients
  const part = { A: { continu: '14', examen: '14' } };
  assert.ok(result(semesterParts(courses, part)).needed <= 0);
  assert.deepEqual(result(semesterParts(courses, {})), { needed: 10, started: false });
});
