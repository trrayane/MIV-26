import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openMode } from './documents.js';

const BLOB = 'https://abc.public.blob.vercel-storage.com/s1';

test('hosted documents open in the page', () => {
  assert.deepEqual(openMode(`${BLOB}/a%20b.pdf`), { type: 'pdf', src: `${BLOB}/a%20b.pdf`, download: `${BLOB}/a%20b.pdf?download=1` });
  assert.equal(openMode('/files/s1/a.pdf').type, 'pdf');
  assert.equal(openMode(`${BLOB}/a.ppsx`).src, `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(`${BLOB}/a.ppsx`)}`);
  assert.deepEqual(openMode(`${BLOB}/a.zip`), { type: 'download', src: `${BLOB}/a.zip?download=1` });
});

test('Drive files and folders use their embeddable address', () => {
  assert.equal(openMode('https://drive.google.com/file/d/1x-_9/view?usp=sharing').src, 'https://drive.google.com/file/d/1x-_9/preview');
  assert.equal(openMode('https://drive.google.com/drive/folders/1Odo?usp=sharing').src, 'https://drive.google.com/embeddedfolderview?id=1Odo#list');
});

test('other websites are left alone', () => {
  for (const url of [null, '', 'nope', 'https://visualgo.net/en', 'https://evil.com/public.blob.vercel-storage.com/a.pdf', 'https://drive.google.com/x']) {
    assert.equal(openMode(url), null);
  }
});
