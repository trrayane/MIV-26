/** Whiteboard storage: IndexedDB for this device, encrypted payloads for shared drawings. */
import { api } from './api.js';

/* --------------------------------------------------------------- IndexedDB */

let dbPromise;
function store(mode) {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('miv-draw', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise.then((db) => db.transaction('kv', mode).objectStore('kv'));
}

export async function idbGet(key) {
  const req = (await store('readonly')).get(key);
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet(key, value) {
  const s = await store('readwrite');
  s.put(value, key);
  return new Promise((resolve, reject) => {
    s.transaction.oncomplete = resolve;
    s.transaction.onabort = () => reject(s.transaction.error);
  });
}

/* -------------------------------------------------- gzip + AES-GCM payloads */

const pipe = (data, transform) => new Response(new Blob([data]).stream().pipeThrough(transform)).arrayBuffer();

const importKey = (k) =>
  crypto.subtle.importKey('jwk', { kty: 'oct', alg: 'A128GCM', k }, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function newKey() {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt', 'decrypt']);
  return (await crypto.subtle.exportKey('jwk', key)).k;
}

export async function seal(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const zipped = await pipe(JSON.stringify(value), new CompressionStream('gzip'));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(key), zipped);
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); // base64 without blowing the call stack on big drawings
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([iv, data]));
  });
}

export async function unseal(payload, key) {
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  const zipped = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12) },
    await importKey(key),
    bytes.subarray(12)
  );
  return JSON.parse(await new Response(await pipe(zipped, new DecompressionStream('gzip'))).text());
}

/* ----------------------------------------------------------- shared drawings */

export const usedFileIds = (elements) => [
  ...new Set(elements.filter((el) => el.type === 'image' && !el.isDeleted && el.fileId).map((el) => el.fileId)),
];

export const sendFile = async (id, key, file) => api.saveBoardFile(id, file.id, await seal(file, key));
export const fetchFile = async (id, key, fileId) => unseal((await api.boardFile(id, fileId)).payload, key);

/** Publishes a frozen copy and returns its URL. The key lives in the hash, which browsers never send. */
export async function createLink(elements, appState, files) {
  const key = await newKey();
  const scene = { elements, appState: { viewBackgroundColor: appState.viewBackgroundColor } };
  const { id } = await api.createBoard('link', await seal(scene, key));
  await Promise.all(usedFileIds(elements).filter((f) => files[f]).map((f) => sendFile(id, key, files[f])));
  return `${location.origin}/draw#json=${id},${key}`;
}

export async function openLink({ id, key }) {
  const scene = await unseal((await api.board(id)).payload, key);
  const files = await Promise.all(usedFileIds(scene.elements).map((f) => fetchFile(id, key, f).catch(() => null)));
  return { ...scene, files: Object.fromEntries(files.filter(Boolean).map((f) => [f.id, f])) };
}

/** Same hashes as excalidraw.com: #json=id,key · #room=id,key · #url=… */
export function parseHash(hash = location.hash) {
  const [, kind, id, key] = hash.match(/^#(json|room)=([\w-]+),([\w-]+)$/) ?? [];
  if (kind) return { kind, id, key };
  const url = new URLSearchParams(hash.slice(1)).get('url');
  return url ? { kind: 'url', url } : null;
}
