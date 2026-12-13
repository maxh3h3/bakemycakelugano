/**
 * Copy Supabase storage files to R2 under the same layout: <bucket>/<path>.
 * Reads the object list from out/storage-objects.raw (export.sh) and the files
 * from Supabase's public URLs. Files already in R2 are skipped, so re-running
 * only copies what is new.
 *
 * usage (R2_* vars set, e.g. from .env.local):
 *   npx tsx scripts/railway-cutover/copy-files.ts [--limit N]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

const SUPABASE_PUBLIC = 'https://xzbdbssysodzecebvtjv.supabase.co/storage/v1/object/public/';
const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error('R2_* variables missing');
const r2 = new S3Client({ region: 'auto', endpoint: R2_ENDPOINT, credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY } });

const limitArg = process.argv.indexOf('--limit');
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity;

const raw = readFileSync(join(__dirname, 'out', 'storage-objects.raw'), 'utf8');
const objects: { bucket: string; name: string; type: string | null }[] = JSON.parse(JSON.parse(raw.slice(raw.indexOf('{'))).rows[0].j);

async function exists(key: string) {
  try { await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key })); return true; }
  catch (e: any) { if (e?.$metadata?.httpStatusCode === 404) return false; throw e; }
}

async function main() {
  let copied = 0, skipped = 0, failed = 0, bytes = 0;
  for (const o of objects.slice(0, limit)) {
    const key = `${o.bucket}/${o.name}`;
    if (await exists(key)) { skipped++; continue; }
    const url = SUPABASE_PUBLIC + key.split('/').map(encodeURIComponent).join('/');
    const res = await fetch(url);
    if (!res.ok) { console.error(`FAIL ${res.status} ${key}`); failed++; continue; }
    const body = Buffer.from(await res.arrayBuffer());
    await r2.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: body, ContentType: o.type ?? res.headers.get('content-type') ?? undefined }));
    copied++; bytes += body.length;
    if (copied % 50 === 0) console.log(`… ${copied} copied`);
  }
  console.log(`listed ${objects.length}, copied ${copied} (${(bytes / 1e6).toFixed(1)} MB), already there ${skipped}, failed ${failed}`);
  process.exit(failed ? 1 : 0);
}
main();
