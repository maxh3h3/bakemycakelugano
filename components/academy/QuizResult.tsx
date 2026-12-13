'use client';

// The result as shown after the email step (the same report is emailed by the API route).
import Image from 'next/image';
import { PLAN_UI, REPORT_UI } from '@/lib/academy/quiz-content';
import type { QuizReport } from '@/lib/academy/quiz-engine';

type ShownReport = Omit<QuizReport, 'record'>;

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#9A6E65]">{children}</p>
);
const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-[#49362F]/10 bg-white p-5 ${className}`}>{children}</div>
);
const Ticks = ({ items }: { items: string[] }) => (
  <ul className="mt-3 space-y-2">{items.map((t) => <li key={t} className="flex gap-3 text-[15px] leading-snug"><span className="text-[#B88B82]" aria-hidden>✓</span>{t}</li>)}</ul>
);

export default function QuizResult({ report: r, email, emailStatus, onRestart }: {
  report: ShownReport; email: string; emailStatus: string; onRestart: () => void;
}) {
  return (
    <main className="mx-auto max-w-2xl space-y-10 px-5 pb-20 pt-6">
      <p role="status" className="rounded-2xl bg-[#F3E6E1] px-4 py-3 text-[14px] leading-snug">
        {emailStatus === 'sent' ? REPORT_UI.emailSent(email) : REPORT_UI.emailNotSent}
      </p>

      <section className="overflow-hidden rounded-[26px] border border-[#49362F]/10 bg-white shadow-lg shadow-[#49362F]/10">
        <div className="bg-[#E8D2CC] px-6 py-8 text-center">
          <Eyebrow>{REPORT_UI.scoreEyebrow}</Eyebrow>
          <h1 className="mt-2 font-heading text-6xl">{REPORT_UI.scoreOf(r.score.correct, r.score.total)}</h1>
          <p className="mt-3 font-heading text-2xl">{r.profile.name}</p>
        </div>
        <div className="space-y-6 p-6">
          <p className="text-[16px] leading-relaxed">{r.profile.description}</p>
          <div>
            <Eyebrow>{REPORT_UI.level}</Eyebrow>
            <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label={r.level.label}>
              {r.level.of.map((l, i) => (
                <li key={l}>
                  <div className={`h-1.5 rounded-full ${i <= r.level.index ? 'bg-[#B88B82]' : 'bg-[#F3E6E1]'}`} />
                  <span className={`mt-1.5 block text-[12px] leading-tight ${i === r.level.index ? 'font-semibold' : 'text-[#7A665E]'}`}>{l}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <Eyebrow>{REPORT_UI.goal}</Eyebrow>
            <p className="mt-1 font-heading text-xl">{r.goal}</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-heading text-3xl">{REPORT_UI.areas}</h2>
        <Card className="mt-4 divide-y divide-[#49362F]/10 py-1">
          {r.areas.map((a) => (
            <div key={a.key} className="flex items-center justify-between gap-4 py-3">
              <span className="text-[15px]">{a.label}</span>
              <span className="flex items-center gap-3">
                <span className="flex gap-1" aria-hidden>
                  {Array.from({ length: a.of }, (_, i) => <i key={i} className={`h-2.5 w-2.5 rounded-full ${i < a.right ? 'bg-[#B88B82]' : 'bg-[#F3E6E1]'}`} />)}
                </span>
                <span className={`font-heading text-lg ${a.right === a.of ? '' : 'text-[#9A6E65]'}`}>{a.value}</span>
              </span>
            </div>
          ))}
        </Card>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Card><Eyebrow>{REPORT_UI.strengths}</Eyebrow><Ticks items={r.strengths} /></Card>
          {r.opportunities.length > 0 && <Card><Eyebrow>{REPORT_UI.opportunities}</Eyebrow><Ticks items={r.opportunities} /></Card>}
        </div>
      </section>

      <section>
        <h2 className="font-heading text-3xl">{REPORT_UI.review}</h2>
        {r.review.length === 0 ? (
          <Card className="mt-4"><p className="text-[15px]">{REPORT_UI.reviewNone}</p></Card>
        ) : (
          <div className="mt-4 space-y-3">
            {r.review.map((q) => (
              <Card key={q.id} className="flex gap-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                  <Image src={q.image} alt="" fill sizes="80px" className="object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="font-heading text-[17px] leading-snug">{q.title}</p>
                  <p className="mt-2 text-[14px] text-[#9A6E65]"><span className="line-through decoration-[#9A6E65]/50">{q.yours}</span></p>
                  <p className="mt-1 text-[14px] font-semibold text-emerald-700">✓ {q.right}</p>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#5f4c45]">{q.explain}</p>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-heading text-3xl">{REPORT_UI.nextSteps}</h2>
        <ol className="mt-4 space-y-3">
          {r.nextSteps.map((t, i) => (
            <li key={t} className="flex gap-4 rounded-2xl border border-[#49362F]/10 bg-white p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8D2CC] font-heading text-lg">{i + 1}</span>
              <p className="text-[15px] leading-relaxed">{t}</p>
            </li>
          ))}
        </ol>
        <Card className="mt-3 border-none bg-[#F3E6E1]"><Eyebrow>{REPORT_UI.exercise}</Eyebrow><p className="mt-2 text-[15px] leading-relaxed">{r.exercise}</p></Card>
        <Card className="mt-3 border-none bg-[#F3E6E1]"><Eyebrow>{REPORT_UI.why}</Eyebrow><p className="mt-2 text-[15px] leading-relaxed">{r.why}</p></Card>
      </section>

      <section>
        <h2 className="font-heading text-3xl">{r.plan.title}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#7A665E]">{r.plan.intro}</p>
        <ol className="mt-4 space-y-3">
          {r.plan.weeks.map((w) => (
            <li key={w.number} className="rounded-2xl border border-l-4 border-[#49362F]/10 border-l-[#B88B82] bg-white p-5">
              <Eyebrow>{w.label}</Eyebrow>
              <h3 className="mt-1 font-heading text-2xl">{w.title}</h3>
              <p className="mt-2 text-[15px]"><span className="font-medium">{PLAN_UI.objective}:</span> {w.objective}</p>
              <p className="mt-1 text-[13px] text-[#7A665E]">{w.time}</p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed marker:text-[#9A6E65]">
                {w.exercises.map((x) => <li key={x}>{x}</li>)}
              </ol>
              <p className="mt-3 rounded-xl bg-[#F3E6E1] px-4 py-2.5 text-[14px]"><span className="font-medium">{PLAN_UI.outcome}:</span> {w.outcome}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[14px] italic text-[#7A665E]">{r.plan.outro}</p>
      </section>

      <section className="overflow-hidden rounded-[26px] bg-[#49362F] text-white md:grid md:grid-cols-[1fr_200px]">
        <div className="p-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E8D2CC]">{REPORT_UI.academyTitle}</p>
          <p className="mt-3 text-[15px] leading-relaxed">{REPORT_UI.academy}</p>
        </div>
        <div className="relative h-44 md:h-auto">
          <Image src="/images/academy/school-masterclass.jpg" alt="Una masterclass nel laboratorio di Bake My Cake" fill sizes="(min-width: 768px) 200px, 100vw" className="object-cover" />
        </div>
      </section>

      <footer className="space-y-4 text-center">
        <p className="text-[13px] italic text-[#7A665E]">{REPORT_UI.notice}</p>
        <p className="font-heading text-2xl italic">{REPORT_UI.closing[0]}</p>
        <p className="text-[15px] text-[#7A665E]">{REPORT_UI.closing[1]}<br />{REPORT_UI.closing[2]}</p>
        <button onClick={onRestart} className="rounded-full px-6 py-3 text-[15px] text-[#7A665E] underline underline-offset-4 hover:text-[#49362F]">{REPORT_UI.restart}</button>
      </footer>
    </main>
  );
}
