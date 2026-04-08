import {
  generateWebhookSignature,
  verifyWebhookSignature,
  webhookSignatureHeaderName,
} from '../utils/webhookSignature';

describe('webhookSignature', () => {
  const secret = 'test-secret-key';
  const body = '{"hello":"world","n":1}';

  it('generates deterministic hex HMAC-SHA256', () => {
    const a = generateWebhookSignature(body, secret);
    const b = generateWebhookSignature(body, secret);
    expect(a).toMatch(/^[0-9a-f]+$/);
    expect(a).toBe(b);
    expect(a.length).toBe(64);
  });

  it('verifyWebhookSignature returns true for matching header', () => {
    const sig = generateWebhookSignature(body, secret);
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
  });

  it('verifyWebhookSignature returns false for wrong secret', () => {
    const sig = generateWebhookSignature(body, secret);
    expect(verifyWebhookSignature(body, sig, 'other-secret')).toBe(false);
  });

  it('verifyWebhookSignature returns false for tampered body', () => {
    const sig = generateWebhookSignature(body, secret);
    expect(verifyWebhookSignature(body + 'x', sig, secret)).toBe(false);
  });

  it('verifyWebhookSignature returns false when header missing or empty', () => {
    expect(verifyWebhookSignature(body, undefined, secret)).toBe(false);
    expect(verifyWebhookSignature(body, '', secret)).toBe(false);
    expect(verifyWebhookSignature(body, 'not-hex', secret)).toBe(false);
  });

  it('verifyWebhookSignature returns false when secret is empty', () => {
    const sig = generateWebhookSignature(body, secret);
    expect(verifyWebhookSignature(body, sig, '')).toBe(false);
  });

  it('exposes x-signature header name', () => {
    expect(webhookSignatureHeaderName).toBe('x-signature');
  });
});
