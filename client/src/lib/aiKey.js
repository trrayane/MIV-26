import { useSyncExternalStore } from 'react';

/** The AI services a key can belong to. `test` recognises the shape of its keys. */
export const AI_SERVICES = [
  { id: 'anthropic', name: 'Claude (Anthropic)', test: /^sk-ant-/ },
  { id: 'openrouter', name: 'OpenRouter', test: /^sk-or-/ },
  { id: 'openai', name: 'ChatGPT (OpenAI)', test: /^sk-(proj|svcacct)-|T3BlbkFJ/ },
  { id: 'gemini', name: 'Gemini (Google)', test: /^(AIza|AQ\.)/ },
  { id: 'groq', name: 'Groq', test: /^gsk_/ },
  { id: 'xai', name: 'Grok (xAI)', test: /^xai-/ },
  { id: 'perplexity', name: 'Perplexity', test: /^pplx-/ },
  { id: 'deepseek', name: 'DeepSeek', test: /^sk-[a-f0-9]{32}$/ },
  { id: 'mistral', name: 'Mistral', test: /^[A-Za-z0-9]{32}$/ },
];

/** Read locally: trying the key on each service would hand it to the wrong companies. */
export const detectService = (key) => AI_SERVICES.find((s) => s.test.test(key))?.id ?? '';

/** Each user's own key, as "service key". It stays on this device; the server only relays it with AI requests. */
const STORAGE = 'miv.ai.key';
const EVENT = 'miv-ai-key-change';

const read = () => localStorage.getItem(STORAGE) || '';
const parse = (raw) => {
  const [provider, key] = raw.split(' ');
  return key ? { provider, key } : null;
};

export const getAiKey = () => parse(read());

export function setAiKey(value) {
  if (value) localStorage.setItem(STORAGE, `${value.provider} ${value.key}`);
  else localStorage.removeItem(STORAGE);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (onChange) => {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange); // changed in another tab
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
};

export const useAiKey = () => parse(useSyncExternalStore(subscribe, read));
