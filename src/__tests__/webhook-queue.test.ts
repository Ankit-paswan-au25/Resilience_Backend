import { QueueEvents } from 'bullmq';
import axios from 'axios';
import IORedis from 'ioredis';
import { EventStatus } from '@prisma/client';
import { WEBHOOK_QUEUE_NAME } from '../queues/webhook.constants';
import { createWebhookQueue } from '../queues/webhook.queue';
import { createWebhookWorker } from '../workers/webhook.worker';
import { prisma } from '../utils/prisma';

jest.mock('axios', () => {
  const actual = jest.requireActual<typeof import('axios')>('axios');
  return {
    __esModule: true,
    default: {
      ...actual.default,
      post: jest.fn(),
    },
  };
});

function getRedisUrl(): string {
  return process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
}

async function canConnectToRedis(url: string): Promise<boolean> {
  const client = new IORedis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 1500,
    lazyConnect: true,
  });
  try {
    await client.connect();
    await client.ping();
    await client.quit();
    return true;
  } catch {
    try {
      client.disconnect();
    } catch {
      // ignore
    }
    return false;
  }
}

describe('webhook-queue', () => {
  it('adds a job and processes it', async () => {
    const redisUrl = getRedisUrl();
    if (!(await canConnectToRedis(redisUrl))) {
      console.warn(`[webhook-queue test] Skipping integration: Redis not reachable at ${redisUrl}`);
      expect(true).toBe(true);
      return;
    }

    const eventId = 'e1111111-1111-1111-1111-111111111111';
    process.env.WEBHOOK_SECRET = 'integration-test-secret';
    jest.mocked(prisma.event.findUnique).mockResolvedValue({
      id: eventId,
      payload: { hello: 'world' },
      targetUrl: 'https://example.com/hook',
      status: EventStatus.PENDING,
      attemptCount: 0,
      nextRetryAt: null,
      failureReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    jest.mocked(prisma.event.update).mockResolvedValue({
      id: eventId,
      payload: { hello: 'world' },
      targetUrl: 'https://example.com/hook',
      status: EventStatus.SUCCESS,
      attemptCount: 0,
      nextRetryAt: null,
      failureReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    jest.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: {},
      statusText: 'OK',
      headers: {},
      config: {} as never,
    });

    const connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
    });

    const queue = createWebhookQueue(connection);
    const queueEvents = new QueueEvents(WEBHOOK_QUEUE_NAME, { connection });
    const worker = createWebhookWorker(connection);

    await queueEvents.waitUntilReady();

    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    try {
      const job = await queue.add('webhook', {
        eventId,
        payload: { hello: 'world' },
        targetUrl: 'https://example.com/hook',
      });
      await job.waitUntilFinished(queueEvents);

      expect(logSpy).toHaveBeenCalled();
      const logged = logSpy.mock.calls.map((c) => String(c[0]));
      expect(logged.some((line) => line.includes('"outcome":"success"'))).toBe(true);
    } finally {
      logSpy.mockRestore();
      await worker.close(true);
      await queue.close();
      await queueEvents.close();
      try {
        await connection.quit();
      } catch {
        connection.disconnect();
      }
    }
  }, 30_000);
});
