import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getStudentToken, setStudentToken } from './api.js';
import { setAiKey } from './aiKey.js';

/* localStorage keys owned by the personal-study features (progress / bookmarks / notes / deadlines / grades / reading). */
const KEYS = {
  progress: 'miv.progress.v1',
  bookmarks: 'miv.bookmarks.v1',
  notes: 'miv.notes.v1',
  deadlines: 'miv.deadlines.v1',
  grades: 'miv.grades.v1',
  reading: 'miv.reading.v1',
};
const CHANGE_EVENTS = Object.keys(KEYS).map((name) => `miv-${name}-change`);

function readKey(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Current on-device state as one object, ready to push to the account. */
function snapshot() {
  return {
    progress: readKey(KEYS.progress, {}),
    bookmarks: readKey(KEYS.bookmarks, {}),
    notes: readKey(KEYS.notes, {}),
    deadlines: readKey(KEYS.deadlines, []),
    grades: readKey(KEYS.grades, {}),
    reading: readKey(KEYS.reading, {}),
  };
}

/** Union by id — local wins on conflict, entries only on one side are kept too. */
function mergeLists(local = [], server = []) {
  const byId = new Map(server.map((d) => [d.id, d]));
  for (const d of local) byId.set(d.id, d);
  return [...byId.values()];
}

/** Shallow-per-course union so signing in never loses what's already on the device or the account. */
function mergeMaps(local = {}, server = {}) {
  const out = { ...server };
  for (const [course, inner] of Object.entries(local)) {
    out[course] = { ...(server[course] || {}), ...inner };
  }
  return out;
}

/** Each document keeps the page seen last, on whichever device that was. */
function mergeLatest(local = {}, server = {}) {
  const out = { ...server };
  for (const [id, entry] of Object.entries(local)) if (!(out[id]?.at > entry.at)) out[id] = entry;
  return out;
}

function mergeState(local, server) {
  return {
    progress: mergeMaps(local.progress, server.progress),
    bookmarks: { ...(server.bookmarks || {}), ...(local.bookmarks || {}) },
    notes: mergeMaps(local.notes, server.notes),
    deadlines: mergeLists(local.deadlines, server.deadlines),
    grades: mergeMaps(local.grades, server.grades),
    reading: mergeLatest(local.reading, server.reading),
  };
}

/** Write a merged state back to localStorage and notify the UI so it re-reads. */
function applyState(state) {
  for (const [name, key] of Object.entries(KEYS)) localStorage.setItem(key, JSON.stringify(state[name]));
  CHANGE_EVENTS.forEach((e) => window.dispatchEvent(new Event(e)));
}

const StudentContext = createContext(null);

export function StudentProvider({ children }) {
  const [student, setStudent] = useState(null); // { email, name } when signed in
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const tokenRef = useRef(getStudentToken());
  const pushTimer = useRef(null);

  const pushNow = useCallback(async () => {
    if (!tokenRef.current) return;
    setSyncing(true);
    try {
      await api.saveStudentData(tokenRef.current, snapshot());
    } catch {
      /* offline or expired — the next change will retry */
    } finally {
      setSyncing(false);
    }
  }, []);

  const schedulePush = useCallback(() => {
    if (!tokenRef.current) return;
    clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(pushNow, 800);
  }, [pushNow]);

  // Restore an existing session on load and pull the account's saved state.
  useEffect(() => {
    const token = tokenRef.current;
    if (!token) {
      setReady(true);
      return;
    }
    api
      .studentMe(token)
      .then(({ student: s, data }) => {
        setStudent(s);
        applyState(mergeState(snapshot(), data || {}));
        pushNow();
      })
      .catch((err) => {
        if (err.status === 401) {
          setStudentToken(null);
          tokenRef.current = null;
        }
      })
      .finally(() => setReady(true));
  }, [pushNow]);

  // While signed in, push local changes to the account (debounced).
  useEffect(() => {
    const onChange = () => schedulePush();
    CHANGE_EVENTS.forEach((e) => window.addEventListener(e, onChange));
    return () => CHANGE_EVENTS.forEach((e) => window.removeEventListener(e, onChange));
  }, [schedulePush]);

  const finishAuth = ({ token, student: s, data }) => {
    setStudentToken(token);
    tokenRef.current = token;
    setStudent(s);
    const merged = mergeState(snapshot(), data || {});
    applyState(merged);
    pushNow();
  };

  const login = async (email, password) => finishAuth(await api.studentLogin(email, password));
  const register = async (email, password, name) => finishAuth(await api.studentRegister(email, password, name));

  const logout = () => {
    setStudentToken(null);
    tokenRef.current = null;
    setStudent(null);
    setAiKey(null); // a secret: not left behind on a shared computer
    // Local data stays on the device; it just stops syncing.
  };

  return (
    <StudentContext.Provider
      value={{
        student,
        ready,
        syncing,
        login,
        register,
        logout,
        authOpen,
        openAuth: () => setAuthOpen(true),
        closeAuth: () => setAuthOpen(false),
      }}
    >
      {children}
    </StudentContext.Provider>
  );
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error('useStudent must be used within StudentProvider');
  return ctx;
}
