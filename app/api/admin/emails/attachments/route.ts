import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/auth/require-admin-role';
import { eq } from 'drizzle-orm';
import { db, order_emails } from '@/lib/db';
import { fileUrl, putObject } from '@/lib/storage/r2';
import { ImapFlow } from 'imapflow';
import type { AttachmentMeta } from '@/lib/email/imap-client';

function getImapClient() {
  return new ImapFlow({
    host: process.env.IMAP_HOST!,
    port: parseInt(process.env.IMAP_PORT || '993'),
    secure: true,
    auth: { user: process.env.IMAP_USER!, pass: process.env.IMAP_PASSWORD! },
    logger: false,
  });
}

// POST /api/admin/emails/attachments
// Body: { emailId }  — the order_emails.id UUID
export async function POST(request: NextRequest) {
  const auth = await requireAdminRole(['owner']);
  if (auth instanceof NextResponse) return auth;

  const { emailId } = await request.json();
  if (!emailId) return NextResponse.json({ error: 'emailId required' }, { status: 400 });

  // Load current attachment metadata
  const [emailRow] = await db.select({ id: order_emails.id, attachments: order_emails.attachments, direction: order_emails.direction })
    .from(order_emails).where(eq(order_emails.id, emailId)).limit(1);

  if (!emailRow) return NextResponse.json({ error: 'Email not found' }, { status: 404 });

  const metas = (emailRow.attachments || []) as AttachmentMeta[];
  const pending = metas.filter(a => !a.url);

  if (pending.length === 0) return NextResponse.json({ attachments: metas });

  // Connect to IMAP and download pending attachments
  const client = getImapClient();
  await client.connect();

  const updated = [...metas];

  try {
    // Attachment uids belong to the folder the email was synced from.
    const folder = emailRow.direction === 'outbound' ? 'Sent' : 'INBOX';
    const lock = await client.getMailboxLock(folder);
    try {
      for (const att of pending) {
        try {
          const buf = await client.download(`${att.uid}`, att.part, { uid: true });
          if (!buf?.content) continue;

          const chunks: Buffer[] = [];
          for await (const chunk of buf.content) chunks.push(chunk as Buffer);
          const fileBuffer = Buffer.concat(chunks);

          // Sanitize filename
          const safeName = att.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const key = `email-attachments/${emailId}/${safeName}`;
          await putObject(key, fileBuffer, att.contentType);

          const idx = updated.findIndex(a => a.part === att.part && a.uid === att.uid);
          if (idx !== -1) updated[idx] = { ...updated[idx], url: fileUrl(key) };

          console.log(`[attachments] Uploaded ${att.name} → ${key}`);
        } catch (err) {
          console.error(`[attachments] Failed to download ${att.name}:`, err);
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }

  // Persist updated attachment URLs
  await db.update(order_emails).set({ attachments: updated }).where(eq(order_emails.id, emailId));

  return NextResponse.json({ attachments: updated });
}
