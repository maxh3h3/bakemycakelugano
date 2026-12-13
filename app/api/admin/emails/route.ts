import { NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { asc, desc, isNull } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';
import { contactInfo } from '@/lib/email/contacts';
import type { EmailThreadSummary } from '@/lib/email/types';

const BAKERY_EMAIL = (process.env.BAKERY_OWNER_EMAIL || 'info@bakemycakelugano.ch').toLowerCase();

// GET /api/admin/emails — one summary per contact, newest first
export async function GET() {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  let data;
  try {
    data = await db.select({
      direction: order_emails.direction, from_email: order_emails.from_email, to_email: order_emails.to_email,
      subject: order_emails.subject, body_text: order_emails.body_text, email_date: order_emails.email_date,
      order_id: order_emails.order_id,
    }).from(order_emails)
      .where(isNull(order_emails.hidden_at))
      .orderBy(desc(order_emails.email_date), asc(order_emails.id));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }

  const threads = new Map<string, EmailThreadSummary>();
  const linkedOrderIds = new Map<string, string[]>();

  for (const email of data) {
    const contact = (email.direction === 'inbound' ? email.from_email : email.to_email)?.toLowerCase();
    if (!contact || contact === BAKERY_EMAIL) continue;

    if (email.order_id) {
      const ids = linkedOrderIds.get(contact) ?? [];
      if (!ids.includes(email.order_id)) linkedOrderIds.set(contact, [...ids, email.order_id]);
    }

    const existing = threads.get(contact);
    if (!existing) {
      threads.set(contact, {
        contact,
        name: null,
        latestSubject: email.subject || '(без темы)',
        latestDate: email.email_date ?? '',
        latestDirection: email.direction,
        awaitingReply: email.direction === 'inbound',
        preview: (email.body_text || '').slice(0, 140).replace(/\s+/g, ' ').trim(),
        count: 1,
        order: null,
        orderCount: 0,
      });
    } else {
      existing.count++;
    }
  }

  try {
    const info = await contactInfo([...threads.keys()], { linkedOrderIds });
    for (const t of threads.values()) {
      const c = info.get(t.contact);
      t.name = c?.name ?? null;
      t.order = c?.orders[0] ?? null;
      t.orderCount = c?.orders.length ?? 0;
    }
  } catch (e) {
    // The list still works without names and orders.
    console.error('[emails] contact lookup failed:', e);
  }

  return NextResponse.json({ threads: [...threads.values()] });
}
