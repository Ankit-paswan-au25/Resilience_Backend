import 'dotenv/config';
import { createWebhookWorker } from './webhook.worker';

export const webhookWorker = createWebhookWorker();
