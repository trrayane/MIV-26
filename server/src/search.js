import { extractText } from 'unpdf';
import { sql } from './db.js';

const ACCENT = /[´`¨ˆ˜¸]/; // old LaTeX files write é as "e´" or "´ e"
const KEPT = /[\p{L}\p{N}+#]/u;

/**
 * Text reduced to what matters when searching: no case, accent or punctuation, so that
 * "Union-Find", "union find" and "UNION–FIND" are the same. `at` gives each character's place in the original.
 */
export function fold(text) {
  let out = '';
  const at = [];
  let i = 0;
  let afterAccent = false;
  for (const char of text) {
    if (ACCENT.test(char)) afterAccent = true;
    else if (!(afterAccent && /\s/.test(char))) {
      afterAccent = false;
      for (const c of char.normalize('NFKD').toLowerCase()) {
        if (/\p{M}/u.test(c)) continue;
        const kept = KEPT.test(c) ? c : ' ';
        if (kept === ' ' && (!out || out.endsWith(' '))) continue;
        out += kept;
        for (let k = 0; k < kept.length; k++) at.push(i);
      }
    }
    i += char.length;
  }
  return { text: out.trimEnd(), at };
}

const MARKS = { '´': '\u0301', '`': '\u0300', '¨': '\u0308', 'ˆ': '\u0302', '¸': '\u0327' };

/** Old LaTeX files give "complexit´e": puts such accents back on their letter, for the excerpts. */
export const joinAccents = (text) =>
  text.replace(/(?<=\p{L})([´`¨ˆ¸])(\p{L})/gu, (pair, accent, letter) => {
    const joined = (letter.replace('ı', 'i') + MARKS[accent]).normalize('NFC');
    return joined.length === 1 ? joined : pair;
  });

/** The passage around the match, as [before, match, after]. */
export function excerpt(content, needle) {
  const { text, at } = fold(content);
  const words = [needle, ...needle.split(' ').sort((a, b) => b.length - a.length)];
  const found = words.find((w) => ` ${text}`.includes(` ${w}`));
  if (!found) return [content.slice(0, 160), '', ''];
  const from = ` ${text}`.indexOf(` ${found}`);
  const to = from + found.length;
  const start = from > 60 ? at[text.indexOf(' ', from - 60) + 1] : 0;
  const cut = text.lastIndexOf(' ', to + 100);
  const end = to + 100 < text.length && cut >= to ? at[cut] : content.length;
  const matchEnd = at[to - 1] + 1;
  return [content.slice(start, at[from]), content.slice(at[from], matchEnd), content.slice(matchEnd, end)];
}

const isPdf = (url) => /^https?:\/\/[^?]+\.pdf(\?|$)/i.test(url);

/** Reads a PDF page by page and stores its text. Scanned documents have none: text_pages stays at 0. */
export async function indexResource({ id, url }, buffer) {
  if (!isPdf(url)) return;
  if (!buffer) {
    const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
    if (!res.ok) throw new Error(`${res.status} on ${url}`);
    buffer = await res.arrayBuffer();
  }
  let pages = [];
  try {
    ({ text: pages } = await extractText(new Uint8Array(buffer), { mergePages: false }));
  } catch (err) {
    console.error('unreadable pdf:', url, err.message);
  }
  const rows = pages
    .map((text, i) => ({ page: i + 1, content: joinAccents(text.replace(/[\s\0]+/g, ' ').toWellFormed().trim()) }))
    .filter((r) => r.content)
    .map((r) => ({ ...r, folded: fold(r.content).text }));
  await sql`DELETE FROM resource_pages WHERE resource_id = ${id}`;
  await sql`
    INSERT INTO resource_pages (resource_id, page, content, folded)
    SELECT ${id}::int, page, content, folded
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(page int, content text, folded text)
    ON CONFLICT DO NOTHING`;
  await sql`UPDATE resources SET text_pages = ${rows.length} WHERE id = ${id}`;
}

/** Same, for routes where the document is already saved: a failure only delays its indexing. */
export const tryIndex = (resource, buffer) =>
  indexResource(resource, buffer).catch((err) => console.error('index error:', err.message));

/** Reads the next few documents not indexed yet; returns the last id handled, or null when none is left. */
export async function indexNext(after) {
  const rows = await sql`
    SELECT id, url FROM resources
     WHERE text_pages IS NULL AND url ~* '^https?://[^?]+\\.pdf(\\?|$)' AND id > ${after}
     ORDER BY id LIMIT 3`;
  await Promise.all(rows.map((r) => tryIndex(r)));
  return rows.at(-1)?.id ?? null;
}

export async function searchPages(query) {
  const needle = fold(query.slice(0, 100)).text;
  if (needle.length < 3) return [];
  // Matches the start of words: "np" must not find "input". fold() leaves no % _ or \ to escape.
  const words = needle.split(' ').map((w) => `% ${w}%`);
  const phrase = `% ${needle}%`;
  // shortcut: reads every page, fine up to some 20 000; add a pg_trgm index beyond that
  const rows = await sql`
    SELECT * FROM (
      SELECT p.resource_id, p.page, p.content, r.label, c.code AS course_code,
             ' ' || p.folded LIKE ${phrase} AS exact,
             length(p.folded) - length(replace(p.folded, ${needle}, '')) AS hits,
             row_number() OVER (
               PARTITION BY p.resource_id
               ORDER BY ' ' || p.folded LIKE ${phrase} DESC,
                        length(p.folded) - length(replace(p.folded, ${needle}, '')) DESC, p.page
             ) AS rank
        FROM resource_pages p
        JOIN resources r ON r.id = p.resource_id
        JOIN courses c ON c.id = r.course_id
        JOIN units u ON u.id = c.unit_id
        JOIN semesters s ON s.id = u.semester_id
       WHERE s.visible = 1 AND ' ' || p.folded LIKE ALL(${words}::text[])
    ) found
     WHERE rank <= 2
     ORDER BY exact DESC, hits DESC, resource_id, page
     LIMIT 12`;
  return rows.map(({ resource_id, page, label, course_code, content }) => ({
    resource_id,
    page,
    label,
    course_code,
    excerpt: excerpt(content, needle),
  }));
}
