import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlobalWorkerOptions, TextLayer, getDocument } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useLang } from '../lib/i18n.jsx';

GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_WIDTH = 900;
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
const MAX_PIXELS = 16e6; // iPhones refuse bigger canvases

/**
 * Draws the PDF itself: the browsers' own readers never say which page is on screen,
 * and phones show an embedded PDF blank. Opens at `page`; `onPage` gets each page reached.
 */
export default function PdfPages({ src, page = 1, onPage, fallback }) {
  const { t } = useLang();
  const box = useRef(null);
  const placed = useRef(false);
  const place = useRef(0); // how far down the document, kept when the zoom or the window changes
  const [doc, setDoc] = useState(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [current, setCurrent] = useState(page);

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

  useEffect(() => {
    if (!doc) return;
    const observer = new ResizeObserver(([entry]) => setRoom(Math.floor(entry.contentRect.width)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [doc]);

  const width = Math.min(room, MAX_WIDTH) * zoom;

  useLayoutEffect(() => {
    if (!width) return;
    const el = box.current;
    if (placed.current) {
      el.scrollTop = place.current * el.scrollHeight;
      return;
    }
    placed.current = true;
    const target = el.children[Math.min(page, doc.numPages) - 1];
    if (page > 1) el.scrollTop = target.offsetTop - 8;
    onPage?.(Math.min(page, doc.numPages));
  }, [width]);

  if (failed) return fallback ?? <p role="alert" className="m-auto p-6 text-center text-white">{t('preview.error')}</p>;
  if (!doc) return <p role="status" className="m-auto p-6 text-white">{t('preview.loading')}</p>;

  const onScroll = () => {
    const el = box.current;
    if (!placed.current) return;
    place.current = el.scrollTop / el.scrollHeight;
    const middle = el.scrollTop + el.clientHeight / 2;
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    const next = atEnd ? doc.numPages : Math.max(1, [...el.children].filter((c) => c.offsetTop <= middle).length);
    if (next === current) return;
    setCurrent(next);
    onPage?.(next);
  };

  const step = (by) => ZOOMS[ZOOMS.indexOf(zoom) + by];
  const tool = 'rounded-md p-2 transition hover:bg-white/15 disabled:opacity-40';

  return (
    <div className="relative flex min-h-0 flex-1">
      <div ref={box} onScroll={onScroll} tabIndex={0} className="pdf-pages relative min-w-0 flex-1 overflow-auto bg-neutral-700 p-2">
        {Array.from({ length: doc.numPages }, (_, i) => (
          <PdfPage key={i} doc={doc} number={i + 1} ratio={ratio} width={width} label={`${t('preview.page')} ${i + 1} / ${doc.numPages}`} />
        ))}
      </div>
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-lg bg-neutral-900/90 p-1 text-sm text-white">
        <button type="button" disabled={!step(-1)} onClick={() => setZoom(step(-1))} aria-label={t('preview.zoomOut')} title={t('preview.zoomOut')} className={tool}>
          <ZoomOut className="h-4 w-4" strokeWidth={1.9} />
        </button>
        <span className="min-w-[4rem] whitespace-nowrap text-center tabular-nums">{current} / {doc.numPages}</span>
        <button type="button" disabled={!step(1)} onClick={() => setZoom(step(1))} aria-label={t('preview.zoomIn')} title={t('preview.zoomIn')} className={tool}>
          <ZoomIn className="h-4 w-4" strokeWidth={1.9} />
        </button>
      </div>
    </div>
  );
}

function PdfPage({ doc, number, ratio, width, label }) {
  const ref = useRef(null);
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  const [near, setNear] = useState(false);
  const [ownRatio, setOwnRatio] = useState(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '800px 0px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Only pages near the screen keep their pixels: phones cap the total canvas memory.
  useEffect(() => {
    if (!near || !width) return;
    const canvas = canvasRef.current;
    const layer = textRef.current;
    let live = true;
    let render;
    let text;
    (async () => {
      const page = await doc.getPage(number);
      if (!live) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const sharp = Math.min(scale * Math.max(2, window.devicePixelRatio), Math.sqrt(MAX_PIXELS / (base.width * base.height)));
      const viewport = page.getViewport({ scale: sharp });
      setOwnRatio(base.height / base.width);
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      render = page.render({ canvas, viewport });
      await render.promise;
      if (!live) return;
      // Invisible text over the drawing, so that it can be selected and copied.
      layer.style.setProperty('--total-scale-factor', scale);
      text = new TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport: page.getViewport({ scale }) });
      await text.render();
    })().catch((err) => live && console.error(err));
    return () => {
      live = false;
      render?.cancel();
      text?.cancel();
      layer.replaceChildren();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [near, doc, number, width]);

  return (
    <div ref={ref} className="relative mx-auto mb-2 bg-white" style={{ width: width || '100%', aspectRatio: `1 / ${ownRatio ?? ratio}` }}>
      <canvas ref={canvasRef} role="img" aria-label={label} className="block h-full w-full" />
      <div ref={textRef} className="textLayer" />
    </div>
  );
}
