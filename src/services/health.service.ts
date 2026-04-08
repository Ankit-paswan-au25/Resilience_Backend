export interface HealthPayload {
  status: 'ok';
  uptime: number;
  timestamp: string;
}

export function getHealthStatus(): HealthPayload {
  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
}
