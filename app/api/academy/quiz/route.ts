// POST /api/academy/quiz: the participant's answers + email → stored result + report email.
// The report is rebuilt here from the raw answers; the browser's own score is never trusted.
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, academy_quiz_results } from '@/lib/db';
import { resend, emailConfig } from '@/lib/resend/client';
import { sendTelegramMessage } from '@/lib/telegram/client';
import { buildReport, isComplete, type Answers } from '@/lib/academy/quiz-engine';
import { renderQuizEmail } from '@/lib/academy/quiz-email';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { QUIZ_VERSION, PRIVACY_NOTICE_VERSION, QUESTIONS, RECIPE_PDF } from '@/lib/academy/quiz-content';

// The recipe PDF, read once per server process. If it can't be read the email still goes out,
// without the attachment, and the next request tries again.
let recipePdf: Promise<Buffer> | null = null;
async function recipeAttachment() {
  recipePdf ??= readFile(path.join(process.cwd(), RECIPE_PDF.path));
  try {
    return [{ filename: RECIPE_PDF.filename, content: await recipePdf }];
  } catch (error) {
    recipePdf = null;
    console.error('[academy-quiz] recipe PDF missing, sending without it', error);
    return [];
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRACKING_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'source'];

const clean = (v: unknown) => String(v ?? '').replace(/[^\w\-.~ ]/g, '').trim().slice(0, 120);
const escHtml = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  // Honeypot: a hidden field people never fill. Bots get a quiet success and nothing is stored.
  if (body.website) return NextResponse.json({ ok: true, emailStatus: 'skipped' });

  const email = String(body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
  if (body.privacy !== true) return NextResponse.json({ error: 'privacy_required' }, { status: 400 });

  // Keep only known question ids with a single-letter value.
  const raw = (body.answers ?? {}) as Record<string, unknown>;
  const answers: Answers = Object.fromEntries(
    QUESTIONS.map((q) => [q.id, typeof raw[q.id] === 'string' ? (raw[q.id] as string).slice(0, 1) : '']),
  );
  if (!isComplete(answers)) return NextResponse.json({ error: 'incomplete' }, { status: 400 });

  const report = buildReport(answers);
  const { record, ...shown } = report;
  const marketing = body.marketing === true;
  const trackingIn = (body.tracking ?? {}) as Record<string, unknown>;
  const tracking = Object.fromEntries(TRACKING_KEYS.map((k) => [k, clean(trackingIn[k])]).filter(([, v]) => v));
  const seconds = Number.isFinite(Number(body.seconds)) ? Math.max(0, Math.min(86400, Math.round(Number(body.seconds)))) : null;

  // A failed insert must not cost the visitor their result: log it and go on.
  const row = await db.insert(academy_quiz_results)
    .values({
      email,
      marketing_consent: marketing,
      privacy_ack_at: new Date().toISOString(),
      privacy_notice_version: PRIVACY_NOTICE_VERSION,
      quiz_version: QUIZ_VERSION,
      answers,
      score: record.score,
      level: record.level,
      profile: record.profile,
      goal: record.goal,
      country: record.country,
      weakest_area: record.weakest_area,
      lead_qualification: record.lead_qualification,
      report: shown,
      seconds_taken: seconds,
      tracking,
      locale: clean(body.locale) || null,
      visit_id: UUID_RE.test(String(body.visit_id ?? '')) ? String(body.visit_id) : null,
    })
    .returning({ id: academy_quiz_results.id })
    .then(([r]) => r, (insertError) => {
      console.error('[academy-quiz] insert failed', insertError);
      return null;
    });

  // Send the report. QUIZ_EMAIL_DRY_RUN=1 (local testing) stores the row but sends nothing.
  let emailStatus: 'sent' | 'failed' | 'skipped' = 'skipped';
  let emailError: string | null = null;
  let messageId: string | null = null;
  if (process.env.QUIZ_EMAIL_DRY_RUN !== '1') {
    try {
      const message = renderQuizEmail(report);
      const { data, error } = await resend.emails.send({
        from: `Bake My Cake Academy <${emailConfig.from}>`,
        to: [email],
        replyTo: 'info@bakemycakelugano.ch',
        subject: message.subject,
        html: message.html,
        text: message.text,
        attachments: await recipeAttachment(),
        tags: [{ name: 'source', value: 'academy_quiz' }],
      });
      if (error || !data?.id) {
        emailStatus = 'failed';
        emailError = String(error?.message ?? 'no message id').slice(0, 300);
      } else {
        emailStatus = 'sent';
        messageId = data.id;
      }
    } catch (error) {
      emailStatus = 'failed';
      emailError = String((error as Error)?.message ?? error).slice(0, 300);
    }
  }

  if (emailStatus === 'failed') console.error('[academy-quiz] email failed', emailError);

  if (row?.id) {
    await db.update(academy_quiz_results)
      .set({ email_status: emailStatus, email_error: emailError, resend_message_id: messageId })
      .where(eq(academy_quiz_results.id, row.id))
      .catch((e) => console.error('[academy-quiz] status update failed', e));
  }

  // A short ping to the owner, in Russian like the other notifications.
  sendTelegramMessage({
    parse_mode: 'HTML',
    text: [
      '🎓 <b>Тест Academy</b>',
      `${escHtml(email)} · ${record.score}/${report.score.total} · ${escHtml(record.profile)}`,
      `Цель: ${escHtml(record.goal)} · ${escHtml(record.country)} · лид: ${record.lead_qualification}`,
      `Печёт: ${escHtml(record.baking_frequency)} · результат: ${escHtml(record.result_consistency)}`,
      `3 месяца: ${escHtml(record.learning_intent)}`,
      `Рассылка: ${marketing ? 'да' : 'нет'} · письмо: ${emailStatus}`,
    ].join('\n'),
  }).catch(() => {});

  // The answers go by email only: the page gets the report without them.
  const { review: _emailOnly, ...onPage } = shown;
  return NextResponse.json({ ok: true, emailStatus, saved: Boolean(row), report: onPage });
}
