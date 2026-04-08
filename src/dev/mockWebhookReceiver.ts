import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { verifyWebhookSignature, webhookSignatureHeaderName } from '../utils/webhookSignature';

const PORT = Number.parseInt(process.env.MOCK_WEBHOOK_PORT ?? '4001', 10);
const SECRET = process.env.WEBHOOK_SECRET ?? '';

type RequestWithRaw = Request & { rawBody?: Buffer };

function randomDelayMs(): number {
  return Math.random() * 3000;
}

function logLine(payload: Record<string, unknown>) {
  console.log(
    JSON.stringify({
      component: 'mock-webhook-receiver',
      ...payload,
      timestamp: new Date().toISOString(),
    }),
  );
}

const app = express();
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as RequestWithRaw).rawBody = buf;
    },
  }),
);

app.use((req: Request, _res: Response, next: express.NextFunction) => {
  logLine({
    phase: 'incoming',
    method: req.method,
    path: req.path,
    query: req.query,
    body: req.body,
    headers: {
      'content-type': req.headers['content-type'],
      'user-agent': req.headers['user-agent'],
      'x-forwarded-for': req.headers['x-forwarded-for'],
      [webhookSignatureHeaderName]: req.headers[webhookSignatureHeaderName],
    },
  });
  next();
});

/**
 * Chaotic downstream simulation:
 * - Verifies HMAC-SHA256 body signature (`x-signature`, hex) when WEBHOOK_SECRET is set.
 * - Always waits a random 0–3s before deciding outcome.
 * - ~70% → HTTP 500
 * - ~20% → HTTP 200
 * - ~10% → no response (client sees timeout if their client has a shorter read timeout)
 */
app.post(/.*/, async (req: Request, res: Response) => {
  if (!SECRET) {
    logLine({ phase: 'config_error', note: 'WEBHOOK_SECRET is not set' });
    res.status(500).json({ error: 'WEBHOOK_SECRET not configured' });
    return;
  }

  const rawBody = (req as RequestWithRaw).rawBody;
  if (!rawBody) {
    logLine({ phase: 'signature_error', note: 'missing raw body' });
    res.status(400).json({ error: 'missing or unparsed body' });
    return;
  }

  const bodyUtf8 = rawBody.toString('utf8');
  const sigHeader = req.headers[webhookSignatureHeaderName];

  if (!verifyWebhookSignature(bodyUtf8, sigHeader, SECRET)) {
    logLine({ phase: 'signature_invalid' });
    res.status(401).json({ error: 'invalid signature' });
    return;
  }

  logLine({ phase: 'signature_ok' });

  const delayMs = randomDelayMs();
  await new Promise((r) => setTimeout(r, delayMs));

  const roll = Math.random();

  if (roll < 0.1) {
    logLine({
      phase: 'chaos_no_response',
      delayMs: Math.round(delayMs),
      note: 'Intentionally not sending a response (simulated hang)',
    });
    return;
  }

  if (roll < 0.8) {
    logLine({
      phase: 'chaos_500',
      delayMs: Math.round(delayMs),
    });
    res.status(500).json({ error: 'mock downstream failure', chaos: true });
    return;
  }

  logLine({
    phase: 'chaos_200',
    delayMs: Math.round(delayMs),
  });
  res.status(200).json({ ok: true, chaos: false });
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Use POST with a JSON body' });
});

app.listen(PORT, () => {
  logLine({
    phase: 'listening',
    port: PORT,
    behavior:
      'HMAC verify (x-signature); then 70% 500, 20% 200, 10% no response; delay 0–3s per request',
  });
});
