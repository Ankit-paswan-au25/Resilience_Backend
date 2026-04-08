/**
 * Webhook targets when services run on Docker Compose.
 *
 * Use the Compose service name and the container listen port (right side of `ports:`),
 * not `localhost` or the host-mapped port from the host machine.
 *
 * @see docker-compose.yml — `mock-receiver` service, `MOCK_WEBHOOK_PORT`
 */
export const COMPOSE_MOCK_RECEIVER_SERVICE = 'mock-receiver' as const;

/** Container port the mock receiver listens on (must match MOCK_WEBHOOK_PORT / compose mapping). */
export const COMPOSE_MOCK_RECEIVER_PORT = 4001;

/** Canonical URL for POST /events `targetUrl` when app + worker call the bundled mock from other containers. */
export const COMPOSE_MOCK_RECEIVER_WEBHOOK_URL = `http://${COMPOSE_MOCK_RECEIVER_SERVICE}:${COMPOSE_MOCK_RECEIVER_PORT}/webhook`;
