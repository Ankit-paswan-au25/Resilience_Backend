import axios from 'axios';
import { EventStatus } from '@prisma/client';
import type { Job } from 'bullmq';
import { prisma } from '../utils/prisma';
import { generateWebhookSignature } from '../utils/webhookSignature';
import { processWebhookJob } from '../workers/webhookDispatcher.processor';
import type { WebhookJobData } from '../workers/webhookJob.types';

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

const mockedPost = jest.mocked(axios.post);
const mockedFindUnique = jest.mocked(prisma.event.findUnique);
const mockedUpdate = jest.mocked(prisma.event.update);

const baseEvent = {
  id: 'e1111111-1111-1111-1111-111111111111',
  payload: { hello: 'world' },
  targetUrl: 'https://example.com/hook',
  status: EventStatus.PENDING,
  attemptCount: 0,
  nextRetryAt: null,
  failureReason: null as string | null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeJob(overrides: Partial<Job<WebhookJobData>> = {}): Job<WebhookJobData> {
  return {
    id: 'job-1',
    data: { eventId: baseEvent.id },
    attemptsMade: 0,
    opts: { attempts: 5 },
    ...overrides,
  } as Job<WebhookJobData>;
}

describe('processWebhookJob', () => {
  const secret = 'test-webhook-secret';

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.WEBHOOK_SECRET = secret;
    mockedFindUnique.mockResolvedValue({ ...baseEvent });
    mockedUpdate.mockResolvedValue({ ...baseEvent });
  });

  it('marks PROCESSING, POSTs JSON body with x-signature, marks SUCCESS on 2xx', async () => {
    mockedPost.mockResolvedValue({
      status: 200,
      data: {},
      statusText: 'OK',
      headers: {},
      config: {} as never,
    });

    const bodyString = JSON.stringify(baseEvent.payload);
    const expectedSig = generateWebhookSignature(bodyString, secret);

    await processWebhookJob(makeJob());

    expect(mockedFindUnique).toHaveBeenCalledWith({ where: { id: baseEvent.id } });
    expect(mockedPost).toHaveBeenCalledWith(
      baseEvent.targetUrl,
      bodyString,
      expect.objectContaining({
        timeout: 2000,
        headers: {
          'Content-Type': 'application/json',
          'x-signature': expectedSig,
        },
      }),
    );
    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id: baseEvent.id },
      data: { status: EventStatus.PROCESSING },
    });
    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id: baseEvent.id },
      data: { status: EventStatus.SUCCESS, failureReason: null },
    });
  });

  it('throws when WEBHOOK_SECRET is not configured', async () => {
    const prev = process.env.WEBHOOK_SECRET;
    delete process.env.WEBHOOK_SECRET;

    await expect(processWebhookJob(makeJob())).rejects.toThrow('WEBHOOK_SECRET');

    process.env.WEBHOOK_SECRET = prev;
  });

  it('on final failure marks DLQ with failureReason and does not throw (no further BullMQ retries)', async () => {
    mockedPost.mockResolvedValue({
      status: 502,
      data: {},
      statusText: 'Bad Gateway',
      headers: {},
      config: {} as never,
    });

    await expect(
      processWebhookJob(makeJob({ attemptsMade: 4, opts: { attempts: 5 } })),
    ).resolves.toBeUndefined();

    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id: baseEvent.id },
      data: {
        attemptCount: { increment: 1 },
        status: EventStatus.DLQ,
        failureReason: 'HTTP 502',
      },
    });
  });

  it('increments attempts, sets RETRYING on failure when BullMQ will retry', async () => {
    mockedPost.mockResolvedValue({
      status: 500,
      data: {},
      statusText: 'Error',
      headers: {},
      config: {} as never,
    });

    await expect(
      processWebhookJob(makeJob({ attemptsMade: 1, opts: { attempts: 5 } })),
    ).rejects.toThrow();

    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id: baseEvent.id },
      data: {
        attemptCount: { increment: 1 },
        status: EventStatus.RETRYING,
        failureReason: 'HTTP 500',
      },
    });
  });

  it('throws UnrecoverableError when event is already DLQ', async () => {
    mockedFindUnique.mockResolvedValue({
      ...baseEvent,
      status: EventStatus.DLQ,
    });

    await expect(processWebhookJob(makeJob())).rejects.toThrow('already in DLQ');
    expect(mockedPost).not.toHaveBeenCalled();
  });
});
