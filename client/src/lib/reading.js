import { useVersion } from './useVersion.js';

/** Last page seen of each PDF, as { resourceId: { page, at } }. */
const KEY = 'miv.reading.v1';
const EVENT = 'miv-reading-change';

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export const getPage = (id) => readAll()[id]?.page;

export function savePage(id, page) {
  localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [id]: { page, at: Date.now() } }));
  window.dispatchEvent(new Event(EVENT));
}

/** Documents already opened, latest first: [{ id, page }]. */
export const recentReading = () =>
  Object.entries(readAll())
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([id, { page }]) => ({ id: Number(id), page }));

export const useReadingVersion = () => useVersion(EVENT);
