import { z } from 'zod';

export const createEventBodySchema = z.object({
  payload: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]),
  targetUrl: z
    .string()
    .trim()
    .min(1, 'targetUrl is required')
    .url('targetUrl must be a valid URL')
    .refine((u) => /^https?:\/\//i.test(u), 'targetUrl must use http or https'),
});

export type CreateEventBody = z.infer<typeof createEventBodySchema>;
