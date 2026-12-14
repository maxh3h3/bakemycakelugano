// GET /api/admin/academy/export?period=30: the quiz leads as CSV (owner only).
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { PERIODS, sinceFor, quizLeads, type PeriodKey } from '@/lib/academy/quiz-stats';

const cell = (v: unknown) => {
  const s = String(v ?? '');
  // Quote everything; a leading = + - @ would run as a formula in Excel.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const raw = request.nextUrl.searchParams.get('period') ?? '30';
  const period: PeriodKey = raw in PERIODS ? (raw as PeriodKey) : '30';
  const leads = await quizLeads(sinceFor(period), 10000);

  const header = ['date', 'email', 'lead', 'score', 'level', 'goal', 'three_months', 'baking_frequency', 'country',
    'source', 'campaign', 'seconds', 'email_status', 'marketing_consent'];
  const lines = leads.map((l) => [l.created_at, l.email, l.lead, l.score, l.level, l.goal, l.intent, l.frequency, l.country,
    l.source, l.campaign, l.seconds ?? '', l.email_status, l.marketing ? 'yes' : 'no'].map(cell).join(','));
  const csv = '﻿' + [header.join(','), ...lines].join('\r\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="academy-quiz-leads-${period}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
