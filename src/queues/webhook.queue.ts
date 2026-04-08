import type { ConnectionOptions } from 'bullmq';
import { Queue } from 'bullmq';
import { getRedisConnectionOptions } from '../utils/redis';
import { WEBHOOK_DEFAULT_BACKOFF, WEBHOOK_QUEUE_NAME } from './webhook.constants';

const defaultJobOptions = {
  attempts: 5,
  backoff: WEBHOOK_DEFAULT_BACKOFF,
};

export function createWebhookQueue(connection: ConnectionOptions = getRedisConnectionOptions()) {
  return new Queue(WEBHOOK_QUEUE_NAME, {
    connection,
    defaultJobOptions,
  });
}

let webhookQueueInstance: Queue | null = null;

/** Lazily creates the default queue instance (avoids opening Redis on module import). */
export function getWebhookQueue() {
  if (!webhookQueueInstance) {
    webhookQueueInstance = createWebhookQueue();
  }
  return webhookQueueInstance;
}
