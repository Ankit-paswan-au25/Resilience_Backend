import type { ConnectionOptions } from 'bullmq';
import { Worker, type Job } from 'bullmq';
import { WEBHOOK_QUEUE_NAME } from '../queues/webhook.constants';
import { getRedisConnectionOptions } from '../utils/redis';
import { processWebhookJob } from './webhookDispatcher.processor';
import type { WebhookJobData } from './webhookJob.types';

export function createWebhookWorker(connection: ConnectionOptions = getRedisConnectionOptions()) {
  return new Worker(
    WEBHOOK_QUEUE_NAME,
    async (job: Job<WebhookJobData>) => {
      await processWebhookJob(job);
    },
    { connection },
  );
}
