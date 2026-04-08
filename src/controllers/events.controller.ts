import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import { createEventBodySchema } from '../schemas/createEvent.schema';
import { createEventWithQueueJob } from '../services/eventsApi.service';

export async function postEvent(req: Request, res: Response) {
  const parsed = createEventBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: parsed.error.flatten(),
    });
  }

  try {
    const event = await createEventWithQueueJob({
      payload: parsed.data.payload as Prisma.InputJsonValue,
      targetUrl: parsed.data.targetUrl,
    });
    return res.status(201).json({ id: event.id });
  } catch {
    return res.status(500).json({ error: 'Failed to create event' });
  }
}
