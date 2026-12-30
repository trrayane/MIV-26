import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  CaptureUpdateAction,
  CommandPalette, // export added by vite.config.js
  DiagramToCodePlugin,
  Excalidraw,
  LiveCollaborationTrigger,
  MainMenu,
  TTDDialog,
  TTDDialogTrigger,
  WelcomeScreen,
  exportToBlob,
  getDataURL,
  getTextFromElements,
  isElementLink,
  languages,
  loadFromBlob,
  useHandleLibrary,
} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { api } from '../lib/api.js';
import { createLink, idbGet, idbSet, openLink, parseHash, usedFileIds } from '../lib/board.js';
import { useCollab } from '../lib/collab.js';
import { useLang } from '../lib/i18n.jsx';
import { useStudent } from '../lib/student.jsx';
import { Command, KeyRound, Search, Users } from 'lucide-react';
import { getAiKey } from '../lib/aiKey.js';
import AiKey from '../components/AiKey.jsx';
import Modal from '../components/Modal.jsx';
import ShareDialog from '../components/ShareDialog.jsx';

// Built sites host the fonts themselves (vite.config.js), so they also work offline.
if (import.meta.env.PROD) window.EXCALIDRAW_ASSET_PATH = '/';

const KEPT_STATE = new Set([
  'exportBackground', 'exportEmbedScene', 'exportScale', 'exportWithDarkMode', 'gridModeEnabled', 'gridSize',
  'gridStep', 'name', 'objectsSnapModeEnabled', 'scrollX', 'scrollY', 'stats', 'viewBackgroundColor',
  'zenModeEnabled', 'zoom',
]);
const keepState = (appState) =>
  Object.fromEntries(Object.entries(appState).filter(([k]) => KEPT_STATE.has(k) || k.startsWith('currentItem')));

const libraryAdapter = {
  load: async () => (await idbGet('library')) ?? null,
  save: (data) => idbSet('library', data),
};

const readLocal = async () => {
  const [scene, files] = await Promise.all([idbGet('scene'), idbGet('files')]);
  return scene && { ...scene, files: files ?? {} };
};

const watchTheme = (onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
};
const readTheme = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

