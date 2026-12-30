import { checkAi, complete, failure, readFiles, refused } from './providers.js';

const MODEL = 'gemini-flash-latest';
const MAX_TOTAL_BYTES = 15 * 1024 * 1024; // stay under Gemini's 20MB inline request limit
const MAX_FILES = 12;
const MAX_OUTPUT_TOKENS = 5000;

const CATEGORY_PRIORITY = { cour: 0, td: 1, tp: 2, exams: 3 };

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
};

function extFromUrl(url) {
  const clean = url.split('?')[0];
  const dot = clean.lastIndexOf('.');
  return dot === -1 ? '' : clean.slice(dot).toLowerCase();
}

/** Blob URLs look like …/s1/ALGC/cour/file-xxxx.pdf — pull the category segment for ordering. */
function categoryFromUrl(url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 2];
  } catch {
    return undefined;
  }
}

/**
 * Fetches the course's document files (from Blob), ordered cour > td > tp > exams,
 * capped in count and total size. Returns [{ url, mimeType, buffer }].
 */
async function collectCourseFiles(files) {
  const candidates = (files || [])
    .map((r) => ({ url: r.url, mimeType: MIME_BY_EXT[extFromUrl(r.url)], category: categoryFromUrl(r.url) }))
    .filter((f) => f.mimeType)
    .sort((a, b) => (CATEGORY_PRIORITY[a.category] ?? 9) - (CATEGORY_PRIORITY[b.category] ?? 9));

  const picked = [];
  let total = 0;
  for (const c of candidates) {
    if (picked.length >= MAX_FILES) break;
    try {
      const res = await fetch(c.url);
      if (!res.ok) continue;
      const buffer = Buffer.from(await res.arrayBuffer());
      if (total + buffer.length > MAX_TOTAL_BYTES) continue;
      picked.push({ url: c.url, mimeType: c.mimeType, buffer });
      total += buffer.length;
    } catch {
      /* skip unreachable file */
    }
  }
  return picked;
}

async function callGemini(body, key) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  if (res.ok) return res.json();
  throw await refused(res, { provider: 'gemini', key });
}

/* ---------------------------------------------------------- File API cache
 * Uploading a PDF's body on every question is the slow part. The Gemini File
 * API lets us upload each file ONCE per key (a key cannot read files uploaded
 * with another one, so the cache is keyed by API key + Blob URL) and reuse a small
 * "fileUri" reference afterwards — near-instant on later questions.
 */
const fileCache = new Map(); // `${apiKey} ${url}` -> { uri, mimeType, expireAt }

async function uploadToFileApi(url, buffer, mimeType, apiKey) {
  const boundary = `miv-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const displayName = decodeURIComponent(url.split('/').pop().split('?')[0]);
  const metadata = JSON.stringify({ file: { displayName } });

  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`),
    buffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const res = await fetch(`https://generativelanguage.googleapis.com/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'multipart',
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`File API upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const { file } = await res.json();
  return file;
}

async function getCachedFileRef(file, apiKey) {
  const cacheKey = `${apiKey} ${file.url}`;
  const cached = fileCache.get(cacheKey);
  if (cached && cached.expireAt > Date.now() + 5 * 60 * 1000) return cached;
  const uploaded = await uploadToFileApi(file.url, file.buffer, file.mimeType, apiKey);
  const entry = {
    uri: uploaded.uri,
    mimeType: uploaded.mimeType || file.mimeType,
    expireAt: uploaded.expirationTime ? Date.parse(uploaded.expirationTime) : Date.now() + 47 * 60 * 60 * 1000,
  };
  for (const [k, v] of fileCache) if (v.expireAt < Date.now()) fileCache.delete(k);
  fileCache.set(cacheKey, entry);
  return entry;
}

async function buildFileDataParts(files, apiKey) {
  const parts = [];
  for (const f of files) {
    const ref = await getCachedFileRef(f, apiKey);
    parts.push({ fileData: { mimeType: ref.mimeType, fileUri: ref.uri } });
  }
  return { parts, usedCount: parts.length };
}

function buildInlineParts(files) {
  const parts = files.map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.buffer.toString('base64') } }));
  return { parts, usedCount: parts.length };
}

function buildInstructions({ course, chapters, question, lang, usedCount }) {
  const title = lang === 'en' ? course.title_en : course.title_fr;
  const chapterList = chapters.map((c) => (lang === 'en' ? c.title_en : c.title_fr)).join(', ');
  return `Tu es l'assistant pédagogique du module "${title}" (${course.code}) du Master Informatique Visuelle (USTHB).
Chapitres du programme : ${chapterList || 'non précisés'}.
${usedCount > 0 ? `Des documents du cours (PDF) sont joints : utilise-les en priorité pour répondre.` : "Aucun document n'a pu être joint pour ce module ; réponds avec tes connaissances générales sur le sujet."}
Réponds en ${lang === 'en' ? 'anglais' : 'français'}, sur un ton professionnel et posé, comme un enseignant s'adressant à un étudiant de master. Si la question sort du cadre du module, dis-le poliment puis réponds quand même du mieux possible.
N'utilise aucune mise en forme markdown (pas d'astérisques, pas de **gras**, pas de listes à puces avec -, pas de dièses #). Écris en texte brut, en phrases complètes et bien construites, organisées en paragraphes si besoin.

Question de l'étudiant : ${question}`;
}

function extractAnswer(data) {
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? null;
}

