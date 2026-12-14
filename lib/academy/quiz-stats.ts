// Numbers for /admin/academy: the funnel (how many visits reach each step), the time spent on each
// question, results per ad source, and the leads. Funnel and times count the current quiz version
// only, because older versions had other questions.
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { QUESTIONS, QUIZ_VERSION, LETTERS } from '@/lib/academy/quiz-content';

export const PERIODS = { '7': 7, '30': 30, '90': 90, all: null } as const;
export type PeriodKey = keyof typeof PERIODS;

export function sinceFor(period: PeriodKey): string {
  const days = PERIODS[period];
  return days === null ? '1970-01-01T00:00:00Z' : new Date(Date.now() - days * 86400_000).toISOString();
}

const num = (v: unknown) => Number(v ?? 0);
const SOURCE_SQL = sql`coalesce(nullif(tracking->>'utm_source', ''), nullif(tracking->>'source', ''), '(direct)')`;

export interface FunnelStep { key: string; label: string; visits: number; dropPct: number | null; medianSec: number | null }

export async function quizStats(since: string) {
  const counts = await db.execute(sql`
    select event, step, count(distinct visit_id) as visits
    from academy_quiz_events
    where quiz_version = ${QUIZ_VERSION} and created_at >= ${since}::timestamptz
    group by event, step`);
  const visitsAt = (event: string, step: number | null = null) =>
    num(counts.find((r) => r.event === event && (step === null ? r.step === null : num(r.step) === step))?.visits);

  // First pass through each question per visit; the median of those times.
  const times = await db.execute(sql`
    select step, percentile_cont(0.5) within group (order by ms) as median_ms
    from (
      select distinct on (visit_id, step) step, ms
      from academy_quiz_events
      where event = 'question' and quiz_version = ${QUIZ_VERSION} and created_at >= ${since}::timestamptz
      order by visit_id, step, created_at
    ) first_pass
    group by step`);
  const medianAt = (step: number) => {
    const row = times.find((r) => num(r.step) === step);
    return row ? Math.round(num(row.median_ms) / 100) / 10 : null;
  };

  const steps: Omit<FunnelStep, 'dropPct'>[] = [
    { key: 'landing', label: 'Открыли страницу', visits: visitsAt('landing'), medianSec: null },
    { key: 'start', label: 'Начали тест', visits: visitsAt('start'), medianSec: null },
    ...QUESTIONS.map((q, i) => ({
      key: q.id, label: `${i + 1}. ${q.title}`, visits: visitsAt('question', i), medianSec: medianAt(i),
    })),
    { key: 'email_view', label: 'Дошли до email', visits: visitsAt('email_view'), medianSec: null },
    { key: 'submit', label: 'Отправили email', visits: visitsAt('submit'), medianSec: null },
  ];
  const funnel: FunnelStep[] = steps.map((s, i) => {
    const before = i > 0 ? steps[i - 1].visits : 0;
    return { ...s, dropPct: i > 0 && before > 0 ? Math.round(((before - s.visits) / before) * 100) : null };
  });

  const bySourceEvents = await db.execute(sql`
    select coalesce(source, '(direct)') as source,
      count(distinct visit_id) filter (where event = 'landing') as landed,
      count(distinct visit_id) filter (where event = 'start') as started,
      count(distinct visit_id) filter (where event = 'submit') as finished
    from academy_quiz_events
    where quiz_version = ${QUIZ_VERSION} and created_at >= ${since}::timestamptz
    group by 1`);
  const bySourceLeads = await db.execute(sql`
    select ${SOURCE_SQL} as source, count(*) as leads,
      count(*) filter (where lead_qualification = 'High') as high
    from academy_quiz_results where created_at >= ${since}::timestamptz group by 1`);
  const names = new Set([...bySourceEvents.map((r) => String(r.source)), ...bySourceLeads.map((r) => String(r.source))]);
  const sources = [...names].map((source) => {
    const e = bySourceEvents.find((r) => r.source === source);
    const l = bySourceLeads.find((r) => r.source === source);
    return { source, landed: num(e?.landed), started: num(e?.started), finished: num(e?.finished), leads: num(l?.leads), high: num(l?.high) };
  }).sort((a, b) => b.landed - a.landed || b.leads - a.leads);

  const [totals] = await db.execute(sql`
    select count(*) as leads,
      count(*) filter (where lead_qualification = 'High') as high,
      percentile_cont(0.5) within group (order by seconds_taken) as median_seconds
    from academy_quiz_results where created_at >= ${since}::timestamptz`);

  return {
    funnel,
    sources,
    totals: {
      visits: funnel[0].visits,
      started: funnel[1].visits,
      finished: funnel[funnel.length - 1].visits,
      leads: num(totals?.leads),
      high: num(totals?.high),
      medianSeconds: totals?.median_seconds == null ? null : Math.round(num(totals.median_seconds)),
    },
  };
}

const answerText = (id: string, letter: unknown) => {
  const q = QUESTIONS.find((x) => x.id === id);
  const i = LETTERS.indexOf(String(letter ?? '') as never);
  return q && i >= 0 ? q.answers[i].replace(/\.$/, '') : '';
};

export interface LeadRow {
  created_at: string; email: string; score: number; level: string; lead: string; goal: string;
  intent: string; frequency: string; country: string; source: string; campaign: string;
  seconds: number | null; email_status: string; marketing: boolean;
}

export async function quizLeads(since: string, limit = 500): Promise<LeadRow[]> {
  const rows = await db.execute(sql`
    select created_at, email, score, level, lead_qualification, goal, answers, ${SOURCE_SQL} as source,
      coalesce(tracking->>'utm_campaign', '') as campaign, seconds_taken, email_status, marketing_consent
    from academy_quiz_results where created_at >= ${since}::timestamptz
    order by created_at desc limit ${limit}`);
  return rows.map((r) => {
    const a = (r.answers ?? {}) as Record<string, string>;
    return {
      created_at: String(r.created_at),
      email: String(r.email),
      score: num(r.score),
      level: String(r.level),
      lead: String(r.lead_qualification),
      goal: answerText('primary_goal', a.primary_goal) || String(r.goal),
      intent: answerText('learning_intent', a.learning_intent),
      frequency: answerText('baking_frequency', a.baking_frequency),
      country: answerText('country', a.country),
      source: String(r.source),
      campaign: String(r.campaign),
      seconds: r.seconds_taken == null ? null : num(r.seconds_taken),
      email_status: String(r.email_status),
      marketing: Boolean(r.marketing_consent),
    };
  });
}
