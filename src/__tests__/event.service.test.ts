import { EventStatus } from '@prisma/client';
import { createEvent, incrementAttemptCount, updateEventStatus } from '../services/event.service';
import { prisma } from '../utils/prisma';

describe('event service', () => {
  const mockedCreate = jest.mocked(prisma.event.create);
  const mockedUpdate = jest.mocked(prisma.event.update);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates event with pending status', async () => {
    const payload = { key: 'value' };
    const targetUrl = 'https://example.com/webhook';

    await createEvent({ payload, targetUrl });

    expect(mockedCreate).toHaveBeenCalledWith({
      data: {
        payload,
        targetUrl,
        status: EventStatus.PENDING,
      },
    });
  });

  it('updates event status and next retry date', async () => {
    const id = 'event-id';
    const nextRetryAt = new Date('2030-01-01T00:00:00.000Z');

    await updateEventStatus(id, EventStatus.FAILED, nextRetryAt);

    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id },
      data: {
        status: EventStatus.FAILED,
        nextRetryAt,
      },
    });
  });

  it('increments attempt count by one', async () => {
    const id = 'event-id';

    await incrementAttemptCount(id);

    expect(mockedUpdate).toHaveBeenCalledWith({
      where: { id },
      data: {
        attemptCount: { increment: 1 },
      },
    });
  });
});
