/**
 * Upload safety helpers — server-side mime allowlist, magic-byte validation,
 * and content-disposition selection for files served back to users.
 *
 * The threat model is XSS-into-session-theft via a household member uploading
 * a malicious document that the api worker then serves on the same eTLD+1 as
 * the web app (cookies are shared across `*.honeydewdone.app`). Inline HTML
 * served from `api.honeydewdone.app` could read those cookies.
 *
 * Defenses (used together):
 *   1. Reject any upload whose claimed `Content-Type` isn't on the allowlist.
 *   2. Sniff magic bytes for binary formats and reject if they don't match the
 *      claim — protects against an attacker setting `Content-Type: application/pdf`
 *      while uploading actual HTML.
 *   3. Serve files with `Content-Disposition: attachment` by default; only
 *      whitelist `inline` for types browsers render safely (PDF + images).
 *   4. `X-Content-Type-Options: nosniff` + a tight `Content-Security-Policy`
 *      on file responses so even a misclassified upload can't execute.
 */

export const ALLOWED_MIME_TYPES = new Set([
  // Documents
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  // Images
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
]);

/**
 * Mime types we're willing to render `inline` in a browser. Everything else
 * gets `Content-Disposition: attachment` so the browser downloads rather than
 * trying to render — defeats the HTML-uploaded-as-other-type vector.
 */
const SAFE_INLINE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/heif",
]);

type MagicByteSignature = { bytes: number[]; offset?: number };

/**
 * Magic bytes for binary formats. Multiple signatures per type because some
 * formats (JPEG) have multiple variants. Office Open XML formats (docx, xlsx,
 * pptx) are zip files — we accept the PKZip magic and trust the rest.
 */
const MAGIC_BYTES: Record<string, MagicByteSignature[]> = {
  "application/pdf": [{ bytes: [0x25, 0x50, 0x44, 0x46] }], // %PDF
  "image/png": [{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  "image/jpeg": [{ bytes: [0xff, 0xd8, 0xff] }],
  "image/gif": [
    { bytes: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61] }, // GIF87a
    { bytes: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] }, // GIF89a
  ],
  "image/webp": [{ bytes: [0x52, 0x49, 0x46, 0x46] }], // RIFF header (further "WEBP" at offset 8 — accept on RIFF)
  "image/heic": [{ bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }], // ftyp at offset 4
  "image/heif": [{ bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 }],
  "application/msword": [{ bytes: [0xd0, 0xcf, 0x11, 0xe0] }], // OLE compound
  "application/vnd.ms-excel": [{ bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
  "application/vnd.ms-powerpoint": [{ bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    { bytes: [0x50, 0x4b, 0x03, 0x04] }, // PK\x03\x04 (zip)
    { bytes: [0x50, 0x4b, 0x05, 0x06] }, // empty zip
  ],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
    { bytes: [0x50, 0x4b, 0x03, 0x04] },
    { bytes: [0x50, 0x4b, 0x05, 0x06] },
  ],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [
    { bytes: [0x50, 0x4b, 0x03, 0x04] },
    { bytes: [0x50, 0x4b, 0x05, 0x06] },
  ],
};

function matches(head: Uint8Array, sig: MagicByteSignature): boolean {
  const offset = sig.offset ?? 0;
  if (head.length < offset + sig.bytes.length) return false;
  for (let i = 0; i < sig.bytes.length; i++) {
    if (head[offset + i] !== sig.bytes[i]) return false;
  }
  return true;
}

/**
 * Read enough of the file head to check magic bytes and validate against the
 * claimed mime type.
 *
 * Returns an error message string if the file is rejected, or null if it's
 * accepted. We tolerate text/csv without sniffing (they have no reliable
 * magic) but everything else must produce a recognizable signature.
 */
export async function validateUpload(file: File, claimedType: string): Promise<string | null> {
  if (!ALLOWED_MIME_TYPES.has(claimedType)) {
    return `Files of type ${claimedType} are not allowed.`;
  }

  // text/plain and text/csv have no reliable magic — accept on the claim.
  if (claimedType === "text/plain" || claimedType === "text/csv") return null;

  const signatures = MAGIC_BYTES[claimedType];
  if (!signatures) {
    // Allowlisted but no signature defined — reject defensively rather than
    // accepting an unverified binary.
    return `Cannot verify file contents for ${claimedType}.`;
  }

  // Read the first 16 bytes — enough for every signature we check.
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (signatures.some((sig) => matches(head, sig))) return null;

  return "File contents do not match the declared type.";
}

export function safeContentDisposition(filename: string, mimeType: string): string {
  const safeName = filename.replace(/"/g, "").replace(/[\r\n]/g, "");
  const disposition = SAFE_INLINE_TYPES.has(mimeType) ? "inline" : "attachment";
  return `${disposition}; filename="${safeName}"`;
}

/** Headers to add to every file response so even a misclassified file can't execute. */
export const FILE_RESPONSE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Referrer-Policy": "no-referrer",
};
