import Link from 'next/link';
import { redirect } from 'next/navigation';
import { validateSession, getUserRole } from '@/lib/auth/session';
import AdminHeader from '@/components/admin/AdminHeader';
import { PERIODS, sinceFor, quizStats, quizLeads, type PeriodKey } from '@/lib/academy/quiz-stats';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const PERIOD_LABELS: Record<PeriodKey, string> = { '7': '7 дней', '30': '30 дней', '90': '90 дней', all: 'Всё время' };
const LEAD_STYLE: Record<string, string> = {
  High: 'bg-emerald-100 text-emerald-800', Medium: 'bg-amber-100 text-amber-800', Low: 'bg-cream-200 text-charcoal-700',
};

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—');
const mmss = (s: number | null) => (s === null ? '—' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const short = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default async function AdminAcademyPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  // Owner-only page
  if (!(await validateSession())) redirect('/admin/login');
  const role = await getUserRole();
  if (role === 'cook') redirect('/admin/production');
  else if (role !== 'owner') redirect('/admin/delivery');

  const { period: raw } = await searchParams;
  const period: PeriodKey = raw && raw in PERIODS ? (raw as PeriodKey) : '30';
  const since = sinceFor(period);
  const [{ funnel, sources, totals }, leads] = await Promise.all([quizStats(since), quizLeads(since, 200)]);
  const top = Math.max(1, funnel[0].visits, funnel[1].visits);
  const slowest = Math.max(0, ...funnel.map((s) => s.medianSec ?? 0));

  const cards = [
    { label: 'Открыли страницу', value: String(totals.visits) },
    { label: 'Начали тест', value: String(totals.started), sub: `${pct(totals.started, totals.visits)} от открывших` },
    { label: 'Дошли до конца', value: String(totals.finished), sub: `${pct(totals.finished, totals.started)} от начавших` },
    { label: 'Лиды · High', value: `${totals.leads} · ${totals.high}`, sub: `${pct(totals.high, totals.leads)} — High` },
    { label: 'Время на тест (медиана)', value: mmss(totals.medianSeconds) },
  ];

  return (
    <div className="min-h-screen bg-cream-50">
      <AdminHeader role={role} />
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-4xl font-heading font-bold text-brown-500 mb-2">Academy — тест</h1>
              <p className="text-charcoal-700">
                Сколько людей доходит до каждого шага, где уходят и сколько думают над каждым вопросом.
                Воронка и время — только текущая версия теста.
              </p>
            </div>
            <nav className="flex gap-1 rounded-full bg-white p-1 shadow-sm">
              {(Object.keys(PERIODS) as PeriodKey[]).map((p) => (
                <Link key={p} href={`/admin/academy?period=${p}`}
                  className={`rounded-full px-4 py-1.5 text-sm ${p === period ? 'bg-brown-500 text-white' : 'text-charcoal-700 hover:bg-cream-100'}`}>
                  {PERIOD_LABELS[p]}
                </Link>
              ))}
            </nav>
          </div>

          <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {cards.map((c) => (
              <div key={c.label} className="rounded-xl bg-white p-4 shadow-sm">
                <p className="text-xs text-charcoal-500">{c.label}</p>
                <p className="mt-1 text-2xl font-semibold text-brown-500">{c.value}</p>
                {c.sub && <p className="mt-0.5 text-xs text-charcoal-500">{c.sub}</p>}
              </div>
            ))}
          </section>

          <section className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="text-xl font-heading font-bold text-brown-500">Воронка</h2>
            <p className="mb-4 text-sm text-charcoal-500">Уникальные посетители на каждом шаге. «Ушли» — сколько потеряли по сравнению с предыдущим шагом. Время — медиана, за сколько отвечают на вопрос.</p>
            <div className="space-y-1.5">
              {funnel.map((s) => (
                <div key={s.key} className="grid grid-cols-[minmax(0,1fr)_56px_64px_56px] items-center gap-3 text-sm md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_56px_64px_56px]">
                  <span className="truncate text-charcoal-700" title={s.label}>{short(s.label)}</span>
                  <span className="hidden h-5 overflow-hidden rounded bg-cream-100 md:block">
                    <span className="block h-full rounded bg-brown-400" style={{ width: `${(s.visits / top) * 100}%` }} />
                  </span>
                  <span className="text-right font-medium tabular-nums">{s.visits}</span>
                  <span className={`text-right tabular-nums ${s.dropPct !== null && s.dropPct >= 15 ? 'font-semibold text-red-600' : 'text-charcoal-500'}`}>
                    {s.dropPct ? `−${s.dropPct}%` : ''}
                  </span>
                  <span className={`text-right tabular-nums ${s.medianSec !== null && s.medianSec === slowest && slowest > 0 ? 'font-semibold text-amber-700' : 'text-charcoal-500'}`}>
                    {s.medianSec === null ? '' : `${s.medianSec} с`}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-charcoal-500">Колонки: посетители · ушли · время. Красным — шаг, где уходят 15% и больше; жёлтым — самый долгий вопрос.</p>
          </section>

          <section className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-xl font-heading font-bold text-brown-500">По источникам</h2>
            {sources.length === 0 ? <p className="text-sm text-charcoal-500">Пока нет данных.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-charcoal-500">
                    <tr><th className="py-2 pr-4 font-normal">Источник (utm_source)</th><th className="py-2 pr-4 text-right font-normal">Открыли</th><th className="py-2 pr-4 text-right font-normal">Начали</th><th className="py-2 pr-4 text-right font-normal">Дошли до конца</th><th className="py-2 pr-4 text-right font-normal">Лиды</th><th className="py-2 text-right font-normal">High</th></tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {sources.map((s) => (
                      <tr key={s.source}>
                        <td className="py-2 pr-4">{s.source}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{s.landed}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{s.started} <span className="text-charcoal-500">{pct(s.started, s.landed)}</span></td>
                        <td className="py-2 pr-4 text-right tabular-nums">{s.finished} <span className="text-charcoal-500">{pct(s.finished, s.started)}</span></td>
                        <td className="py-2 pr-4 text-right tabular-nums">{s.leads}</td>
                        <td className="py-2 text-right tabular-nums">{s.high} <span className="text-charcoal-500">{pct(s.high, s.leads)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-xl font-heading font-bold text-brown-500">Лиды ({leads.length})</h2>
              <a href={`/api/admin/academy/export?period=${period}`} className="rounded-full border border-brown-400 px-4 py-1.5 text-sm text-brown-500 hover:bg-cream-100">Скачать CSV</a>
            </div>
            {leads.length === 0 ? <p className="text-sm text-charcoal-500">Пока никто не прошёл тест за этот период.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-charcoal-500">
                    <tr>
                      <th className="py-2 pr-3 font-normal">Дата</th><th className="py-2 pr-3 font-normal">Email</th><th className="py-2 pr-3 font-normal">Лид</th>
                      <th className="py-2 pr-3 font-normal">Балл</th><th className="py-2 pr-3 font-normal">Цель</th><th className="py-2 pr-3 font-normal">3 месяца</th>
                      <th className="py-2 pr-3 font-normal">Источник</th><th className="py-2 pr-3 text-right font-normal">Время</th><th className="py-2 font-normal">Письмо</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200 align-top">
                    {leads.map((l) => (
                      <tr key={`${l.created_at}-${l.email}`}>
                        <td className="whitespace-nowrap py-2 pr-3 text-charcoal-500">{new Date(l.created_at).toLocaleString('ru-RU', { timeZone: 'Europe/Zurich', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="py-2 pr-3">{l.email}{l.marketing && <span className="ml-1 text-xs text-emerald-700" title="Согласие на рассылку">✉︎</span>}</td>
                        <td className="py-2 pr-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${LEAD_STYLE[l.lead] ?? ''}`}>{l.lead}</span></td>
                        <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{l.score}/8</td>
                        <td className="py-2 pr-3 text-charcoal-700">{short(l.goal, 40)}</td>
                        <td className="py-2 pr-3 text-charcoal-700">{short(l.intent, 40)}</td>
                        <td className="py-2 pr-3 text-charcoal-500">{l.source}{l.campaign && ` · ${l.campaign}`}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{mmss(l.seconds)}</td>
                        <td className={`py-2 ${l.email_status === 'sent' ? 'text-emerald-700' : 'text-red-600'}`}>{l.email_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
