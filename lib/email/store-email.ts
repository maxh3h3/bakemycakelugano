import { inArray } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';
import { isUniqueViolation } from '@/lib/db/errors';
import { sendTelegramMessage } from '@/lib/telegram/client';
import type { FetchedEmail } from './imap-client';

/** Which of these Message-IDs are already in order_emails. Throws on DB error. */
export async function knownMessageIds(messageIds: string[]): Promise<Set<string>> {
  const known = new Set<string>();
  for (let i = 0; i < messageIds.length; i += 100) {
    const rows = await db.select({ message_id: order_emails.message_id }).from(order_emails)
      .where(inArray(order_emails.message_id, messageIds.slice(i, i + 100)));
    for (const row of rows) if (row.message_id) known.add(row.message_id);
  }
  return known;
}

const NOTIFY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Stores one synced email (either half). Pings Telegram only for customer
 * emails from the last 24 h, so catch-ups and backfills stay quiet.
 */
export async function storeEmail(email: FetchedEmail): Promise<'stored' | 'duplicate' | 'error'> {
  try {
    await db.insert(order_emails).values({
      direction: email.direction,
      from_email: email.from,
      to_email: email.to,
      subject: email.subject,
      body_text: email.textBody,
      body_html: email.htmlBody,
      message_id: email.messageId,
      in_reply_to: email.inReplyTo,
      email_date: email.date.toISOString(),
      order_id: null,
      attachments: email.attachments ?? [],
    });
  } catch (error: any) {
    if (isUniqueViolation(error)) return 'duplicate';
    console.error('[store-email] Insert failed:', error?.cause?.message ?? error?.message);
    return 'error';
  }

  if (email.direction === 'inbound' && Date.now() - email.date.getTime() < NOTIFY_MAX_AGE_MS) {
    await sendTelegramMessage({
      text: `📧 <b>Новое письмо</b>\n👤 ${email.from}\n💬 ${email.subject}`,
      parse_mode: 'HTML',
    });
  }

  return 'stored';
}
