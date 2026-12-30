import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CaptureUpdateAction,
  getVisibleSceneBounds,
  hashElementsVersion,
  isInvisiblySmallElement,
  reconcileElements,
  restoreElements,
  zoomToFitBounds,
} from '@excalidraw/excalidraw';
import { api } from './api.js';
import { fetchFile, newKey, seal, sendFile, unseal, usedFileIds } from './board.js';

const DAY = 24 * 60 * 60 * 1000;

/** Recent deletions travel too, otherwise peers would bring deleted shapes back. */
const syncable = (elements) =>
  elements.filter((el) => (el.isDeleted ? el.updated > Date.now() - DAY : !isInvisiblySmallElement(el)));

const roomUrl = ({ id, key }) => `${location.origin}/draw#room=${id},${key}`;

/**
 * Live session over HTTP polling, because Vercel functions hold no shared WebSocket state.
 * shortcut: cursors move about once per second, switch to a WebSocket relay if that feels slow.
 */
export function useCollab({ excalidraw, initialRoom, username, onError, onGone }) {
  const [room, setRoom] = useState(initialRoom);
  const pointer = useRef({});
  const flush = useRef(async () => {});
  const latest = useRef({});
  latest.current = { username, onError, onGone };

  useEffect(() => {
    if (!excalidraw || !room) return undefined;
    const { id, key } = room;
    const clientId = crypto.randomUUID();
    const sent = new Set();
    const misses = new Map();
    let version = 0;
    let savedHash = null; // hash of the scene the server holds
    let stopped = false;
    let offline = false;
    let timer;

    const pull = async () => {
      const state = excalidraw.getAppState();
      const presence = await seal(
        {
          username: latest.current.username,
          userState: document.hidden ? 'away' : 'active',
          selectedElementIds: Object.fromEntries(Object.entries(state.selectedElementIds).slice(0, 50)),
          bounds: getVisibleSceneBounds(state),
          ...pointer.current,
        },
        key
      );
      const res = await api.syncBoard(id, { since: version, clientId, presence });
      const scene = res.payload && (await unseal(res.payload, key));
      const peers = await Promise.all(res.peers.map(async (p) => ({ id: p.id, ...(await unseal(p.payload, key)) })));
      if (stopped) return 0;

      if (scene) {
        const remote = restoreElements(scene.elements, null);
        const first = version === 0;
        savedHash = hashElementsVersion(syncable(remote));
        version = res.version;
        excalidraw.updateScene({
          elements: reconcileElements(
            excalidraw.getSceneElementsIncludingDeleted(),
            remote,
            excalidraw.getAppState()
          ),
          captureUpdate: CaptureUpdateAction.NEVER, // undo only covers your own edits
        });
        if (first) excalidraw.scrollToContent(undefined, { fitToContent: true });
      }

      const me = { username: latest.current.username, id: clientId, socketId: clientId, isCurrentUser: true };
      excalidraw.updateScene({
        collaborators: new Map([[clientId, me], ...peers.map((p) => [p.id, { ...p, socketId: p.id }])]),
      });

      const followed = peers.find((p) => p.id === excalidraw.getAppState().userToFollow?.socketId);
      if (followed) {
        const { appState } = zoomToFitBounds({
          bounds: followed.bounds,
          appState: excalidraw.getAppState(),
          fitToViewport: true,
          viewportZoomFactor: 1,
        });
        excalidraw.updateScene({ appState });
      }
      return peers.length;
    };

    const syncFiles = async (elements) => {
      const local = excalidraw.getFiles();
      for (const fileId of usedFileIds(elements)) {
        if (stopped) return;
        if (sent.has(fileId)) continue;
        if (local[fileId]) {
          try {
            await sendFile(id, key, local[fileId]);
          } catch (err) {
            if (err.status !== 413) throw err;
            latest.current.onError('draw.imageError');
          }
          sent.add(fileId);
        } else if ((misses.get(fileId) ?? 0) < 20) {
          try {
            const file = await fetchFile(id, key, fileId);
            if (stopped) return;
            excalidraw.addFiles([file]);
            sent.add(fileId);
          } catch (err) {
            if (err.status !== 404) throw err;
            misses.set(fileId, (misses.get(fileId) ?? 0) + 1); // its author is still uploading
          }
        }
      }
    };

    const push = async () => {
      const elements = syncable(excalidraw.getSceneElementsIncludingDeleted());
      const hash = hashElementsVersion(elements);
      if (hash === savedHash) return;
      const payload = await seal({ elements }, key);
      if (stopped) return;
      try {
        ({ version } = await api.saveBoard(id, version, payload));
        savedHash = hash;
      } catch (err) {
        if (err.status !== 409) throw err; // someone saved first: the next pull merges, then we push again
      }
    };

    const sync = async () => {
      // Until the editor is initialised its scene is empty, and pushing it would wipe the room.
      if (stopped || excalidraw.getAppState().isLoading) return 0;
      const peers = await pull();
      if (stopped) return 0;
      await push();
      if (!stopped) await syncFiles(excalidraw.getSceneElements());
      return peers;
    };

    let running = Promise.resolve();
    const enqueue = () => (running = running.catch(() => {}).then(sync));

    const loop = async () => {
      let delay = 1000;
      try {
        const peers = await enqueue();
        delay = document.hidden ? 5000 : peers ? 700 : 2000;
        offline = false;
      } catch (err) {
        if (stopped) return;
        if (err.status === 404 || err.name === 'OperationError') return latest.current.onGone(); // gone, or wrong key
        console.error('collab:', err);
        if (!offline) latest.current.onError('draw.offline');
        offline = true;
        delay = 4000;
      }
      if (!stopped) timer = setTimeout(loop, delay);
    };
    loop();

    // Two rounds, so an edit that lost the race against someone else's save still gets through.
    flush.current = async () => {
      await enqueue();
      await enqueue();
    };

    const warn = (e) => {
      if (savedHash === null) return;
      if (hashElementsVersion(syncable(excalidraw.getSceneElementsIncludingDeleted())) !== savedHash) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);

    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('beforeunload', warn);
      flush.current = async () => {};
      api.syncBoard(id, { since: version, clientId, presence: null }).catch(() => {});
      excalidraw.updateScene({ collaborators: new Map() });
    };
  }, [excalidraw, room]);

  const start = useCallback(async () => {
    const key = await newKey();
    const elements = syncable(excalidraw.getSceneElementsIncludingDeleted());
    const { id } = await api.createBoard('room', await seal({ elements }, key));
    const next = { id, key };
    history.replaceState(history.state, '', roomUrl(next));
    setRoom(next);
  }, [excalidraw]);

  const stop = useCallback(() => {
    history.replaceState(history.state, '', '/draw');
    setRoom(null);
  }, []);

  return {
    room,
    url: room && roomUrl(room),
    start,
    stop,
    flush: () => flush.current(),
    onPointerUpdate: ({ pointer: p, button }) => {
      pointer.current = { pointer: p, button };
    },
  };
}
