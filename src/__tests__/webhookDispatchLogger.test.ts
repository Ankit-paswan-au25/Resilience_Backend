import type { Job } from 'bullmq';
import {
  buildWebhookDispatchLog,
  formatDurationForDemo,
  getNextRetryDelayMs,
} from '../utils/webhookDispatchLogger';
import type { WebhookJobData } from '../workers/webhookJob.types';

function makeJob(overrides: Partial<Job<WebhookJobData>> = {}): Job<WebhookJobData> {
  return {
    id: 'job-1',
    data: { eventId: 'e1111111-1111-1111-1111-111111111111' },
    attemptsMade: 0,
    opts: { attempts: 5, backoff: { type: 'exponential', delay: 2000 } },
    ...overrides,
  } as Job<WebhookJobData>;
}

describe('formatDurationForDemo', () => {
  it('formats sub-second as ms', () => {
    expect(formatDurationForDemo(500)).toBe('500ms');
  });

  it('formats whole seconds', () => {
    expect(formatDurationForDemo(2000)).toBe('2s');
    expect(formatDurationForDemo(4000)).toBe('4s');
  });
});

describe('getNextRetryDelayMs', () => {
  it('matches BullMQ exponential backoff for first failure', async () => {
    const job = makeJob({ attemptsMade: 0 });
    await expect(getNextRetryDelayMs(job)).resolves.toBe(2000);
  });

  it('matches BullMQ exponential backoff for second failure', async () => {
    const job = makeJob({ attemptsMade: 1 });
    await expect(getNextRetryDelayMs(job)).resolves.toBe(4000);
  });
});

describe('buildWebhookDispatchLog', () => {
  it('builds retry demo message with delay', () => {
    const entry = buildWebhookDispatchLog({
      phase: 'retry',
      job: makeJob({ attemptsMade: 0 }),
      eventId: 'e1',
      targetUrl: 'https://x.test/hook',
      reason: 'HTTP 500',
      httpStatus: 500,
      retryDelayMs: 2000,
    });
    expect(entry.demo).toBe('Attempt 1 failed. Retrying in 2s...');
    expect(entry.outcome).toBe('retrying');
    expect(entry.success).toBe(false);
    expect(entry.retryDelayMs).toBe(2000);
    expect(entry.retryDelay).toBe('2s');
    expect(entry.attempt).toBe(1);
  });

  it('builds success entry', () => {
    const entry = buildWebhookDispatchLog({
      phase: 'success',
      job: makeJob({ attemptsMade: 2 }),
      eventId: 'e1',
      httpStatus: 200,
    });
    expect(entry.demo).toBe('Attempt 3 succeeded.');
    expect(entry.outcome).toBe('success');
    expect(entry.success).toBe(true);
  });
});
