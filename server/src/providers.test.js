import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAi, complete, readFiles } from './providers.js';

const key = 'k'.repeat(32);
let sent;
const reply = (body, status = 200) => {
  globalThis.fetch = async (url, options) => {
    sent = { url, headers: options.headers, body: JSON.parse(options.body) };
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
};

test('Claude and OpenAI-style services get their own request format', async () => {
  reply({ content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'hi' }] });
  assert.equal(await complete({ provider: 'anthropic', key }, 'q', 'IMG'), 'hi');
  assert.equal(sent.headers['x-api-key'], key);
  assert.equal(sent.body.messages[0].content[0].source.data, 'IMG');

  reply({ choices: [{ message: { content: '<think>x</think>hi' } }] });
  assert.equal(await complete({ provider: 'groq', key }, 'q'), 'hi');
  assert.equal(sent.headers.Authorization, `Bearer ${key}`);
  assert.equal(sent.body.messages[0].content, 'q');
});

test('refusals are classified and never carry the key', async () => {
  for (const [status, body, code] of [
    [401, `bad ${key}`, 'bad_key'],
    [429, 'slow down', 'quota'],
    [402, 'pay', 'quota'],
    [400, 'Your credit balance is too low', 'quota'],
    [500, `oops ${key}`, 'upstream_error'],
  ]) {
    reply(body, status);
    await assert.rejects(complete({ provider: 'openai', key }, 'q'), (e) => e.code === code && !e.message.includes(key));
  }
});

test('unknown services and malformed keys are rejected before any request', () => {
  assert.throws(() => checkAi({ provider: 'openai' }), { code: 'missing_key' });
  assert.throws(() => checkAi({ provider: 'constructor', key }), { code: 'bad_key' });
  assert.throws(() => checkAi({ provider: 'openai', key: 'short' }), { code: 'bad_key' });
  checkAi({ provider: 'gemini', key });
});

test('files share the text budget and empty ones are not counted', async () => {
  const file = (name, text) => ({ url: `https://x/${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const { text, usedCount } = await readFiles([file('a', 'short'), file('scan', ''), file('b', 'z'.repeat(50_000))], 'groq');
  assert.equal(usedCount, 2);
  assert.ok(text.includes('short') && text.length < 16_100);
});
