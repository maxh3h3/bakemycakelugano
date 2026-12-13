'use client';

// The Academy quiz: landing → 8 knowledge questions (photo, answer, explanation) → 5 questions
// about the person → email → result. Progress is kept on the device, so a reload or a closed
// Instagram browser picks up where the person left off.
import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  QUESTIONS, KNOWLEDGE, LETTERS, LANDING, QUIZ_UI, EMAIL_UI, PRIVACY, QUIZ_VERSION,
  type KnowledgeQuestion,
} from '@/lib/academy/quiz-content';
import { isAnswered, isComplete, type Answers, type QuizReport } from '@/lib/academy/quiz-engine';
import QuizResult from './QuizResult';

type Screen = 'landing' | 'quiz' | 'email' | 'result';
type ShownReport = Omit<QuizReport, 'record'>;

interface Progress {
  version: string;
  screen: Screen;
  step: number;
  answers: Answers;
  startedAt: number | null;
  tracking: Record<string, string>;
  result: { report: ShownReport; email: string; emailStatus: string } | null;
}

const STORAGE_KEY = 'bmc.academyQuiz';
const TRACKING_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'source'];
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

const fresh = (tracking: Record<string, string> = {}): Progress => ({
  version: QUIZ_VERSION, screen: 'landing', step: 0, answers: {}, startedAt: null, tracking, result: null,
});

function readTracking() {
  const params = new URLSearchParams(window.location.search);
  return Object.fromEntries(TRACKING_KEYS.map((k) => [k, params.get(k) ?? '']).filter(([, v]) => v));
}

function track(kind: 'track' | 'trackCustom', name: string, params: Record<string, unknown> = {}) {
  try { window.fbq?.(kind, name, params); } catch { /* the pixel is optional */ }
}

export default function QuizApp({ locale }: { locale: string }) {
  const [state, setState] = useState<Progress>(() => fresh());
  const [loaded, setLoaded] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  // Load saved progress once on the device (never during server rendering).
  useEffect(() => {
    let saved: Progress | null = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { /* unreadable: start over */ }
    const incoming = readTracking();
    if (saved && saved.version === QUIZ_VERSION) {
      setState({ ...saved, tracking: saved.screen === 'landing' && Object.keys(incoming).length ? incoming : saved.tracking });
    } else {
      setState(fresh(incoming));
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
  }, [state, loaded]);

  const update = (patch: Partial<Progress>) => setState((s) => ({ ...s, ...patch }));
  const goTo = (patch: Partial<Progress>) => {
    update(patch);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }));
  };

  const start = () => {
    if (!state.startedAt) track('trackCustom', 'AcademyQuizStart');
    goTo({ screen: 'quiz', step: 0, startedAt: state.startedAt ?? Date.now() });
  };
  const restart = () => goTo({ ...fresh(state.tracking) });

  if (!loaded) return <div className="min-h-screen" aria-busy="true" />;

  return (
    <div ref={top} className="min-h-screen scroll-mt-0 bg-[#FAF7F2]/90 text-[#49362F]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-5">
        <Link href={`/${locale}`} className="flex items-center gap-2" aria-label="Bake My Cake, torna al sito">
          <Image src="/images/icons/bmk_logo.png" alt="" width={36} height={36} className="rounded-full" />
          <span className="text-[11px] font-medium uppercase tracking-[0.28em]">{LANDING.brand}</span>
        </Link>
      </header>

      {state.screen === 'landing' && <Landing onStart={start} />}
      {state.screen === 'quiz' && <Quiz state={state} update={update} goTo={goTo} />}
      {state.screen === 'email' && (
        <EmailStep
          state={state}
          locale={locale}
          onBack={() => goTo({ screen: 'quiz', step: QUESTIONS.length - 1 })}
          onDone={(result) => { track('track', 'Lead', { content_name: 'academy_quiz' }); goTo({ screen: 'result', result }); }}
        />
      )}
      {state.screen === 'result' && state.result && (
        <QuizResult report={state.result.report} email={state.result.email} emailStatus={state.result.emailStatus} onRestart={restart} />
      )}
    </div>
  );
}

