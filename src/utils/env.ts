function getPort(): number {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') {
    return 3000;
  }
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return 3000;
  }
  return parsed;
}

export function getWebhookSecret(): string {
  return process.env.WEBHOOK_SECRET ?? '';
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: getPort(),
} as const;
