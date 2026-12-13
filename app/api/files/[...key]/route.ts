import { NextRequest, NextResponse } from 'next/server';
import { validateSession } from '@/lib/auth/session';
import { signedUrl } from '@/lib/storage/r2';

// GET /api/files/<key> — an R2 file for a signed-in admin (any role).
// The bucket is private; redirect to a link signed for 5 minutes.
// ?download=1 makes the browser save it under its own name.
const ALLOWED_PREFIXES = ['order-items/', 'email-attachments/'];

export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  if (!(await validateSession())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { key: parts } = await params;
  const key = parts.map(decodeURIComponent).join('/');
  if (!ALLOWED_PREFIXES.some((p) => key.startsWith(p)) || key.split('/').includes('..')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const download = request.nextUrl.searchParams.get('download') === '1';
  const url = await signedUrl(key, { seconds: 300, filename: download ? key.split('/').pop() : undefined });
  return NextResponse.redirect(url, {
    status: 302,
    headers: { 'Cache-Control': 'private, max-age=240' },
  });
}
