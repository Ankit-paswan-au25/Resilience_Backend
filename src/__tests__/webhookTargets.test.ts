import {
  COMPOSE_MOCK_RECEIVER_PORT,
  COMPOSE_MOCK_RECEIVER_SERVICE,
  COMPOSE_MOCK_RECEIVER_WEBHOOK_URL,
} from '../config/webhookTargets';

describe('webhookTargets (Docker Compose)', () => {
  it('uses mock-receiver service name and container port 4001', () => {
    expect(COMPOSE_MOCK_RECEIVER_SERVICE).toBe('mock-receiver');
    expect(COMPOSE_MOCK_RECEIVER_PORT).toBe(4001);
    expect(COMPOSE_MOCK_RECEIVER_WEBHOOK_URL).toBe('http://mock-receiver:4001/webhook');
  });
});
