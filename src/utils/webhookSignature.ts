import crypto from 'node:crypto';

const HEADER = 'x-signature';

export function generateWebhookSignature(bodyUtf8: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(bodyUtf8, 'utf8').digest('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) {
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(
  bodyUtf8: string,
  signatureHeader: string | string[] | undefined,
  secret: string,
): boolean {
  if (!secret) {
    return false;
  }
  const provided =
    typeof signatureHeader === 'string'
      ? signatureHeader.trim()
      : Array.isArray(signatureHeader)
        ? (signatureHeader[0]?.trim() ?? '')
        : '';
  if (!provided) {
    return false;
  }
  const expected = generateWebhookSignature(bodyUtf8, secret);
  return timingSafeEqualHex(provided, expected);
}

export const webhookSignatureHeaderName = HEADER;
