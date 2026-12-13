import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { and, eq, isNull, or } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';

// DELETE /api/admin/emails/thread/delete?contact=email@addr
export async function DELETE(request: NextRequest) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const contact = request.nextUrl.searchParams.get('contact')?.toLowerCase();
  if (!contact) return NextResponse.json({ error: 'contact param required' }, { status: 400 });

  // Hide, don't delete: the mailbox sync dedups on the stored rows, so a
  // removed row would be re-imported from INBOX/Sent on the next poll.
  try {
    await db.update(order_emails)
      .set({ hidden_at: new Date().toISOString() })
      .where(and(or(eq(order_emails.from_email, contact), eq(order_emails.to_email, contact)), isNull(order_emails.hidden_at)));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
