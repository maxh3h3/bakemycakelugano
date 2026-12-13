// Cloudflare R2 (bucket bakemycake-files, EU): order photos and email attachments.
// The bucket is private: files are read through short-lived links signed here, on the server.
// What the database stores is the object key (e.g. "order-items/123.jpg"), never a URL.
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;

let client: S3Client | null = null;
function r2() {
  if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error('Missing R2 environment variables (R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
  }
  client ??= new S3Client({
    region: 'auto',
    endpoint: R2_ENDPOINT,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return client;
}

export async function putObject(key: string, body: Buffer | Uint8Array, contentType?: string) {
  await r2().send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: body, ContentType: contentType }));
  return key;
}

export async function deleteObject(key: string) {
  await r2().send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));
}

// A link that works for `seconds` (default 1 hour). Pass a filename to make browsers download it.
export async function signedUrl(key: string, { seconds = 3600, filename }: { seconds?: number; filename?: string } = {}) {
  return getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ...(filename ? { ResponseContentDisposition: `attachment; filename="${filename.replace(/"/g, '')}"` } : {}),
    }),
    { expiresIn: seconds },
  );
}

export async function getObjectBuffer(key: string) {
  const res = await r2().send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: key }));
  return Buffer.from(await res.Body!.transformToByteArray());
}

// The address the app stores and shows for an R2 file: same-origin, admin-only,
// never expires. app/api/files/[...key] turns it into a short-lived signed link.
const FILE_ROUTE = '/api/files/';
export const fileUrl = (key: string) => FILE_ROUTE + key.split('/').map(encodeURIComponent).join('/');
