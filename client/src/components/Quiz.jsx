import { useState } from 'react';
import { RotateCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAiKey } from '../lib/aiKey.js';
import { useLang } from '../lib/i18n.jsx';
import { useStudent } from '../lib/student.jsx';
import { useBackClose } from '../lib/useBackClose.js';
import AiKey from './AiKey.jsx';
import Modal from './Modal.jsx';
import SignInGate from './SignInGate.jsx';

/** Questions and revision cards on one chapter, written by the student's own AI. */
export default function Quiz({ chapter, onClose }) {
  const { t, pick, lang } = useLang();
  const { student } = useStudent();
  const aiKey = useAiKey();
  const [quiz, setQuiz] = useState(null);
  const [tab, setTab] = useState('questions');
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useBackClose(true, onClose);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const { result } = await api.makeQuiz(chapter.id, lang);
      setQuiz(result);
      setAnswers({});
      setTab('questions');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const score = quiz?.questions.filter((q, i) => q.choices[answers[i]]?.right).length;

  return (
    <Modal title={t('quiz.title')} onClose={onClose}>
      <p className="mt-1 text-sm text-muted">{pick(chapter, 'title')}</p>
      <div className="mt-4">
        {!student ? (
          <SignInGate />
        ) : !aiKey ? (
          <AiKey />
        ) : (
          <>
            {quiz && !busy && (
              <>
                {quiz.cards.length > 0 && (
                  <div role="tablist" className="mb-4 flex gap-2">
                    {['questions', 'cards'].map((key) => (
                      <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`flex-1 ${tab === key ? 'btn-primary' : 'btn-ghost'}`}>
                        {t(`quiz.${key}`)}
                      </button>
                    ))}
                  </div>
                )}
                {tab === 'questions' ? (
                  <>
                    <ol className="space-y-6">
                      {quiz.questions.map((q, i) => (
                        <Question key={q.question} question={q} number={i + 1} picked={answers[i]} onPick={(n) => setAnswers((a) => ({ ...a, [i]: n }))} />
                      ))}
                    </ol>
                    {Object.keys(answers).length === quiz.questions.length && (
                      <p role="status" className="mt-6 text-lg font-semibold">
                        {t('quiz.score')} {score} / {quiz.questions.length}
                      </p>
                    )}
                  </>
                ) : (
                  <ul className="space-y-3">
                    {quiz.cards.map((c) => (
                      <li key={c.front}>
                        <details className="card p-4">
                          <summary className="cursor-pointer text-sm font-semibold">{c.front}</summary>
                          <p className="mt-2 text-sm leading-relaxed">{c.back}</p>
                        </details>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {busy ? (
              <p role="status" className="text-sm text-muted">{t('quiz.wait')}</p>
            ) : (
              <button type="button" onClick={create} className={`w-full ${quiz ? 'btn-ghost mt-6' : 'btn-primary'}`}>
                {quiz && <RotateCw className="h-4 w-4" strokeWidth={2} />}
                {t(quiz ? 'quiz.again' : 'quiz.start')}
              </button>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <p className="mt-3 text-xs text-muted">{t('quiz.note')}</p>
          </>
        )}
      </div>
    </Modal>
  );
}

function Question({ question, number, picked, onPick }) {
  const { t } = useLang();
  const done = picked !== undefined;
  const right = question.choices[picked]?.right;

  return (
    <li>
      <p className="text-sm font-semibold leading-snug">{number}. {question.question}</p>
      <ul className="mt-2 space-y-2">
        {question.choices.map((c, i) => (
          <li key={i}>
            <button
              type="button"
              disabled={done}
              onClick={() => onPick(i)}
              className={`w-full rounded-lg border-2 px-3 py-2 text-left text-sm transition ${
                done && c.right ? 'border-accent bg-accent-soft font-medium' : done && i === picked ? 'border-danger' : done ? 'border-hair text-muted' : 'border-hair hover:border-accent'
              }`}
            >
              {c.text}
            </button>
          </li>
        ))}
      </ul>
      {done && (
        <p role="status" className="mt-2 text-sm leading-relaxed text-muted">
          <strong className={right ? 'text-accent' : 'text-danger'}>{t(right ? 'quiz.right' : 'quiz.wrong')}</strong> {question.explanation}
        </p>
      )}
    </li>
  );
}
