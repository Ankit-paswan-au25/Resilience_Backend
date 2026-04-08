export const WEBHOOK_QUEUE_NAME = 'webhook-queue';

/** Matches BullMQ `defaultJobOptions.backoff` in `webhook.queue.ts`. */
export const WEBHOOK_DEFAULT_BACKOFF = {
  type: 'exponential' as const,
  delay: 2000,
};
