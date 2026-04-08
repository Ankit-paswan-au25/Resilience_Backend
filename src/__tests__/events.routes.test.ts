import request from 'supertest';
import { EventStatus } from '@prisma/client';
import { createApp } from '../app';
import { getWebhookQueue } from '../queues/webhook.queue';
import { prisma } from '../utils/prisma';

jest.mock('../queues/webhook.queue', () => ({
  getWebhookQueue: jest.fn(),
}));

describe('POST /events', () => {
  const mockedCreate = jest.mocked(prisma.event.create);
  const mockedGetQueue = jest.mocked(getWebhookQueue);
  const mockAdd = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockAdd.mockResolvedValue(undefined);
    mockedGetQueue.mockReturnValue({ add: mockAdd } as unknown as ReturnType<
      typeof getWebhookQueue
    >);
  });

  it('returns 201 with event id for valid request', async () => {
    mockedCreate.mockResolvedValue({
      id: 'e1111111-1111-1111-1111-111111111111',
      payload: { a: 1 },
      targetUrl: 'https://example.com/hook',
      status: EventStatus.PENDING,
      attemptCount: 0,
      nextRetryAt: null,
      failureReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const app = createApp();
    const res = await request(app)
      .post('/events')
      .send({
        payload: { a: 1 },
        targetUrl: 'https://example.com/hook',
      });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'e1111111-1111-1111-1111-111111111111' });
    expect(mockedCreate).toHaveBeenCalledWith({
      data: {
        payload: { a: 1 },
        targetUrl: 'https://example.com/hook',
        status: EventStatus.PENDING,
      },
    });
    expect(mockAdd).toHaveBeenCalledWith('webhook', {
      eventId: 'e1111111-1111-1111-1111-111111111111',
      payload: { a: 1 },
      targetUrl: 'https://example.com/hook',
    });
  });

  it('returns 400 for invalid request', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/events')
      .send({
        payload: { ok: true },
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details).toBeDefined();
    expect(mockedCreate).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('returns 500 when database create fails', async () => {
    mockedCreate.mockRejectedValue(new Error('database unavailable'));

    const app = createApp();
    const res = await request(app)
      .post('/events')
      .send({
        payload: { x: 1 },
        targetUrl: 'https://example.com/hook',
      });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Failed to create event' });
    expect(mockAdd).not.toHaveBeenCalled();
  });
});