/** One-shot prompt whose answer is code: returns it without the ``` fences. */
async function generateCode(prompt, ai, image) {
  checkAi(ai);
  let answer;
  if (ai.provider === 'gemini') {
    const parts = [...(image ? [{ inlineData: { mimeType: 'image/jpeg', data: image } }] : []), { text: prompt }];
    const data = await callGemini(
      { contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.4, maxOutputTokens: 16000 } },
      ai.key
    );
    answer = extractAnswer(data)?.trim();
  } else {
    answer = await complete(ai, prompt, image);
  }
  if (!answer) throw failure('empty_response');
  return answer.match(/```\w*\n([\s\S]*?)```/)?.[1].trim() ?? answer;
}

export const textToMermaid = (prompt, ai) =>
  generateCode(
    `Convert this request into one valid Mermaid diagram (prefer flowchart; sequenceDiagram or classDiagram when they fit better). Put double quotes around labels with special characters. Keep the language of the request for labels. Answer with the Mermaid code only.

Request: ${prompt}`,
    ai
  );

export const wireframeToHtml = ({ image, texts, theme }, ai) =>
  generateCode(
    `Turn this wireframe into one self-contained, responsive HTML file (inline CSS and JS, ${theme} theme). Annotations outside the drawn UI are instructions, not content. Answer with the HTML only.

Text found in the wireframe:
${texts}`,
    ai,
    image
  );

/** Sends the course files with a prompt; `instruct(usedCount)` writes it once the readable files are known. */
async function askWithFiles({ files, ai, instruct, config }) {
  checkAi(ai);

  const courseFiles = await collectCourseFiles(files);

  if (ai.provider !== 'gemini') {
    const { text, usedCount } = await readFiles(courseFiles, ai.provider);
    const instructions = instruct(usedCount);
    const answer = await complete(ai, text ? `Documents du cours :\n\n${text}\n\n${instructions}` : instructions);
    if (!answer) throw failure('empty_response');
    return { answer, usedFiles: usedCount };
  }

  const { key } = ai;
  const send = async ({ parts, usedCount }) => {
    const data = await callGemini(
      {
        contents: [{ role: 'user', parts: [...parts, { text: instruct(usedCount) }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: MAX_OUTPUT_TOKENS, ...config },
      },
      key
    );
    return { answer: extractAnswer(data), usedFiles: usedCount };
  };

  // Fast path: cached File API refs, tiny request payload.
  try {
    const result = await send(await buildFileDataParts(courseFiles, key));
    if (result.answer) return result;
  } catch (err) {
    if (err.code === 'bad_key' || err.code === 'quota') throw err;
    // otherwise fall through to the slower, more resilient inline path below
  }

  // Fallback: inline base64.
  const result = await send(buildInlineParts(courseFiles));
  if (!result.answer) throw failure('empty_response');
  return result;
}

export const askAssistant = ({ course, chapters, files, question, lang, ai }) =>
  askWithFiles({
    files,
    ai,
    instruct: (usedCount) => buildInstructions({ course, chapters, question, lang, usedCount }),
  });

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const list = (v) => (Array.isArray(v) ? v : []);

/** Reads the AI's quiz, keeping only complete questions and cards. */
export function parseQuiz(answer) {
  let data;
  try {
    data = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
  } catch {
    throw failure('empty_response', 'quiz is not JSON');
  }
  const questions = list(data.questions)
    .filter((q) => isText(q?.question) && list(q.choices).length > 1 && q.choices.every(isText) && isText(q.choices[q.answer]))
    .map(({ question, choices, answer: right, explanation }) => ({
      question,
      // Shuffled: AIs tend to put the right answer in the same place.
      choices: choices
        .map((text, i) => ({ text, right: i === right, order: Math.random() }))
        .sort((a, b) => a.order - b.order)
        .map(({ text, right: isRight }) => ({ text, right: isRight })),
      explanation: isText(explanation) ? explanation : '',
    }));
  const cards = list(data.cards)
    .filter((c) => isText(c?.front) && isText(c.back))
    .map(({ front, back }) => ({ front, back }));
  if (!questions.length) throw failure('empty_response', 'quiz has no usable question');
  return { questions, cards };
}

export async function makeQuiz({ course, chapter, files, lang, ai }) {
  const en = lang === 'en';
  const { answer } = await askWithFiles({
    files,
    ai,
    config: { maxOutputTokens: 16000, responseMimeType: 'application/json' },
    instruct: (usedCount) => `Tu prépares un étudiant à l'examen du module "${en ? course.title_en : course.title_fr}" (${course.code}) du Master Informatique Visuelle (USTHB).
Écris 8 questions à choix multiples et 8 fiches de révision portant uniquement sur le chapitre "${en ? chapter.title_en : chapter.title_fr}".
${usedCount > 0 ? 'Des documents du module sont joints : appuie-toi sur les passages qui traitent de ce chapitre.' : "Aucun document n'est joint : utilise tes connaissances sur ce sujet."}
Chaque question a 4 choix, dont un seul est juste ; les autres sont plausibles. L'explication tient en une ou deux phrases et ne cite pas les choix par leur numéro ou leur lettre.
Écris en ${en ? 'anglais' : 'français'}, en texte brut : ni markdown, ni LaTeX.
Réponds uniquement avec ce JSON, où "answer" est la position du bon choix, de 0 à 3 :
{"questions":[{"question":"","choices":["","","",""],"answer":0,"explanation":""}],"cards":[{"front":"notion ou question courte","back":"réponse en une à trois phrases"}]}`,
  });
  return parseQuiz(answer);
}