// ---------- landing ----------

function Landing({ onStart }: { onStart: () => void }) {
  return (
    <main className="mx-auto grid max-w-5xl gap-8 px-5 pb-16 pt-8 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-14">
      <div>
        <h1 className="font-heading text-4xl leading-[1.08] md:text-6xl">{LANDING.headline}</h1>
        <p className="mt-5 text-[17px] leading-relaxed text-[#7A665E]">{LANDING.subtitle}</p>
        <ul className="mt-6 space-y-2.5">
          {LANDING.benefits.map((b) => (
            <li key={b} className="flex gap-3 text-[15px]"><span className="text-[#B88B82]" aria-hidden>✓</span>{b}</li>
          ))}
        </ul>
        <button onClick={onStart} className="mt-8 w-full rounded-full bg-[#49362F] px-8 py-4 text-base font-medium text-white shadow-lg shadow-[#49362F]/20 transition hover:bg-[#5d463d] md:w-auto">
          {LANDING.cta}
        </button>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#7A665E]">
          {LANDING.trust.map((t) => <li key={t}>· {t}</li>)}
        </ul>
      </div>
      <figure className="relative">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] shadow-xl shadow-[#49362F]/15">
          <Image src={LANDING.hero.src} alt={LANDING.hero.alt} fill priority sizes="(min-width: 768px) 420px, 100vw" className="object-cover" />
        </div>
        <figcaption className="mt-3 text-center text-[13px] italic text-[#7A665E]">{LANDING.hero.caption}</figcaption>
      </figure>
      <section className="md:col-span-2">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-[#9A6E65]">{LANDING.galleryCaption}</p>
        <div className="grid grid-cols-3 gap-3">
          {LANDING.gallery.map((g) => (
            <div key={g.src} className="relative aspect-[3/4] overflow-hidden rounded-2xl">
              <Image src={g.src} alt={g.alt} fill sizes="(min-width: 768px) 320px, 33vw" className="object-cover" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

// ---------- questions ----------

function Quiz({ state, update, goTo }: { state: Progress; update: (p: Partial<Progress>) => void; goTo: (p: Partial<Progress>) => void }) {
  const total = QUESTIONS.length;
  const index = Math.min(state.step, total - 1);
  const q = QUESTIONS[index];
  const value = state.answers[q.id];
  const answered = isAnswered(q, value);
  const knowledge = q.kind === 'knowledge' ? (q as KnowledgeQuestion) : null;
  const feedback = useRef<HTMLDivElement>(null);
  const next = QUESTIONS[index + 1];

  const rightSoFar = useMemo(
    () => KNOWLEDGE.filter((k) => state.answers[k.id] === k.correct).length,
    [state.answers],
  );
  const doneSoFar = KNOWLEDGE.filter((k) => state.answers[k.id]).length;

  const advance = () => {
    if (index < total - 1) goTo({ step: index + 1 });
    else if (isComplete(state.answers)) goTo({ screen: 'email' });
  };

  const choose = (letter: string) => {
    if (knowledge) {
      // The first answer counts: once given, it is locked and explained.
      if (answered) return;
      update({ answers: { ...state.answers, [q.id]: letter } });
      setTimeout(() => feedback.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      return;
    }
    const first = !answered;
    const answers = { ...state.answers, [q.id]: letter };
    update({ answers });
    // A first pick on a profile question moves on by itself.
    if (first) setTimeout(() => {
      if (index < total - 1) goTo({ step: index + 1, answers });
      else if (isComplete(answers)) goTo({ screen: 'email', answers });
    }, 350);
  };

  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-6">
      <div className="h-1.5 overflow-hidden rounded-full bg-[#F3E6E1]" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={index + 1}>
        <div className="h-full rounded-full bg-[#B88B82] transition-all duration-500" style={{ width: `${((index + (answered ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <div className="mt-3 flex items-baseline justify-between text-[13px] text-[#7A665E]">
        <span>{QUIZ_UI.counter(index + 1, total)}</span>
        {doneSoFar > 0 && <span>{QUIZ_UI.score(rightSoFar, doneSoFar)}</span>}
      </div>

      {knowledge && (
        <figure className="mt-5">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-[#F3E6E1] shadow-lg shadow-[#49362F]/10">
            <Image key={knowledge.image} src={knowledge.image} alt={knowledge.imageAlt} fill priority sizes="(min-width: 672px) 640px, 100vw" className="object-cover" />
          </div>
          <figcaption className="mt-2 text-center text-[12px] italic text-[#7A665E]">{knowledge.caption}</figcaption>
        </figure>
      )}
      {/* The next photo loads while this question is read. */}
      {next?.kind === 'knowledge' && (
        <div className="hidden" aria-hidden><Image src={next.image} alt="" width={640} height={480} sizes="(min-width: 672px) 640px, 100vw" loading="eager" /></div>
      )}

      {q.kind === 'profile' && q.intro && <p className="mt-8 text-[13px] font-medium uppercase tracking-[0.2em] text-[#9A6E65]">{q.intro}</p>}
      <h2 className={`font-heading text-[26px] leading-tight md:text-[32px] ${knowledge ? 'mt-5' : 'mt-3'}`}>{q.title}</h2>

      <div className="mt-5 space-y-2.5" role="radiogroup" aria-label={q.title}>
        {q.answers.map((text, i) => {
          const letter = LETTERS[i];
          const picked = value === letter;
          let look = 'border-[#49362F]/15 bg-white hover:border-[#B88B82]';
          let mark = letter.toLowerCase();
          if (knowledge && answered) {
            if (letter === knowledge.correct) { look = 'border-emerald-500 bg-emerald-50'; mark = '✓'; }
            else if (picked) { look = 'border-red-300 bg-red-50'; mark = '✕'; }
            else look = 'border-[#49362F]/10 bg-white/60 opacity-60';
          } else if (picked) {
            look = 'border-[#49362F] bg-[#F3E6E1]';
          }
          return (
            <button
              key={letter}
              role="radio"
              aria-checked={picked}
              disabled={!!knowledge && answered}
              onClick={() => choose(letter)}
              className={`flex w-full items-start gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] leading-snug transition disabled:cursor-default ${look}`}
            >
              <span className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-[12px] opacity-70">{mark}</span>
              <span>{text}</span>
            </button>
          );
        })}
      </div>

      {knowledge && answered && (
        <div ref={feedback} role="status" className="mt-5 rounded-2xl border border-[#49362F]/10 bg-white p-5 shadow-sm">
          <p className={`font-heading text-xl ${value === knowledge.correct ? 'text-emerald-700' : 'text-[#9A6E65]'}`}>
            {value === knowledge.correct ? QUIZ_UI.right : QUIZ_UI.wrong}
          </p>
          {value !== knowledge.correct && (
            <p className="mt-1 text-[14px] font-medium">{QUIZ_UI.rightAnswer} {knowledge.answers[LETTERS.indexOf(knowledge.correct)]}</p>
          )}
          <p className="mt-2 text-[15px] leading-relaxed text-[#5f4c45]">{knowledge.explain}</p>
        </div>
      )}

      <nav className="mt-7 flex items-center justify-between gap-3">
        <button
          onClick={() => (index === 0 ? goTo({ screen: 'landing' }) : goTo({ step: index - 1 }))}
          className="rounded-full px-5 py-3 text-[15px] text-[#7A665E] hover:text-[#49362F]"
        >
          {QUIZ_UI.back}
        </button>
        {(knowledge || answered) && (
          <button
            onClick={advance}
            disabled={!answered}
            className="rounded-full bg-[#49362F] px-8 py-3.5 text-[15px] font-medium text-white transition hover:bg-[#5d463d] disabled:opacity-30"
          >
            {index === total - 1 ? QUIZ_UI.finish : QUIZ_UI.next}
          </button>
        )}
      </nav>
    </main>
  );
}

// ---------- email ----------

function EmailStep({ state, locale, onBack, onDone }: {
  state: Progress;
  locale: string;
  onBack: () => void;
  onDone: (result: NonNullable<Progress['result']>) => void;
}) {
  const [email, setEmail] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const address = email.trim().toLowerCase();
    if (!EMAIL_RE.test(address)) return setError(EMAIL_UI.invalid);
    if (!privacy) return setError(EMAIL_UI.privacyRequired);
    setError('');
    setSending(true);
    try {
      const response = await fetch('/api/academy/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: address, privacy, marketing, website, answers: state.answers, locale, tracking: state.tracking,
          seconds: state.startedAt ? (Date.now() - state.startedAt) / 1000 : null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.report) {
        setError(data.error === 'invalid_email' ? EMAIL_UI.invalid : EMAIL_UI.failed);
        return;
      }
      onDone({ report: data.report, email: address, emailStatus: data.emailStatus });
    } catch {
      setError(EMAIL_UI.failed);
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-6">
      <div className="relative mx-auto aspect-[16/10] overflow-hidden rounded-[22px] shadow-lg shadow-[#49362F]/10">
        <Image src={EMAIL_UI.image.src} alt={EMAIL_UI.image.alt} fill sizes="(min-width: 576px) 540px, 100vw" className="object-cover object-[50%_60%]" />
      </div>
      <h2 className="mt-7 font-heading text-3xl md:text-4xl">{EMAIL_UI.title}</h2>
      <p className="mt-3 text-[16px] leading-relaxed text-[#7A665E]">{EMAIL_UI.text}</p>
      <div className="mt-5 rounded-2xl bg-white/80 p-5">
        <p className="text-[12px] font-medium uppercase tracking-[0.2em] text-[#9A6E65]">{EMAIL_UI.listTitle}</p>
        <ul className="mt-3 space-y-2">
          {EMAIL_UI.list.map((t) => <li key={t} className="flex gap-3 text-[15px]"><span className="text-[#B88B82]" aria-hidden>✓</span>{t}</li>)}
        </ul>
      </div>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <label className="block">
          <span className="text-[14px] font-medium">{EMAIL_UI.label}</span>
          <input
            type="email" inputMode="email" autoComplete="email" required maxLength={254}
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder={EMAIL_UI.placeholder}
            className="mt-1.5 w-full rounded-xl border-2 border-[#49362F]/15 bg-white px-4 py-3.5 text-[16px] outline-none focus:border-[#B88B82]"
          />
        </label>
        {/* Hidden from people, filled by bots. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden />
        <label className="flex gap-3 text-[14px] leading-snug">
          <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#49362F]" />
          <span>
            {EMAIL_UI.privacyBefore}
            <button type="button" onClick={() => setShowPrivacy(true)} className="underline decoration-[#B88B82] underline-offset-2">{EMAIL_UI.privacyLink}</button>
            {EMAIL_UI.privacyAfter}
          </span>
        </label>
        <label className="flex gap-3 text-[14px] leading-snug">
          <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#49362F]" />
          <span>{EMAIL_UI.marketing}</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>}
        <button type="submit" disabled={sending} className="w-full rounded-full bg-[#49362F] px-8 py-4 text-base font-medium text-white transition hover:bg-[#5d463d] disabled:opacity-60">
          {sending ? EMAIL_UI.sending : EMAIL_UI.cta}
        </button>
      </form>
      <button onClick={onBack} className="mt-4 w-full py-2 text-[15px] text-[#7A665E] hover:text-[#49362F]">{QUIZ_UI.back}</button>

      {showPrivacy && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 md:items-center" onClick={() => setShowPrivacy(false)}>
          <div role="dialog" aria-modal="true" aria-label={PRIVACY.title} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading text-2xl">{PRIVACY.title}</h3>
            <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-[#5f4c45]">{PRIVACY.body.map((p) => <p key={p}>{p}</p>)}</div>
            <button onClick={() => setShowPrivacy(false)} className="mt-6 w-full rounded-full bg-[#49362F] py-3.5 text-white">{PRIVACY.close}</button>
          </div>
        </div>
      )}
    </main>
  );
}
