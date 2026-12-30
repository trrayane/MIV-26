import { useEffect, useRef, useState } from 'react';
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { useLang } from '../lib/i18n.jsx';

GlobalWorkerOptions.workerSrc = workerUrl;

/** Draws the PDF itself, for phones: their browsers show an embedded PDF blank or stop at page one. */
export default function PdfPages({ src }) {
  const { t } = useLang();
  const [doc, setDoc] = useState(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    const task = getDocument({ url: src, wasmUrl: '/pdfjs/wasm/', standardFontDataUrl: '/pdfjs/standard_fonts/' });
    task.promise
      .then(async (pdf) => {
        const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 });
        if (!live) return;
        setRatio(height / width);
        setDoc(pdf);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      task.destroy();
    };
  }, [src]);

  if (failed) return <p role="alert" className="m-auto p-6 text-center text-white">{t('preview.error')}</p>;
  if (!doc) return <p role="status" className="m-auto p-6 text-white">{t('preview.loading')}</p>;

  return (
    <div tabIndex={0} className="min-h-0 flex-1 space-y-2 overflow-auto bg-neutral-700 p-2">
      {Array.from({ length: doc.numPages }, (_, i) => (
        <PdfPage key={i} doc={doc} number={i + 1} ratio={ratio} label={`${t('preview.page')} ${i + 1} / ${doc.numPages}`} />
      ))}
    </div>
  );
}

function PdfPage({ doc, number, ratio, label }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const [ownRatio, setOwnRatio] = useState(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '800px 0px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Only pages near the screen keep their pixels: phones cap the total canvas memory.
  useEffect(() => {
    if (!near) return;
    const canvas = ref.current;
    let live = true;
    let render;
    (async () => {
      const page = await doc.getPage(number);
      if (!live) return;
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: (canvas.clientWidth * Math.max(2, window.devicePixelRatio)) / base.width });
      setOwnRatio(base.height / base.width);
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      render = page.render({ canvas, viewport });
      await render.promise;
    })().catch((err) => live && console.error(err));
    return () => {
      live = false;
      render?.cancel();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [near, doc, number]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className="block w-full bg-white"
      style={{ aspectRatio: `1 / ${ownRatio ?? ratio}` }}
    />
  );
}
