import axios from 'axios';
import { UnrecoverableError, type Job } from 'bullmq';
import { EventStatus } from '@prisma/client';
import { findEventById } from '../services/event.service';
import { getWebhookSecret } from '../utils/env';
import { prisma } from '../utils/prisma';
import { logWebhookDispatch } from '../utils/webhookDispatchLogger';
import { generateWebhookSignature, webhookSignatureHeaderName } from '../utils/webhookSignature';
import type { WebhookJobData } from './webhookJob.types';

export type { WebhookJobData } from './webhookJob.types';

class WebhookDispatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebhookDispatchError';
  }
}

function getMaxAttempts(job: Job): number {
  return job.opts.attempts ?? 5;
}

function willRetryAfterFailure(job: Job): boolean {
  return job.attemptsMade + 1 < getMaxAttempts(job);
}

async function recordFailure(
  job: Job<WebhookJobData>,
  eventId: string,
  targetUrl: string,
  reason: string,
  httpStatus?: number,
): Promise<{ willRetry: boolean }> {
  const willRetry = willRetryAfterFailure(job);
  await prisma.event.update({
    where: { id: eventId },
    data: {
      attemptCount: { increment: 1 },
      status: willRetry ? EventStatus.RETRYING : EventStatus.DLQ,
      failureReason: reason,
    },
  });
  await logWebhookDispatch({
    phase: willRetry ? 'retry' : 'dead_letter',
    job,
    eventId,
    targetUrl,
    reason,
    httpStatus,
  });
  return { willRetry };
}

export async function processWebhookJob(job: Job<WebhookJobData>): Promise<void> {
  const eventId = job.data?.eventId;
  if (!eventId || typeof eventId !== 'string') {
    throw new UnrecoverableError('Missing eventId in job data');
  }

  const event = await findEventById(eventId);
  if (!event) {
    throw new UnrecoverableError(`Event not found: ${eventId}`);
  }

  if (event.status === EventStatus.DLQ) {
    throw new UnrecoverableError(`Event ${eventId} is already in DLQ and will not be retried`);
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { status: EventStatus.PROCESSING },
  });

  await logWebhookDispatch({
    phase: 'start',
    job,
    eventId,
    targetUrl: event.targetUrl,
  });

  const secret = getWebhookSecret();
  if (!secret) {
    throw new UnrecoverableError('WEBHOOK_SECRET is not configured');
  }

  const bodyString = JSON.stringify(event.payload);
  const signature = generateWebhookSignature(bodyString, secret);

  try {
    const response = await axios.post<unknown>(event.targetUrl, bodyString, {
      timeout: 2000,
      headers: {
        'Content-Type': 'application/json',
        [webhookSignatureHeaderName]: signature,
      },
      validateStatus: () => true,
    });

    if (response.status >= 200 && response.status < 300) {
      await prisma.event.update({
        where: { id: eventId },
        data: { status: EventStatus.SUCCESS, failureReason: null },
      });
      await logWebhookDispatch({
        phase: 'success',
        job,
        eventId,
        targetUrl: event.targetUrl,
        httpStatus: response.status,
      });
      return;
    }

    const { willRetry } = await recordFailure(
      job,
      eventId,
      event.targetUrl,
      `HTTP ${response.status}`,
      response.status,
    );
    if (!willRetry) {
      return;
    }
    throw new WebhookDispatchError(`Webhook returned status ${response.status}`);
  } catch (err) {
    if (err instanceof UnrecoverableError) {
      throw err;
    }
    if (err instanceof WebhookDispatchError) {
      throw err;
    }
    if (axios.isAxiosError(err)) {
      const reason =
        err.code === 'ECONNABORTED'
          ? 'request timeout (2s)'
          : err.response
            ? `HTTP ${err.response.status}`
            : err.message;
      const status = err.response?.status;
      const { willRetry } = await recordFailure(job, eventId, event.targetUrl, reason, status);
      if (!willRetry) {
        return;
      }
      throw err;
    }
    throw err;
  }
}
