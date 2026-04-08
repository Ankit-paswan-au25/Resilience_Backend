import { EventStatus, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';

export interface CreateEventInput {
  payload: Prisma.InputJsonValue;
  targetUrl: string;
}

export async function findEventById(id: string) {
  return prisma.event.findUnique({ where: { id } });
}

export async function createEvent(input: CreateEventInput) {
  return prisma.event.create({
    data: {
      payload: input.payload,
      targetUrl: input.targetUrl,
      status: EventStatus.PENDING,
    },
  });
}

export async function updateEventStatus(
  id: string,
  status: EventStatus,
  nextRetryAt: Date | null = null,
) {
  return prisma.event.update({
    where: { id },
    data: {
      status,
      nextRetryAt,
    },
  });
}

export async function incrementAttemptCount(id: string) {
  return prisma.event.update({
    where: { id },
    data: {
      attemptCount: { increment: 1 },
    },
  });
}
