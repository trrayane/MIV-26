import { useEffect, useState } from 'react';

/** Bumps when `event` fires, or when another tab writes to localStorage, so components re-read their data. */
export function useVersion(event) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(event, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(event, bump);
      window.removeEventListener('storage', bump);
    };
  }, [event]);
  return version;
}
