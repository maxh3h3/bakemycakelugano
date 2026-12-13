import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq, isNull, or } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';

// POST /api/admin/emails/link
// Links all unlinked emails for a contact to a newly created order
export async function POST(request: NextRequest) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const { contact: rawContact, orderId } = await request.json();
  const contact = typeof rawContact === 'string' ? rawContact.toLowerCase() : '';
  if (!contact || !orderId) {
    return NextResponse.json({ error: 'contact and orderId required' }, { status: 400 });
  }

  // Update all unlinked, visible emails from/to this contact
  try {
    const linked = await db.update(order_emails)
      .set({ order_id: orderId })
      .where(and(or(eq(order_emails.from_email, contact), eq(order_emails.to_email, contact)), isNull(order_emails.order_id), isNull(order_emails.hidden_at)))
      .returning({ id: order_emails.id });
    return NextResponse.json({ linked: linked.length });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
