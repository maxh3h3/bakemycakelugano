import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, order_emails, orders } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const { orderId } = await params;

  try {
    const [emails, order] = await Promise.all([
      db.select({
        id: order_emails.id, direction: order_emails.direction, from_email: order_emails.from_email,
        to_email: order_emails.to_email, subject: order_emails.subject, body_text: order_emails.body_text,
        body_html: order_emails.body_html, message_id: order_emails.message_id, in_reply_to: order_emails.in_reply_to,
        email_date: order_emails.email_date, created_at: order_emails.created_at,
      }).from(order_emails)
        .where(and(eq(order_emails.order_id, orderId), isNull(order_emails.hidden_at)))
        .orderBy(sql`${order_emails.email_date} asc nulls last`),
      db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { order_items: true, clients: true } }),
    ]);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 500 });
    return NextResponse.json({ emails, order });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
