import { createEvent, type CreateEventInput } from './event.service';
import { getWebhookQueue } from '../queues/webhook.queue';
import { prisma } from '../utils/prisma';

export async function createEventWithQueueJob(input: CreateEventInput) {
  const event = await createEvent(input);
  try {
    await getWebhookQueue().add('webhook', {
      eventId: event.id,
      payload: event.payload,
      targetUrl: event.targetUrl,
    });
  } catch {
    await prisma.event.delete({ where: { id: event.id } }).catch(() => {
      // best-effort rollback; original enqueue error is still surfaced
    });
    throw new Error('Failed to enqueue webhook job');
  }
  return event;
}
