import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { SEMESTERS } from '../server/src/curriculum.js';

const root = path.dirname(fileURLToPath(import.meta.url));

/* Excalidraw ships its command palette but does not export it, so we add the export.
 * The version is pinned in package.json: if an upgrade moves the code, the build fails here. */
const EXCALIDRAW_ENTRY = /@excalidraw[\\/]excalidraw[\\/]dist[\\/](dev|prod)[\\/]index\.js$/;

function exportCommandPalette(code) {
  const name = code.match(/([\w$]+)\s*=\s*Object\.assign\((?:(?!Object\.assign)[^]){0,900}?"commandPalette"/)?.[1];
  if (!name) throw new Error('Excalidraw command palette not found: check exportCommandPalette() in vite.config.js');
  return `${code}\nexport { ${name} as CommandPalette };\n`;
}

const commandPalette = {
  name: 'excalidraw-command-palette',
  transform: (code, id) =>
    EXCALIDRAW_ENTRY.test(id.split('?')[0]) ? { code: exportCommandPalette(code), map: null } : undefined,
};

/** Same patch for the dev server, which pre-bundles dependencies with esbuild. */
const commandPaletteDev = {
  name: 'excalidraw-command-palette',
  setup(build) {
    build.onLoad({ filter: EXCALIDRAW_ENTRY }, async (args) => ({
      contents: exportCommandPalette(await fs.promises.readFile(args.path, 'utf8')),
      loader: 'js',
    }));
  },
};

/** Self-hosts the whiteboard fonts and emits the service worker with the list of files to keep offline. */
const offline = {
  name: 'offline',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const fonts = path.join(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts');
      for (const file of fs.readdirSync(fonts, { recursive: true })) {
        const full = path.join(fonts, file);
        if (fs.statSync(full).isDirectory()) continue;
        this.emitFile({
          type: 'asset',
          fileName: `fonts/${file.replaceAll('\\', '/')}`,
          source: fs.readFileSync(full),
        });
      }
      const files = Object.keys(bundle)
        .filter((f) => !f.startsWith('fonts/Xiaolai/')) // 13 MB of Chinese glyphs: cached only when used
        .filter((f) => !/^pdfjs\/|\/(PdfPages|pdf\.)/.test(f)) // documents need the network anyway
        .concat('index.html', 'favicon.svg', 'manifest.webmanifest');
      const list = [...new Set(files)].sort().map((f) => `/${f}`);
      const template = fs.readFileSync(path.join(root, 'src/sw.js'), 'utf8');
      const version = createHash('sha256').update(template + list.join()).digest('hex').slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', JSON.stringify(`miv-${version}`))
          .replace('__FILES__', JSON.stringify(list)),
      });
    },
  },
};

/** Decoders and fonts the PDF reader fetches for scanned pages and PDFs without embedded fonts. */
const pdfAssets = {
  name: 'pdf-assets',
  apply: 'build',
  generateBundle() {
    for (const dir of ['wasm', 'standard_fonts']) {
      const from = path.join(root, 'node_modules/pdfjs-dist', dir);
      for (const file of fs.readdirSync(from)) {
        this.emitFile({ type: 'asset', fileName: `pdfjs/${dir}/${file}`, source: fs.readFileSync(path.join(from, file)) });
      }
    }
  },
};

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A copy of index.html at /m/CODE for each module: WhatsApp and Discord read its title without running the site. */
const modulePages = {
  name: 'module-pages',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const html = bundle['index.html'].source;
      const modules = SEMESTERS.flatMap((s) => s.units.flatMap((u) => u.courses.map((c) => ({ ...c, semester: s.number }))));
      for (const { code, title_fr, summary_fr, semester } of modules) {
        const title = escapeHtml(`${title_fr} · MIV Hub`);
        const text = `Semestre ${semester}. ${summary_fr ?? 'Cours, TD, TP et examens du module.'}`;
        const description = escapeHtml(text.length > 200 ? `${text.slice(0, text.lastIndexOf(' ', 199))}…` : text);
        this.emitFile({
          type: 'asset',
          fileName: `m/${code}/index.html`,
          source: html
            .replace(/<title>[^<]*/, () => `<title>${title}`)
            .replace(/(property="og:title" content=")[^"]*/, (_, start) => start + title)
            .replace(/((?:name="description"|property="og:description") content=")[^"]*/g, (_, start) => start + description),
        });
      }
    },
  },
};

export default defineConfig({
  plugins: [react(), commandPalette, pdfAssets, offline, modulePages],
  optimizeDeps: { esbuildOptions: { plugins: [commandPaletteDev] } },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/files': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
