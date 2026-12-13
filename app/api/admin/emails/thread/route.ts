import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';
import { contactInfo } from '@/lib/email/contacts';
import type { EmailThreadDetail } from '@/lib/email/types';

// GET /api/admin/emails/thread?contact=email@addr
// The conversation plus every order of the client behind the address.
export async function GET(request: NextRequest) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const contact = request.nextUrl.searchParams.get('contact')?.toLowerCase();
  if (!contact) return NextResponse.json({ error: 'contact param required' }, { status: 400 });

  let emails;
  try {
    emails = await db.select({
      id: order_emails.id, direction: order_emails.direction, from_email: order_emails.from_email,
      to_email: order_emails.to_email, subject: order_emails.subject, body_text: order_emails.body_text,
      body_html: order_emails.body_html, message_id: order_emails.message_id, in_reply_to: order_emails.in_reply_to,
      email_date: order_emails.email_date, order_id: order_emails.order_id, attachments: order_emails.attachments,
    }).from(order_emails)
      .where(and(or(eq(order_emails.from_email, contact), eq(order_emails.to_email, contact)), isNull(order_emails.hidden_at)))
      .orderBy(asc(order_emails.email_date));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }

  const linked = [...new Set(emails.map((e) => e.order_id).filter(Boolean))] as string[];

  let info = { name: null as string | null, orders: [] as EmailThreadDetail['orders'] };
  try {
    info = (await contactInfo([contact], { linkedOrderIds: new Map([[contact, linked]]), withItems: true })).get(contact) ?? info;
  } catch (e) {
    console.error('[emails/thread] contact lookup failed:', e);
  }

  const body: EmailThreadDetail = {
    emails: emails.map((e) => ({ ...e, email_date: e.email_date ?? '' })),
    orders: info.orders,
    contact,
    name: info.name,
  };
  return NextResponse.json(body);
}
