/**
 * R2 object key layout: homes/{homeId}/docs/{documentId}/{filename}
 * The filename segment is preserved so signed URLs (if added later) surface
 * the original filename on download.
 */
export function buildStorageKey(homeId: string, documentId: string, filename: string): string {
  const safeName = filename.replace(/[^\w.-]/g, "_");
  return `homes/${homeId}/docs/${documentId}/${safeName}`;
}

export async function uploadToR2(
  bucket: R2Bucket,
  key: string,
  body: ReadableStream | ArrayBuffer | Blob,
  contentType: string,
): Promise<void> {
  await bucket.put(key, body, { httpMetadata: { contentType } });
}

export async function streamFromR2(
  bucket: R2Bucket,
  key: string,
): Promise<{ body: ReadableStream; contentType: string; size: number } | null> {
  const obj = await bucket.get(key);
  if (!obj) return null;
  return {
    body: obj.body,
    contentType: obj.httpMetadata?.contentType ?? "application/octet-stream",
    size: obj.size,
  };
}

export async function deleteFromR2(bucket: R2Bucket, key: string): Promise<void> {
  await bucket.delete(key);
}
