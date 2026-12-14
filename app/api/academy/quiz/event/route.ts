// POST /api/academy/quiz/event: one anonymous funnel step (landing, start, a question, the email
// screen, submit). Sent with navigator.sendBeacon, so it arrives even when the tab is closing.
// Nothing personal: a random visit id from the device, the step, the time on it, the ad source.
import { NextRequest } from 'next/server';
import { db, academy_quiz_events } from '@/lib/db';
import { QUESTIONS, QUIZ_VERSION } from '@/lib/academy/quiz-content';

const EVENTS = new Set(['landing', 'start', 'question', 'email_view', 'submit']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const QUESTION_IDS = new Set(QUESTIONS.map((q) => q.id));
const MAX_MS = 60 * 60 * 1000;

const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\w\-.~ ]/g, '').trim().slice(0, 80) : '') || null;

export async function POST(request: NextRequest) {
  const done = new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try {
    // sendBeacon posts text/plain: read the text, not request.json().
    const text = await request.text();
    if (text.length > 2000) return done;
    body = JSON.parse(text);
  } catch {
    return done;
  }

  const event = String(body.event ?? '');
  const visitId = String(body.visit_id ?? '');
  if (!EVENTS.has(event) || !UUID_RE.test(visitId)) return done;

  const questionId = typeof body.question_id === 'string' && QUESTION_IDS.has(body.question_id as never) ? body.question_id : null;
  const step = Number.isInteger(body.step) && (body.step as number) >= 0 && (body.step as number) < QUESTIONS.length ? (body.step as number) : null;
  const ms = Number.isFinite(Number(body.ms)) ? Math.max(0, Math.min(MAX_MS, Math.round(Number(body.ms)))) : null;
  if (event === 'question' && (questionId === null || step === null)) return done;

  await db.insert(academy_quiz_events)
    .values({
      visit_id: visitId,
      event,
      step: event === 'question' ? step : null,
      question_id: event === 'question' ? questionId : null,
      ms: event === 'question' ? ms : null,
      quiz_version: QUIZ_VERSION,
      source: clean(body.source),
      campaign: clean(body.campaign),
    })
    .catch((e) => console.error('[academy-quiz] event insert failed', e));
  return done;
}
