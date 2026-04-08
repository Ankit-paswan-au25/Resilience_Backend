import { Backoffs } from 'bullmq';
import type { Job } from 'bullmq';
import { WEBHOOK_DEFAULT_BACKOFF } from '../queues/webhook.constants';
import type { WebhookJobData } from '../workers/webhookJob.types';

export interface WebhookDispatchLogEntry {
  component: 'webhook-dispatcher';
  eventId: string;
  attempt: number;
  attemptMax: number;
  outcome: 'dispatching' | 'success' | 'retrying' | 'dead_letter';
  success: boolean;
  /** Milliseconds until the next BullMQ retry (only when outcome is `retrying`). */
  retryDelayMs?: number;
  /** Human-readable delay, e.g. `2s`. */
  retryDelay?: string;
  reason?: string;
  httpStatus?: number;
  targetUrl?: string;
  /** One-line message for demos and slides. */
  demo: string;
  timestamp: string;
}

function getAttemptNumber(job: Job<WebhookJobData>): number {
  return job.attemptsMade + 1;
}

function getMaxAttempts(job: Job<WebhookJobData>): number {
  return job.opts.attempts ?? 5;
}

function resolveBackoff(job: Job<WebhookJobData>) {
  const b = job.opts.backoff;
  if (b === undefined || b === null) {
    return WEBHOOK_DEFAULT_BACKOFF;
  }
  return Backoffs.normalize(b) ?? WEBHOOK_DEFAULT_BACKOFF;
}

/** Next delay BullMQ will use after the current failed attempt (matches `Backoffs.calculate`). */
export async function getNextRetryDelayMs(job: Job<WebhookJobData>): Promise<number> {
  const backoff = resolveBackoff(job);
  const calculated = Backoffs.calculate(
    backoff,
    job.attemptsMade + 1,
    new Error(),
    job,
  );
  const ms = await Promise.resolve(calculated);
  return typeof ms === 'number' ? ms : 0;
}

/** Formats delay for demo output (`2s`, `4s`, `750ms`). */
export function formatDurationForDemo(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  const s = ms / 1000;
  if (Number.isInteger(s)) {
    return `${s}s`;
  }
  return `${s.toFixed(1)}s`;
}

function buildDemoMessage(entry: Omit<WebhookDispatchLogEntry, 'timestamp' | 'component'>): string {
  const a = entry.attempt;
  const max = entry.attemptMax;

  switch (entry.outcome) {
    case 'dispatching':
      return `Attempt ${a} of ${max}: dispatching webhook...`;
    case 'success':
      return `Attempt ${a} succeeded.`;
    case 'retrying':
      return `Attempt ${a} failed. Retrying in ${entry.retryDelay ?? 'shortly'}...`;
    case 'dead_letter':
      return `Attempt ${a} failed. No more retries (dead letter).`;
  }
}

export function buildWebhookDispatchLog(
  params: {
    phase: 'start' | 'success' | 'retry' | 'dead_letter';
    job: Job<WebhookJobData>;
    eventId: string;
    targetUrl?: string;
    reason?: string;
    httpStatus?: number;
    retryDelayMs?: number;
  },
): WebhookDispatchLogEntry {
  const attempt = getAttemptNumber(params.job);
  const attemptMax = getMaxAttempts(params.job);

  const base = {
    eventId: params.eventId,
    attempt,
    attemptMax,
    targetUrl: params.targetUrl,
    reason: params.reason,
    httpStatus: params.httpStatus,
  };

  let outcome: WebhookDispatchLogEntry['outcome'];
  let success: boolean;
  let retryDelayMs: number | undefined;
  let retryDelay: string | undefined;

  switch (params.phase) {
    case 'start':
      outcome = 'dispatching';
      success = false;
      break;
    case 'success':
      outcome = 'success';
      success = true;
      break;
    case 'retry':
      outcome = 'retrying';
      success = false;
      retryDelayMs = params.retryDelayMs;
      retryDelay = params.retryDelayMs !== undefined ? formatDurationForDemo(params.retryDelayMs) : undefined;
      break;
    case 'dead_letter':
      outcome = 'dead_letter';
      success = false;
      break;
  }

  const entry: WebhookDispatchLogEntry = {
    component: 'webhook-dispatcher',
    ...base,
    outcome,
    success,
    retryDelayMs,
    retryDelay,
    demo: '',
    timestamp: new Date().toISOString(),
  };

  entry.demo = buildDemoMessage(entry);
  return entry;
}

export async function logWebhookDispatch(params: {
  phase: 'start' | 'success' | 'retry' | 'dead_letter';
  job: Job<WebhookJobData>;
  eventId: string;
  targetUrl?: string;
  reason?: string;
  httpStatus?: number;
}): Promise<void> {
  let retryDelayMs: number | undefined;
  if (params.phase === 'retry') {
    retryDelayMs = await getNextRetryDelayMs(params.job);
  }

  const entry = buildWebhookDispatchLog({
    ...params,
    retryDelayMs,
  });

  console.log(`[webhook] ${entry.demo}`);
  console.log(JSON.stringify(entry));
}
