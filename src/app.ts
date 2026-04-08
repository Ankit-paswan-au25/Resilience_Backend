import express, { type Application } from 'express';
import { eventsRoutes } from './routes/events.routes';
import { healthRoutes } from './routes/health.routes';

export function createApp(): Application {
  const app = express();
  app.use(express.json());
  app.use('/health', healthRoutes);
  app.use('/events', eventsRoutes);
  return app;
}