export default function Draw() {
  const { t, lang } = useLang();
  const { student, openAuth } = useStudent();
  const theme = useSyncExternalStore(watchTheme, readTheme);
  const [excalidraw, setExcalidraw] = useState(null);
  const [share, setShare] = useState(null); // null | { link?: string }
  const [keyOpen, setKeyOpen] = useState(false);
  const [langCode, setLangCode] = useState(() => localStorage.getItem('miv.draw.lang'));
  const [guestName, setGuestName] = useState(() => localStorage.getItem('miv.draw.name') || '');
  const username = guestName || student?.name || student?.email.split('@')[0] || '';

  const toast = useCallback((key) => excalidraw?.setToast({ message: t(key), closable: true, duration: 6000 }), [excalidraw, t]);

  const [initialRoom] = useState(() => {
    const target = parseHash();
    return target?.kind === 'room' ? { id: target.id, key: target.key } : null;
  });

  useEffect(() => {
    if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(console.error);
  }, []);

  /* ------------------------------------------------------- local autosave */

  const paused = useRef(Boolean(initialRoom)); // a session never overwrites the local drawing
  const pending = useRef(null);
  const saveTimer = useRef();
  const savedAt = useRef(0);
  const savedFiles = useRef(null);

  const save = useCallback(async () => {
    clearTimeout(saveTimer.current);
    const data = pending.current;
    pending.current = null;
    if (!data) return;
    const elements = data.elements.filter((el) => !el.isDeleted);
    const ids = usedFileIds(elements).filter((id) => data.files[id]);
    if (ids.join() !== savedFiles.current) {
      await idbSet('files', Object.fromEntries(ids.map((id) => [id, data.files[id]])));
      savedFiles.current = ids.join();
    }
    const now = Date.now();
    await idbSet('scene', { elements, appState: keepState(data.appState), savedAt: now });
    savedAt.current = now;
  }, []);

  const saveSafely = useCallback(
    () =>
      save().catch((err) => {
        console.error('draw save:', err);
        toast('draw.saveError');
      }),
    [save, toast]
  );

  const onChange = (elements, appState, files) => {
    if (paused.current || appState.isLoading) return;
    pending.current = { elements, appState, files };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveSafely, 400);
  };

  const showLocal = useCallback(async () => {
    const local = await readLocal();
    if (local) excalidraw.addFiles(Object.values(local.files));
    excalidraw.updateScene({
      elements: local?.elements ?? [],
      appState: local?.appState,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
    savedAt.current = local?.savedAt ?? 0;
    savedFiles.current = null;
  }, [excalidraw]);

  useEffect(() => {
    if (!excalidraw) return undefined;
    const onVisibility = async () => {
      if (document.hidden) return saveSafely();
      // Another tab may have drawn meanwhile: pick up its version instead of overwriting it.
      if (paused.current || pending.current || !savedAt.current) return;
      const scene = await idbGet('scene').catch(() => null);
      if (scene?.savedAt > savedAt.current) await showLocal();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [excalidraw, saveSafely, showLocal]);

  useEffect(() => () => void save().catch(console.error), [save]); // leaving the page inside the hub

  /* ------------------------------------------------ first scene and links */

  const loadError = useRef(false);
  const initial = useRef(null);
  const loadInitial = async () => {
    const target = parseHash();
    if (target?.kind === 'room') return null; // filled by the first sync
    const local = await readLocal().catch(() => null);
    savedAt.current = local?.savedAt ?? 0;
    if (!target) return local ?? null;

    let scene = null;
    try {
      scene =
        target.kind === 'json'
          ? await openLink(target)
          : await loadFromBlob(await (await fetch(target.url)).blob(), null, null);
    } catch (err) {
      console.error('draw link:', err);
      loadError.current = true;
    }
    history.replaceState(history.state, '', '/draw');
    if (!scene || (local?.elements.length && !window.confirm(t('draw.replace')))) return local ?? null;
    return { ...scene, scrollToContent: true };
  };

  useEffect(() => {
    if (!excalidraw) return undefined;
    initial.current?.then(() => loadError.current && toast('draw.loadError'));
    // A share link pasted while the board is open: start over with it.
    const onHash = async () => {
      if (!parseHash()) return;
      await saveSafely();
      location.reload();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [excalidraw, saveSafely, toast]);

  useHandleLibrary({ excalidrawAPI: excalidraw, adapter: libraryAdapter });

  /* -------------------------------------------------- sharing and sessions */

  const restoreLocal = async () => {
    await showLocal();
    paused.current = false;
  };

  const collab = useCollab({
    excalidraw,
    initialRoom,
    username,
    onError: toast,
    onGone: () => {
      toast('draw.loadError');
      endSession();
    },
  });

  const startSession = async () => {
    await save();
    paused.current = true;
    try {
      await collab.start();
    } catch (err) {
      paused.current = false;
      throw err;
    }
  };

  const endSession = () => {
    const keep = excalidraw.getSceneElements().length > 0 && window.confirm(t('draw.keep'));
    setShare(null);
    collab.stop();
    if (!keep) return restoreLocal();
    paused.current = false;
    onChange(excalidraw.getSceneElements(), excalidraw.getAppState(), excalidraw.getFiles());
    return undefined;
  };

  const stopSession = async () => {
    await collab.flush().catch(() => {});
    await endSession();
  };

  const makeLink = async (elements, appState, files) => {
    if (!student) {
      openAuth();
      return;
    }
    setShare({ link: await createLink(elements, appState, files) });
  };

  const rename = (name) => {
    setGuestName(name);
    localStorage.setItem('miv.draw.name', name);
  };

  /* ------------------------------------------------------------------- AI */

  const requireKey = () => {
    if (getAiKey()) return;
    excalidraw.updateScene({ appState: { openDialog: null } }); // the editor's dialogs sit above ours
    setKeyOpen(true);
    throw new Error(t('ai.missing'));
  };

  const textToDiagram = async (prompt) => {
    try {
      requireKey();
      return { generatedResponse: (await api.textToDiagram(prompt)).result };
    } catch (error) {
      return { error };
    }
  };

  const wireframeToCode = async ({ frame, children }) => {
    requireKey();
    const blob = await exportToBlob({
      elements: children,
      appState: { ...excalidraw.getAppState(), exportBackground: true, exportWithDarkMode: false },
      files: excalidraw.getFiles(),
      exportingFrame: frame,
      mimeType: 'image/jpeg',
      quality: 0.7,
      maxWidthOrHeight: 1600,
    });
    const dataUrl = await getDataURL(blob);
    const { result } = await api.wireframeToCode({
      image: dataUrl.slice(dataUrl.indexOf(',') + 1),
      texts: getTextFromElements(children),
      theme,
    });
    return { html: result };
  };

  const { DefaultItems } = MainMenu;

  return (
    // isolate: the editor's own z-indexes must stay under the hub's header and dialogs
    <div className="isolate h-full">
      <h1 className="sr-only">{t('nav.draw')}</h1>
      <Excalidraw
        excalidrawAPI={setExcalidraw}
        initialData={() => (initial.current ??= loadInitial())}
        onChange={onChange}
        onPointerUpdate={collab.onPointerUpdate}
        isCollaborating={Boolean(collab.room)}
        theme={theme}
        langCode={langCode || (lang === 'fr' ? 'fr-FR' : 'en')}
        libraryReturnUrl={`${location.origin}/draw`}
        handleKeyboardGlobally
        autoFocus
        UIOptions={{ canvasActions: { export: { onExportToBackend: makeLink } } }}
        onLinkOpen={(element, event) => {
          if (!isElementLink(element.link)) return;
          event.preventDefault();
          excalidraw.scrollToContent(element.link, { animate: true });
        }}
        renderTopRightUI={(isMobile) =>
          !isMobile && (
            <LiveCollaborationTrigger isCollaborating={Boolean(collab.room)} onSelect={() => setShare({})} />
          )
        }
      >
        <MainMenu>
          <DefaultItems.LoadScene />
          <DefaultItems.SaveToActiveFile />
          <DefaultItems.Export />
          <DefaultItems.SaveAsImage />
          <DefaultItems.LiveCollaborationTrigger
            isCollaborating={Boolean(collab.room)}
            onSelect={() => setShare({})}
          />
          <MainMenu.Item
            icon={<Command />}
            shortcut="Ctrl+/"
            onSelect={() => excalidraw.updateScene({ appState: { openDialog: { name: 'commandPalette' } } })}
          >
            {t('draw.palette')}
          </MainMenu.Item>
          <MainMenu.Item
            icon={<Search />}
            shortcut="Ctrl+F"
            onSelect={() => excalidraw.updateScene({ appState: { openSidebar: { name: 'default', tab: 'search' } } })}
          >
            {t('draw.search')}
          </MainMenu.Item>
          <DefaultItems.Help />
          <DefaultItems.ClearCanvas />
          <MainMenu.Separator />
          <MainMenu.Item icon={<KeyRound />} onSelect={() => setKeyOpen(true)}>
            {t('ai.title')}
          </MainMenu.Item>
          <MainMenu.ItemCustom>
            <select
              className="field"
              aria-label={t('draw.language')}
              value={langCode || (lang === 'fr' ? 'fr-FR' : 'en')}
              onChange={(e) => {
                setLangCode(e.target.value);
                localStorage.setItem('miv.draw.lang', e.target.value);
              }}
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </MainMenu.ItemCustom>
          <DefaultItems.ChangeCanvasBackground />
        </MainMenu>

        <WelcomeScreen>
          <WelcomeScreen.Hints.MenuHint />
          <WelcomeScreen.Hints.ToolbarHint />
          <WelcomeScreen.Hints.HelpHint />
          <WelcomeScreen.Center>
            <WelcomeScreen.Center.Heading>{t('draw.hint')}</WelcomeScreen.Center.Heading>
            <WelcomeScreen.Center.Menu>
              <WelcomeScreen.Center.MenuItemLoadScene />
              <WelcomeScreen.Center.MenuItemHelp />
              <WelcomeScreen.Center.MenuItemLiveCollaborationTrigger onSelect={() => setShare({})} />
            </WelcomeScreen.Center.Menu>
          </WelcomeScreen.Center>
        </WelcomeScreen>

        <CommandPalette
          customCommandPaletteItems={[
            { label: t('draw.shareTitle'), category: 'App', icon: <Users size={14} />, perform: () => setShare({}) },
            { label: t('ai.title'), category: 'App', icon: <KeyRound size={14} />, perform: () => setKeyOpen(true) },
          ]}
        />
        <TTDDialogTrigger />
        <TTDDialog onTextSubmit={textToDiagram} />
        <DiagramToCodePlugin generate={wireframeToCode} />
      </Excalidraw>

      {keyOpen && (
        <Modal title={t('ai.title')} onClose={() => setKeyOpen(false)}>
          <div className="mt-4">
            <AiKey heading={false} />
          </div>
        </Modal>
      )}

      {share && (
        <ShareDialog
          link={share.link}
          roomUrl={collab.url}
          username={username}
          onRename={rename}
          onStart={() => (student ? startSession() : openAuth())}
          onStop={stopSession}
          onCreateLink={() =>
            makeLink(excalidraw.getSceneElements(), excalidraw.getAppState(), excalidraw.getFiles())
          }
          onClose={() => setShare(null)}
        />
      )}
    </div>
  );
}
