import { extractText } from 'unpdf';

/** The AI services other than Gemini: each user picks one by bringing its key. */
const openAiStyle = (url, model, extra) => ({ url, model, extra });

const SERVICES = {
  openai: openAiStyle('https://api.openai.com/v1/chat/completions', 'gpt-6-luna', { reasoning_effort: 'low' }),
  // max_tokens: without it OpenRouter reserves credit for the model's longest possible answer
  openrouter: openAiStyle('https://openrouter.ai/api/v1/chat/completions', '~google/gemini-flash-latest', { max_tokens: 16000 }),
  groq: openAiStyle('https://api.groq.com/openai/v1/chat/completions', 'qwen/qwen3.8-27b'),
  mistral: openAiStyle('https://api.mistral.ai/v1/chat/completions', 'mistral-medium-latest'),
  deepseek: openAiStyle('https://api.deepseek.com/chat/completions', 'deepseek-flash', { thinking: { type: 'disabled' } }),
  xai: openAiStyle('https://api.x.ai/v1/chat/completions', 'grok-4.7'),
  perplexity: openAiStyle('https://api.perplexity.ai/chat/completions', 'sonar'),
  anthropic: { url: 'https://api.anthropic.com/v1/messages', model: 'claude-haiku-5-5' },
};

// shortcut: Groq's free plan refuses long requests, so it reads less of the course; raise if students use paid plans
const DOC_CHARS = { groq: 16_000 };
const DEFAULT_DOC_CHARS = 200_000;

export const failure = (code, message = code) => Object.assign(new Error(message), { code });

/** Every user brings their own key, for the service their browser named. */
export function checkAi({ provider, key }) {
  if (!key) throw failure('missing_key');
  if ((provider !== 'gemini' && !Object.hasOwn(SERVICES, provider ?? '')) || !/^[\x21-\x7e]{20,300}$/.test(key)) throw failure('bad_key');
}

/** Turns a refused request into an error the user can act on. */
export async function refused(res, { provider, key }) {
  // Services sometimes echo the key in their errors, and this message gets logged.
  const text = (await res.text().catch(() => '')).replaceAll(key, '[key]');
  const { status } = res;
  const code =
    status === 429 || status === 402 || status === 413 || (status < 500 && /credit|quota/i.test(text))
      ? 'quota'
      : status === 401 || status === 403 || (status === 400 && /api.?key/i.test(text))
        ? 'bad_key'
        : 'upstream_error';
  return failure(code, `${provider} API error (${status}): ${text.slice(0, 300)}`);
}

/** Sends one prompt, with an optional base64 JPEG, and returns the answer's text. */
export async function complete({ provider, key }, prompt, image) {
  const { url, model, extra } = SERVICES[provider];
  const claude = provider === 'anthropic';
  const picture = claude
    ? { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }
    : { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` } };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(claude ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' } : { Authorization: `Bearer ${key}` }),
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: image ? [picture, { type: 'text', text: prompt }] : prompt }],
      ...(claude ? { max_tokens: 16000, output_config: { effort: 'low' } } : extra),
    }),
  });
  if (!res.ok) throw await refused(res, { provider, key });

  const data = await res.json();
  const content = claude ? data.content : data.choices?.[0]?.message?.content;
  // Reasoning models may answer in blocks, or put their thoughts in <think> tags.
  const text = Array.isArray(content) ? content.filter((b) => b.type === 'text').map((b) => b.text).join('') : content;
  return text?.replace(/<think>[\s\S]*?<\/think>/g, '').trim() || null;
}

const textCache = new Map(); // file url -> text

async function fileText({ url, mimeType, buffer }) {
  if (!textCache.has(url)) {
    let text = '';
    try {
      if (mimeType === 'application/pdf') ({ text } = await extractText(new Uint8Array(buffer), { mergePages: true }));
      else if (mimeType === 'text/plain') text = buffer.toString('utf8');
    } catch {
      /* unreadable file: skipped */
    }
    textCache.set(url, text.trim());
  }
  return textCache.get(url);
}

/** Course files as plain text, which every service can read. Scanned pages have none. */
export async function readFiles(files, provider) {
  const docs = [];
  for (const file of files) {
    const text = await fileText(file);
    if (text) docs.push({ name: file.url.split('/').pop().split('?')[0], text });
  }
  let left = DOC_CHARS[provider] ?? DEFAULT_DOC_CHARS;
  const parts = docs.map(({ name, text }, i) => {
    const part = text.slice(0, Math.floor(left / (docs.length - i))); // what a short file leaves goes to the next ones
    left -= part.length;
    return `--- ${name} ---\n${part}`;
  });
  return { text: parts.join('\n\n'), usedCount: docs.length };
}
