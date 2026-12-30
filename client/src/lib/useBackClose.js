import { useEffect, useRef } from 'react';

/** Makes the browser's back button (or the phone's back gesture) close an open panel instead of leaving the page.
 * With `url`, the open panel also shows its own address. */
export function useBackClose(open, onClose, url) {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    let depth = 0;
    const onPop = () => {
      if (depth && (history.state?.overlay ?? 0) < depth) close.current();
    };
    // Deferred so that StrictMode's extra mount in development adds nothing to the history.
    const timer = setTimeout(() => {
      depth = (history.state?.overlay ?? 0) + 1;
      history.pushState({ ...history.state, overlay: depth }, '', url);
    });
    window.addEventListener('popstate', onPop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPop);
      // Closed with a button: drop the entry added above, unless a link already moved on.
      if (depth && history.state?.overlay >= depth) history.back();
    };
  }, [open]);
}
