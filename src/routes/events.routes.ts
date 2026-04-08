import { Router } from 'express';
import { postEvent } from '../controllers/events.controller';

export const eventsRoutes = Router();

eventsRoutes.post('/', postEvent);
